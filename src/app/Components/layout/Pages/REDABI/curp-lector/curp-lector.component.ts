import { Component, DestroyRef, OnDestroy, OnInit, OnChanges, SimpleChanges, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, finalize, forkJoin } from 'rxjs';
import Swal from 'sweetalert2';

import { environment } from 'src/environments/environment';
import { CurpLectorService, ProgresoAnalisis } from './curp-lector.service';
import { ProductorService } from 'src/app/Services/productor.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import {
  BandaConfianza,
  CLAVES_CAMPO,
  CamposCurp,
  CampoExtraido,
  CodigoVerificacion,
  ConfiguracionModulo,
  CurpLecturaResultado,
  ETIQUETA_CAMPO,
  ETIQUETA_ORIGEN,
  ETIQUETA_VERIFICACION,
  NOTA_DEDUCIDO,
  FraseDetectada,
  EstadoLectura,
  OrigenDato,
  ResultadoVerificacion,
  Verificacion,
} from './curp-lectura.models';

export interface ItemLecturaCurp {
  id: string;
  archivo: File;
  cargando: boolean;
  progreso: number;
  faseTexto: string;
  seleccionado: boolean;
  registrado?: boolean;
  iCveProductorRegistrado?: number;
  esExistente?: boolean;
  error?: string | null;
  resultado?: CurpLecturaResultado | null;
  verificaciones?: Verificacion[];
  temporizador?: any;
  intentos?: number;
  productorExistente?: boolean;
  iCveProductorExistente?: number;
  nombreProductorExistente?: string;
  tieneDocumentoCurp?: boolean;
  verificandoExpediente?: boolean;
}

/** Fase que se muestra mientras la constancia espera turno de analisis. */
const TEXTO_EN_ESPERA = 'En espera de turno';

/** Conteo del lote que se acaba de analizar. */
export interface ResumenAnalisis {
  total: number;
  analizadas: number;
  conError: number;
}

@Component({
  selector: 'app-curp-lector',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './curp-lector.component.html',
  styleUrls: ['./curp-lector.component.scss'],
})
export class CurpLectorComponent implements OnInit, OnDestroy, OnChanges {
  private readonly servicio = inject(CurpLectorService);
  private readonly productorService = inject(ProductorService);
  private readonly utilidadService = inject(UtilidadService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly http = inject(HttpClient);

  @Input() iCveComunidad: number | null = null;
  @Input() padronComunidad: any[] = [];
  @Input() iCveEntidadFederativa: number | null = null;
  @Input() iCveMunicipio: number | null = null;
  @Input() cLocalidad: string | null = null;

  @Output() datosExtraidos = new EventEmitter<CurpLecturaResultado>();
  @Output() productoresRegistrados = new EventEmitter<any[]>();
  /** Se emite una sola vez, cuando ya no queda ninguna constancia en proceso. */
  @Output() analisisCompletado = new EventEmitter<ResumenAnalisis>();

  // --- Estado de la vista -----------------------------------------------------------
  items: ItemLecturaCurp[] = [];
  arrastrando = false;
  errorGlobal: string | null = null;
  guardandoMasivo = false;

  // Cache de consulta de documentos en expediente para no repetir llamadas: iCveProductor -> boolean
  private readonly expedienteTieneCurpCache = new Map<number, boolean>();

  // Conteo del lote. Se recalcula cuando cambia `items`, no en cada ciclo de
  // deteccion de cambios: la tabla puede traer decenas de constancias.
  analizando = false;
  avance: ResumenAnalisis = { total: 0, analizadas: 0, conError: 0 };

  itemSeleccionadoModal: ItemLecturaCurp | null = null;
  mostrarModalDetalle = false;

  configuracion: ConfiguracionModulo = {
    confianzaCampoAlta: 0.9,
    confianzaCampoMedia: 0.6,
    tamanoMaximoBytes: 10 * 1024 * 1024,
    paginasMaximas: 3,
    duracionEstimadaSegundos: 12,
  };

  /** Cambios manuales pendientes de revalidar en el modal de detalle. */
  private readonly correcciones$ = new Subject<void>();

  // --- Constantes para la plantilla --------------------------------------------------
  readonly clavesCampo = CLAVES_CAMPO;
  readonly etiquetaCampo = ETIQUETA_CAMPO;
  readonly etiquetaVerificacion = ETIQUETA_VERIFICACION;
  readonly etiquetaOrigen = ETIQUETA_ORIGEN;
  readonly notaDeducido = NOTA_DEDUCIDO;

  idTipoDocumentoCurp = 2;

  private readonly fases: readonly string[] = [
    'Subiendo el documento',
    'Buscando el código QR',
    'Leyendo la capa de texto',
    'Reconociendo texto (OCR)',
    'Verificando',
  ];

  /** Tope de constancias por lote. El modulo esta dimensionado para llegar hasta aqui. */
  readonly maxArchivosLote = 50;

  /**
   * Analisis simultaneos permitidos.
   *
   * El navegador solo abre 6 conexiones por host en HTTP/1.1: lanzar 50 peticiones de
   * golpe deja 44 esperando en su cola y, de paso, bloquea detras del lote cualquier
   * otra llamada de la aplicacion. Y el backend serializa el OCR con un semaforo, asi
   * que mandar mas peticiones no las termina antes; solo alarga la espera de cada una.
   *
   * Con 1 se evita saturar la memoria y los hilos nativos de Tesseract/Pdfium en el servidor.
   */
  private readonly maxAnalisisSimultaneos = 1;
  private servidorReconectando = false;
  private timerReconexion: any = null;

  /** Constancias admitidas que todavia esperan turno. */
  private readonly cola: ItemLecturaCurp[] = [];
  private analisisEnCurso = 0;

  ngOnInit(): void {
    this.servicio
      .configuracion()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (c) => (this.configuracion = c),
        error: () => undefined,
      });

    this.servicio
      .obtenerTiposDocumento()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (tipos) => {
          const curpTipo = tipos.find(
            (t: any) =>
              (t.cDescTipoDocumento && t.cDescTipoDocumento.toUpperCase().includes('CURP')) ||
              (t.cAbreviatura && t.cAbreviatura.toUpperCase().includes('CURP'))
          );
          if (curpTipo && curpTipo.iCveTipoDocumento) {
            this.idTipoDocumentoCurp = curpTipo.iCveTipoDocumento;
          }
        },
        error: () => undefined,
      });

    this.cargarPadronSiVacio();

    this.correcciones$
      .pipe(debounceTime(400), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.revalidarDetalle());
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['padronComunidad'] && this.items.length > 0) {
      this.recomprobarTodosLosItems();
    }
    if (changes['iCveComunidad'] && changes['iCveComunidad'].currentValue !== changes['iCveComunidad'].previousValue) {
      this.cargarPadronSiVacio();
    }
  }

  ngOnDestroy(): void {
    this.items.forEach((item) => this.detenerTemporizadorItem(item));
    if (this.timerReconexion) {
      clearInterval(this.timerReconexion);
      this.timerReconexion = null;
    }
  }

  // --- Selección de Archivos Múltiples -----------------------------------------------

  alSoltar(evento: DragEvent): void {
    evento.preventDefault();
    this.arrastrando = false;

    const archivos = evento.dataTransfer?.files;
    if (archivos && archivos.length > 0) {
      this.procesarArchivos(Array.from(archivos));
    }
  }

  alArrastrar(evento: DragEvent, dentro: boolean): void {
    evento.preventDefault();
    this.arrastrando = dentro;
  }

  alElegirArchivo(evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    const archivos = entrada.files;
    if (archivos && archivos.length > 0) {
      this.procesarArchivos(Array.from(archivos));
    }
    entrada.value = '';
  }

  private procesarArchivos(archivos: File[]): void {
    this.errorGlobal = null;
    const validos: File[] = [];

    // El tope se aplica sobre la tabla completa, no sobre cada seleccion: agregar de a
    // pocas veces no puede terminar en 200 constancias en pantalla.
    const cupo = this.maxArchivosLote - this.items.length;
    if (archivos.length > cupo) {
      this.errorGlobal =
        cupo <= 0
          ? `Ya hay ${this.maxArchivosLote} constancias en la lista, que es el máximo por lote. ` +
            'Registre o quite las actuales antes de agregar más.'
          : `Solo se admiten ${this.maxArchivosLote} constancias por lote. ` +
            `Se tomarán las primeras ${cupo} de las ${archivos.length} seleccionadas.`;
      archivos = archivos.slice(0, Math.max(0, cupo));
    }

    for (const archivo of archivos) {
      const esPdf = archivo.type === 'application/pdf' || archivo.name.toLowerCase().endsWith('.pdf');
      if (!esPdf) {
        this.errorGlobal = `El archivo "${archivo.name}" no es un PDF válido.`;
        continue;
      }

      if (archivo.size > this.configuracion.tamanoMaximoBytes) {
        const mb = Math.round(this.configuracion.tamanoMaximoBytes / 1024 / 1024);
        this.errorGlobal = `El archivo "${archivo.name}" excede el tamaño máximo permitido (${mb} MB).`;
        continue;
      }

      if (archivo.size === 0) {
        this.errorGlobal = `El archivo "${archivo.name}" está vacío.`;
        continue;
      }

      validos.push(archivo);
    }

    // Se dan de alta todas las filas antes de lanzar ningun analisis: asi el
    // conteo del lote ya esta completo cuando llegue la primera respuesta.
    const nuevos: ItemLecturaCurp[] = validos.map((archivo) => ({
      id: Math.random().toString(36).substring(2, 11),
      archivo,
      cargando: true,
      progreso: 0,
      faseTexto: TEXTO_EN_ESPERA,
      seleccionado: true,
    }));

    this.items.push(...nuevos);
    this.recalcularAvance();

    this.cola.push(...nuevos);
    this.despacharCola();
  }

  /** Arranca tantos analisis como permita el tope de simultaneos. */
  private despacharCola(): void {
    if (this.servidorReconectando) return;
    while (this.analisisEnCurso < this.maxAnalisisSimultaneos && this.cola.length > 0) {
      const item = this.cola.shift()!;
      this.analisisEnCurso++;
      item.faseTexto = this.fases[0];
      this.analizarItem(item);
    }
  }

  /**
   * Recalcula el conteo del lote y avisa una sola vez, en el momento en que
   * la ultima constancia deja de estar en proceso.
   */
  private recalcularAvance(): void {
    const veniaAnalizando = this.analizando;

    const total = this.items.length;
    const analizadas = this.items.filter((i) => !i.cargando).length;

    this.avance = {
      total,
      analizadas,
      conError: this.items.filter((i) => !!i.error).length,
    };
    this.analizando = total > 0 && analizadas < total;

    if (veniaAnalizando && !this.analizando && total > 0) {
      this.analisisCompletado.emit(this.avance);
    }
  }

  cargarPadronSiVacio(): void {
    if ((!this.padronComunidad || this.padronComunidad.length === 0) && this.iCveComunidad && this.iCveComunidad > 0) {
      this.productorService
        .lista(undefined, this.iCveComunidad)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res: any) => {
            if (res && res.status && Array.isArray(res.value)) {
              this.padronComunidad = res.value;
              this.recomprobarTodosLosItems();
            }
          },
          error: () => undefined,
        });
    }
  }

  recomprobarTodosLosItems(): void {
    this.items.forEach((item) => {
      if (!item.cargando && item.resultado && !item.registrado) {
        this.comprobarProductorYDocumento(item);
      }
    });
  }

  comprobarProductorYDocumento(item: ItemLecturaCurp): void {
    const curpExtraida = item.resultado?.campos?.curp?.valor?.trim().toUpperCase();
    if (!curpExtraida) {
      item.productorExistente = false;
      item.tieneDocumentoCurp = false;
      item.seleccionado = this.esElegibleParaRegistro(item);
      return;
    }

    // Buscar si el productor ya existe en el padrón de la comunidad
    const prodExistente = this.padronComunidad.find(
      (p) => p && p.cCURP && p.cCURP.trim().toUpperCase() === curpExtraida
    );

    if (prodExistente) {
      const idProd = Number(prodExistente.iCveProductor);
      item.productorExistente = true;
      item.iCveProductorExistente = idProd;
      const nombreCompleto = `${prodExistente.cNombre || ''} ${prodExistente.cPrimerApellido || ''}`.trim();
      item.nombreProductorExistente = nombreCompleto || `ID: ${idProd}`;

      // Verificar si ya tiene la constancia de CURP en su expediente
      if (this.expedienteTieneCurpCache.has(idProd)) {
        item.tieneDocumentoCurp = this.expedienteTieneCurpCache.get(idProd);
        item.verificandoExpediente = false;
        // Si ya tiene CURP, desmarcado por defecto para no sobrescribir sin confirmación; si no la tiene, seleccionado para adjuntar
        item.seleccionado = !item.tieneDocumentoCurp;
      } else {
        item.verificandoExpediente = true;
        const urlDocs = `${environment.endpoint}Documentos/ListarDocumentosProductor/${idProd}`;
        this.http
          .get<any>(urlDocs)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (resp) => {
              item.verificandoExpediente = false;
              const tieneCurp = !!(
                resp &&
                resp.status &&
                resp.value &&
                Array.isArray(resp.value) &&
                resp.value.some((d: any) => Number(d.iCveTipoDocumento) === this.idTipoDocumentoCurp)
              );
              this.expedienteTieneCurpCache.set(idProd, tieneCurp);
              item.tieneDocumentoCurp = tieneCurp;
              item.seleccionado = !tieneCurp;
            },
            error: () => {
              item.verificandoExpediente = false;
              item.tieneDocumentoCurp = false;
              item.seleccionado = true;
            },
          });
      }
    } else {
      item.productorExistente = false;
      item.tieneDocumentoCurp = false;
      item.verificandoExpediente = false;
      item.seleccionado = this.esElegibleParaRegistro(item);
    }
  }

  esElegibleParaRegistro(item: ItemLecturaCurp): boolean {
    if (!item || !item.resultado || item.registrado || item.cargando) return false;

    // Si el productor ya existe en la comunidad:
    // Solo requerimos tener la CURP leída válida (18 caracteres) para poder adjuntar el documento a su expediente
    if (item.productorExistente && item.iCveProductorExistente) {
      const curpVal = item.resultado.campos.curp?.valor?.trim();
      return !!curpVal && curpVal.length === 18;
    }

    const r = item.resultado;

    // Solo se permite captura automática como nuevo productor cuando la evaluación sea mayor o igual al 90% (0.90)
    if (r.confianzaGlobal < 0.90) return false;

    // Debe tener todos los datos requeridos extraídos para darlo de alta en BD
    const c = r.campos;
    const tieneCurp = !!c.curp?.valor && c.curp.valor.trim().length === 18;
    const tieneNombre = !!c.nombres?.valor && c.nombres.valor.trim().length > 0;
    const tienePaterno = !!c.apellidoPaterno?.valor && c.apellidoPaterno.valor.trim().length > 0;
    const tieneFechaNac = !!c.fechaNacimiento?.valor && c.fechaNacimiento.valor.trim().length > 0;

    return tieneCurp && tieneNombre && tienePaterno && tieneFechaNac;
  }

  // --- Selección de Filas -----------------------------------------------------------

  seleccionarTodos(evento: Event): void {
    const checked = (evento.target as HTMLInputElement).checked;
    this.items.forEach((item) => {
      if (this.esElegibleParaRegistro(item)) {
        item.seleccionado = checked;
      } else {
        item.seleccionado = false;
      }
    });
  }

  todosSeleccionados(): boolean {
    const elegibles = this.items.filter((i) => this.esElegibleParaRegistro(i));
    return elegibles.length > 0 && elegibles.every((i) => i.seleccionado);
  }

  contarAltasNuevas(): number {
    return this.items.filter((i) => i.seleccionado && !i.productorExistente && !i.registrado && !i.cargando).length;
  }

  contarAdjuntosExistentes(): number {
    return this.items.filter((i) => i.seleccionado && i.productorExistente && !i.registrado && !i.cargando).length;
  }

  contarSeleccionados(): number {
    return this.items.filter((i) => i.seleccionado && !i.registrado && !i.cargando).length;
  }

  obtenerTextoBotonRegistro(): string {
    const nuevas = this.contarAltasNuevas();
    const adjuntos = this.contarAdjuntosExistentes();
    const total = nuevas + adjuntos;
    if (total === 0) return 'Procesar Lote';
    if (nuevas > 0 && adjuntos === 0) return `Registrar ${nuevas} Productor(es) en BD`;
    if (nuevas === 0 && adjuntos > 0) return `Adjuntar ${adjuntos} Constancia(s) a Expediente(s)`;
    return `Procesar Lote (${nuevas} altas nuevas, ${adjuntos} adjuntos)`;
  }

  // --- Registro Masivo en Base de Datos ---------------------------------------------

  registrarSeleccionados(): void {
    if (!this.iCveComunidad || Number(this.iCveComunidad) <= 0) {
      Swal.fire({
        icon: 'warning',
        title: 'Comunidad Requerida',
        text: 'Primero debe guardar o seleccionar una Comunidad antes de registrar productores.',
        confirmButtonColor: '#1e3d2f',
      });
      return;
    }

    const aRegistrar = this.items.filter((i) => i.seleccionado && i.resultado && !i.registrado);
    if (aRegistrar.length === 0) {
      Swal.fire({
        icon: 'info',
        title: 'Sin selección',
        text: 'Por favor seleccione al menos una constancia de CURP válida para registrar o adjuntar.',
        confirmButtonColor: '#1e3d2f',
      });
      return;
    }

    const altasNuevas = this.contarAltasNuevas();
    const adjuntos = this.contarAdjuntosExistentes();

    let mensajeHtml = '';
    if (altasNuevas > 0 && adjuntos > 0) {
      mensajeHtml = `Se procederá a dar de alta <strong>${altasNuevas}</strong> nuevo(s) productor(es) y a adjuntar la constancia de CURP al expediente de <strong>${adjuntos}</strong> productor(es) ya existente(s).`;
    } else if (altasNuevas > 0) {
      mensajeHtml = `Se procederá a crear <strong>${altasNuevas}</strong> nuevo(s) productor(es) en la comunidad con sus constancias en PDF.`;
    } else {
      mensajeHtml = `Se procederá a adjuntar la constancia de CURP al expediente de <strong>${adjuntos}</strong> productor(es) ya registrado(s).`;
    }

    const usuarioStorage = this.utilidadService.obtenerSesionUsuarioStorage();
    const idUsuario = usuarioStorage?.iCveUsuario || 1;

    Swal.fire({
      title: '¿Procesar Lote de Constancias?',
      html: mensajeHtml,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#1e3d2f',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Sí, Procesar',
      cancelButtonText: 'Cancelar',
    }).then((res) => {
      if (res.isConfirmed) {
        this.ejecutarRegistroMasivo(aRegistrar, idUsuario);
      }
    });
  }

  private ejecutarRegistroMasivo(itemsARegistrar: ItemLecturaCurp[], idUsuario: number): void {
    this.guardandoMasivo = true;

    Swal.fire({
      title: 'Procesando Lote...',
      html: 'Por favor espere mientras se registran productores y se adjuntan los documentos en Drive y base de datos.',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });

    let exitosos: any[] = [];
    let errores: string[] = [];
    let procesados = 0;

    itemsARegistrar.forEach((item) => {
      const r = item.resultado!;
      const curpVal = (r.campos.curp?.valor || '').trim().toUpperCase();

      // CASO 1: El productor ya existe en la comunidad -> Subir directamente el documento sin intentar crear
      if (item.productorExistente && item.iCveProductorExistente) {
        const idProdExistente = item.iCveProductorExistente;
        this.servicio.subirDocumentoProductor(item.archivo, idProdExistente, curpVal, idUsuario, this.idTipoDocumentoCurp).subscribe({
          next: (respDoc) => {
            procesados++;
            if (respDoc && respDoc.status) {
              item.registrado = true;
              item.seleccionado = false;
              item.tieneDocumentoCurp = true;
              item.esExistente = true;
              item.iCveProductorRegistrado = idProdExistente;
              this.expedienteTieneCurpCache.set(idProdExistente, true);
              exitosos.push({ cCURP: curpVal, iCveProductor: idProdExistente, esExistente: true });
            } else {
              const msgDoc = respDoc?.msg || 'Error desconocido al subir a Drive';
              errores.push(`"<strong>${item.archivo.name}</strong>" (${curpVal}): Falló adjuntar a expediente (${msgDoc})`);
            }
            this.verificarFinRegistro(procesados, itemsARegistrar.length, exitosos, errores);
          },
          error: (errDoc) => {
            procesados++;
            const msgErrDoc = errDoc.error?.msg || errDoc.message || 'Error al conectar con Drive';
            errores.push(`"<strong>${item.archivo.name}</strong>" (${curpVal}): Falló adjuntar a expediente (${msgErrDoc})`);
            this.verificarFinRegistro(procesados, itemsARegistrar.length, exitosos, errores);
          },
        });
        return;
      }

      // CASO 2: Productor Nuevo -> Crear productor y subir documento
      const nombresVal = r.campos.nombres?.valor || '';
      const paternoVal = r.campos.apellidoPaterno?.valor || '';
      const maternoVal = r.campos.apellidoMaterno?.valor || '';

      // Determinar sexo: 'Hombre' | 'Mujer' -> 1 | 2
      let sexoId = 1;
      const sexoTexto = (r.campos.sexo?.valor || '').toLowerCase();
      if (sexoTexto.includes('mujer') || sexoTexto.includes('femenino') || sexoTexto === 'm') {
        sexoId = 2;
      }

      const dto = {
        iCveProductor: 0,
        iCveComunidad: Number(this.iCveComunidad),
        cCURP: curpVal,
        cNombre: nombresVal.trim().toUpperCase(),
        cPrimerApellido: paternoVal.trim().toUpperCase(),
        cSegundoApellido: maternoVal ? maternoVal.trim().toUpperCase() : null,
        iCveSexo: sexoId,
        iCveEntidadFederativa: this.iCveEntidadFederativa ? Number(this.iCveEntidadFederativa) : null,
        iCveMunicipio: this.iCveMunicipio ? Number(this.iCveMunicipio) : null,
        cLocalidad: this.cLocalidad || null,
        cTelefonoMovil: '',
        cEmail: null,
        bActivo: true,
        bDatosVerificados: r.estado === 'Valido',
        iCveUsuarioRegistro: idUsuario,
      };

      this.productorService.crear(dto).subscribe({
        next: (response) => {
          if (response.status) {
            const prodObj = response.value;
            const iCveProductorNuevo = typeof prodObj === 'object' && prodObj !== null ? Number(prodObj.iCveProductor || 0) : Number(prodObj);
            item.registrado = true;
            item.seleccionado = false;
            item.esExistente = false;
            item.iCveProductorRegistrado = iCveProductorNuevo;
            this.expedienteTieneCurpCache.set(iCveProductorNuevo, true);

            // Subir automáticamente el archivo PDF de la constancia de CURP como documento del productor
            this.servicio.subirDocumentoProductor(item.archivo, iCveProductorNuevo, dto.cCURP, idUsuario, this.idTipoDocumentoCurp).subscribe({
              next: (respDoc) => {
                procesados++;
                exitosos.push({ ...dto, iCveProductor: iCveProductorNuevo, esExistente: false });
                if (!respDoc || !respDoc.status) {
                  const msgDoc = respDoc?.msg || 'Error desconocido al subir a Drive';
                  errores.push(`"<strong>${item.archivo.name}</strong>": Productor registrado (ID: ${iCveProductorNuevo}), pero aviso en Drive: ${msgDoc}`);
                }
                this.verificarFinRegistro(procesados, itemsARegistrar.length, exitosos, errores);
              },
              error: (errDoc) => {
                procesados++;
                exitosos.push({ ...dto, iCveProductor: iCveProductorNuevo, esExistente: false });
                const msgErrDoc = errDoc.error?.msg || errDoc.message || 'Error al conectar con Drive';
                errores.push(`"<strong>${item.archivo.name}</strong>": Productor registrado (ID: ${iCveProductorNuevo}), pero falló guardar en Drive (${msgErrDoc})`);
                this.verificarFinRegistro(procesados, itemsARegistrar.length, exitosos, errores);
              },
            });
          } else {
            procesados++;
            errores.push(`"<strong>${item.archivo.name}</strong>" (${curpVal}): ${response.msg}`);
            this.verificarFinRegistro(procesados, itemsARegistrar.length, exitosos, errores);
          }
        },
        error: (err) => {
          procesados++;
          const mensajeDetalle = err.error?.msg || err.message || 'Error al conectar';
          errores.push(`"<strong>${item.archivo.name}</strong>": ${mensajeDetalle}`);
          this.verificarFinRegistro(procesados, itemsARegistrar.length, exitosos, errores);
        },
      });
    });
  }

  private verificarFinRegistro(procesados: number, total: number, exitosos: any[], errores: string[]): void {
    if (procesados < total) return;
    this.guardandoMasivo = false;

    if (exitosos.length > 0) {
      this.productoresRegistrados.emit(exitosos);
    }

    const nuevosCount = exitosos.filter((e) => !e.esExistente).length;
    const adjuntosCount = exitosos.filter((e) => e.esExistente).length;

    let detalleExito = '';
    if (nuevosCount > 0 && adjuntosCount > 0) {
      detalleExito = `Se registraron <strong>${nuevosCount}</strong> productor(es) nuevo(s) y se adjuntó la constancia a <strong>${adjuntosCount}</strong> productor(es) existente(s).`;
    } else if (nuevosCount > 0) {
      detalleExito = `Se registraron correctamente <strong>${nuevosCount}</strong> productor(es) en la comunidad.`;
    } else if (adjuntosCount > 0) {
      detalleExito = `Se adjuntaron correctamente <strong>${adjuntosCount}</strong> constancia(s) a los expedientes de productores existentes.`;
    }

    if (errores.length === 0) {
      Swal.fire({
        icon: 'success',
        title: '¡Operación Exitosa!',
        html: detalleExito,
        confirmButtonColor: '#1e3d2f',
      });
    } else {
      Swal.fire({
        icon: 'warning',
        title: 'Operación Completada con Avisos',
        html: `<p>${detalleExito || `Se procesaron <strong>${exitosos.length}</strong> de <strong>${total}</strong> constancias.`}</p>
               <div style="text-align: left; max-height: 150px; overflow-y: auto; font-size: 13px; background: #fee2e2; padding: 10px; border-radius: 6px;">
                 ${errores.join('<br/>')}
               </div>`,
        confirmButtonColor: '#1e3d2f',
      });
    }
  }

  // --- Análisis por Archivo ----------------------------------------------------------

  private analizarItem(item: ItemLecturaCurp): void {
    this.servicio
      .analizar(item.archivo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        // Libera el turno pase lo que pase: sin esto un error deja la cola atascada.
        finalize(() => {
          this.analisisEnCurso--;
          if (!this.servidorReconectando) {
            this.despacharCola();
          }
        })
      )
      .subscribe({
        next: (p) => this.alProgresarItem(item, p),
        error: (e: any) => this.alFallarItem(item, e),
      });
  }

  private alProgresarItem(item: ItemLecturaCurp, p: ProgresoAnalisis): void {
    if (p.fase === 'subiendo') {
      this.detenerTemporizadorItem(item);
      item.progreso = p.porcentaje;
      item.faseTexto = this.fases[0];
      return;
    }

    if (p.fase === 'procesando') {
      this.arrancarTemporizadorItem(item);
      return;
    }

    this.detenerTemporizadorItem(item);
    item.cargando = false;
    item.progreso = 100;
    item.faseTexto = '';
    item.resultado = p.resultado ?? null;
    item.verificaciones = p.resultado?.verificaciones ?? [];
    this.comprobarProductorYDocumento(item);
    this.recalcularAvance();

    if (p.resultado) {
      this.datosExtraidos.emit(p.resultado);
    }
  }

  private alFallarItem(item: ItemLecturaCurp, e: any): void {
    this.detenerTemporizadorItem(item);

    const errorMsg = e?.message || '';
    const status = e?.status;
    const esCaidaServidor =
      status === 0 ||
      status === 502 ||
      status === 503 ||
      status === 504 ||
      errorMsg.includes(': 0 ') ||
      errorMsg.includes('0 Unknown Error');

    item.intentos = (item.intentos || 0) + 1;

    // Si el servidor se cayó o reinició y aún no superamos 2 reintentos, pausar cola y esperar salud de API
    if (esCaidaServidor && item.intentos <= 2) {
      this.servidorReconectando = true;
      item.cargando = true;
      item.progreso = 0;
      item.faseTexto = `Servicio reiniciándose. Esperando reconexión (intento ${item.intentos}/2)...`;

      if (this.timerReconexion) {
        clearInterval(this.timerReconexion);
      }

      this.timerReconexion = setInterval(() => {
        const urlHealth = `${environment.endpoint}MIG/VerificarConexionAPI`;
        this.http.get<any>(urlHealth).subscribe({
          next: (res) => {
            if (res && res.status) {
              clearInterval(this.timerReconexion);
              this.timerReconexion = null;

              // Pausa de 1.5s para estabilizar el nuevo proceso de IIS
              setTimeout(() => {
                this.servidorReconectando = false;
                item.faseTexto = 'Servicio restablecido, reanudando análisis...';
                // Devolver el elemento al principio de la cola y reanudar
                this.cola.unshift(item);
                this.despacharCola();
              }, 1500);
            }
          },
          error: () => {
            // Sigue esperando a que la API vuelva
          }
        });
      }, 3000);
      return;
    }

    // Si no es caída de servidor o ya agotó los 2 intentos:
    if (this.servidorReconectando) {
      this.servidorReconectando = false;
      if (this.timerReconexion) {
        clearInterval(this.timerReconexion);
        this.timerReconexion = null;
      }
    }

    item.cargando = false;
    item.progreso = 0;
    item.faseTexto = '';

    if (esCaidaServidor && item.intentos > 2) {
      item.error = 'El archivo provocó un reinicio del servicio en el servidor o está dañado.';
    } else {
      item.error = errorMsg || 'No se pudo analizar el documento.';
    }

    this.recalcularAvance();

    // Continuar con los demás archivos tras una breve pausa defensiva de 500 ms
    setTimeout(() => {
      this.despacharCola();
    }, 500);
  }

  private arrancarTemporizadorItem(item: ItemLecturaCurp): void {
    if (item.temporizador) return;

    const duracionMs = Math.max(1, this.configuracion.duracionEstimadaSegundos) * 1000;
    const intervaloMs = 200;
    let transcurrido = 0;

    item.temporizador = setInterval(() => {
      transcurrido += intervaloMs;
      const avance = Math.min(1, transcurrido / duracionMs);
      item.progreso = Math.min(95, 50 + Math.round(avance * 45));

      const indice = 1 + Math.min(this.fases.length - 2, Math.floor(avance * (this.fases.length - 1)));
      item.faseTexto = this.fases[indice];
    }, intervaloMs);
  }

  private detenerTemporizadorItem(item: ItemLecturaCurp): void {
    if (!item.temporizador) return;
    clearInterval(item.temporizador);
    item.temporizador = null;
  }

  // --- Modal de Detalle --------------------------------------------------------------

  abrirModalDetalle(item: ItemLecturaCurp): void {
    if (!item.resultado) return;
    this.itemSeleccionadoModal = item;
    this.mostrarModalDetalle = true;
  }

  cerrarModalDetalle(): void {
    this.mostrarModalDetalle = false;
    this.itemSeleccionadoModal = null;
  }

  /**
   * Vuelve a poner en cola una constancia que fallo, sin obligar a buscar el PDF otra
   * vez en el dispositivo. En campo la mayoria de los fallos son de red y se resuelven
   * en el segundo intento; el archivo ya lo tenemos en memoria.
   */
  reintentarItem(item: ItemLecturaCurp): void {
    if (item.cargando || this.cola.includes(item)) return;

    this.detenerTemporizadorItem(item);
    item.error = null;
    item.resultado = null;
    item.verificaciones = [];
    item.progreso = 0;
    item.intentos = 0;
    item.cargando = true;
    item.faseTexto = TEXTO_EN_ESPERA;

    this.recalcularAvance();
    this.cola.push(item);
    this.despacharCola();
  }

  eliminarItem(indice: number): void {
    const item = this.items[indice];
    if (item) {
      this.detenerTemporizadorItem(item);
      if (this.itemSeleccionadoModal?.id === item.id) {
        this.cerrarModalDetalle();
      }
    }
    // Si todavia esperaba turno se saca de la cola: analizar un PDF que ya no esta en
    // la tabla solo le quita el turno a los que siguen.
    if (item) {
      const enCola = this.cola.indexOf(item);
      if (enCola >= 0) this.cola.splice(enCola, 1);
    }

    this.items.splice(indice, 1);
    this.recalcularAvance();
  }

  limpiarTodo(): void {
    this.items.forEach((item) => this.detenerTemporizadorItem(item));
    if (this.timerReconexion) {
      clearInterval(this.timerReconexion);
      this.timerReconexion = null;
    }
    this.servidorReconectando = false;
    this.cola.length = 0;
    this.items = [];
    this.cerrarModalDetalle();
    this.errorGlobal = null;
    this.analizando = false;
    this.avance = { total: 0, analizadas: 0, conError: 0 };
  }

  // --- Corrección manual en Modal ----------------------------------------------------

  corregirDetalle(clave: keyof CamposCurp, valor: string): void {
    if (!this.itemSeleccionadoModal?.resultado) return;

    const limpio = valor.trim();
    const res = this.itemSeleccionadoModal.resultado;
    const anterior = res.campos[clave];

    res.campos[clave] = {
      ...anterior,
      valor: limpio.length > 0 ? limpio : null,
      confianza: limpio.length > 0 ? 1 : 0,
      origen: 'CorreccionManual' as OrigenDato,
      corregidoManualmente: true,
    };

    this.correcciones$.next();
  }

  private revalidarDetalle(): void {
    if (!this.itemSeleccionadoModal?.resultado) return;

    const item = this.itemSeleccionadoModal;
    this.servicio
      .revalidar(item.resultado!.campos)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (v) => {
          if (item) item.verificaciones = v;
        },
        error: (e: Error) => (this.errorGlobal = `No se pudieron recalcular las verificaciones: ${e.message}`),
      });
  }

  hayCorreccionesManualesDetalle(): boolean {
    if (!this.itemSeleccionadoModal?.resultado) return false;
    const campos = this.itemSeleccionadoModal.resultado.campos;
    return this.clavesCampo.some((c) => campos[c].corregidoManualmente);
  }

  // --- Helpers de Presentación -------------------------------------------------------

  campo(clave: keyof CamposCurp, item: ItemLecturaCurp | null = this.itemSeleccionadoModal): CampoExtraido {
    return item!.resultado!.campos[clave];
  }

  banda(confianza: number, tieneValor: boolean): BandaConfianza {
    if (!tieneValor) return 'sin-dato';
    const alta = this.configuracion?.confianzaCampoAlta ?? 0.9;
    const media = this.configuracion?.confianzaCampoMedia ?? 0.6;
    if (confianza >= alta) return 'alta';
    if (confianza >= media) return 'media';
    return 'baja';
  }

  textoBanda(banda: BandaConfianza): string {
    switch (banda) {
      case 'alta':
        return 'Confianza alta';
      case 'media':
        return 'Confianza media';
      case 'baja':
        return 'Confianza baja';
      default:
        return 'Sin dato';
    }
  }

  porcentaje(confianza: number): string {
    return `${Math.round(confianza * 100)}%`;
  }

  obtenerEstado(item: ItemLecturaCurp | null = this.itemSeleccionadoModal): EstadoLectura {
    if (!item?.resultado) return 'RequiereRevision';
    const r = item.resultado;
    const tieneFallas = item.verificaciones?.some((v) => v.resultado === 'Falla');
    
    // Si la confianza es >= 90% (0.90) y no hay fallas de verificación, es VÁLIDO.
    if (r.confianzaGlobal >= 0.90 && !tieneFallas) {
      return 'Valido';
    }
    if (tieneFallas) {
      return 'ErrorClaro';
    }
    return r.estado || 'RequiereRevision';
  }

  textoEstado(estado?: EstadoLectura, item: ItemLecturaCurp | null = null): string {
    if (item?.verificandoExpediente) {
      return 'Verificando expediente...';
    }
    if (item?.productorExistente) {
      if (item.tieneDocumentoCurp) {
        return 'Productor y CURP ya en expediente';
      }
      return 'Productor existente (Falta CURP)';
    }

    const est = item ? this.obtenerEstado(item) : (estado === 'Valido' ? 'Valido' : estado === 'ErrorClaro' ? 'ErrorClaro' : 'RequiereRevision');
    switch (est) {
      case 'Valido':
        return 'Nuevo Productor';
      case 'ErrorClaro':
        return 'Error claro';
      default:
        return 'Requiere revisión';
    }
  }

  claseEstado(estado?: EstadoLectura, item: ItemLecturaCurp | null = null): string {
    if (item?.verificandoExpediente) {
      return 'estado-verificando';
    }
    if (item?.productorExistente) {
      if (item.tieneDocumentoCurp) {
        return 'estado-existente-con-doc';
      }
      return 'estado-existente-sin-doc';
    }

    const est = item ? this.obtenerEstado(item) : (estado === 'Valido' ? 'Valido' : estado === 'ErrorClaro' ? 'ErrorClaro' : 'RequiereRevision');
    switch (est) {
      case 'Valido':
        return 'estado-valido';
      case 'ErrorClaro':
        return 'estado-error';
      default:
        return 'estado-revision';
    }
  }

  textoResultado(r: ResultadoVerificacion): string {
    switch (r) {
      case 'Pasa':
        return 'Pasa';
      case 'Falla':
        return 'Falla';
      default:
        return 'No evaluable';
    }
  }

  verificacion(codigo: CodigoVerificacion, item: ItemLecturaCurp | null = this.itemSeleccionadoModal): Verificacion | undefined {
    return item?.verificaciones?.find((v) => v.codigo === codigo);
  }

  get codigosVerificacion(): CodigoVerificacion[] {
    return Object.keys(this.etiquetaVerificacion) as CodigoVerificacion[];
  }

  similitudFrase(f: FraseDetectada): string {
    return `${Math.round(f.similitud * 100)} %`;
  }

  get imagenDocumentoModal(): string | null {
    const base64 = this.itemSeleccionadoModal?.resultado?.imagenPagina1Base64;
    return base64 ? `data:image/jpeg;base64,${base64}` : null;
  }

  duracionLegible(duracion?: string): string {
    if (!duracion) return '';
    const partes = duracion.split(':');
    if (partes.length !== 3) return duracion;
    return `${Number(partes[2]).toFixed(1)} s`;
  }

  formatearTamano(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  }
}
