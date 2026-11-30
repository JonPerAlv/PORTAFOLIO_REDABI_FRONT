import {
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import Swal from 'sweetalert2';

import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { IneLectorService } from '../ine-lector/ine-lector.service';
import { IneLecturaResultado } from '../ine-lector/ine-lectura.models';
import { IneRepartoService } from './ine-reparto.service';
import {
  ProductorPadron,
  ResultadoEmparejamiento,
  degradarDuplicados,
  emparejar,
} from './emparejador';

/** Una identificacion del lote, con el productor que le toca. */
export interface FilaReparto {
  id: string;
  archivo: File;

  cargando: boolean;
  progreso: number;
  faseTexto: string;
  error?: string | null;

  emparejamiento?: ResultadoEmparejamiento;

  /** El productor elegido. 0 mientras no hay ninguno. Se puede corregir a mano. */
  iCveProductorElegido: number;

  /** Puesto a mano por el tecnico, no por el emparejador. Se marca en la fila. */
  corregidoAMano: boolean;

  seleccionado: boolean;
  aviso?: string | null;

  subiendo?: boolean;
  subido?: boolean;
  errorSubida?: string | null;

  textoExtraido?: string;
  claveVinculacion?: string | null;
}

export interface ResumenReparto {
  total: number;
  asignados: number;
  enRevision: number;
  subidos: number;
}

const TEXTO_EN_ESPERA = 'En espera de turno';

/**
 * Reparto masivo de identificaciones entre los productores YA dados de alta en la comunidad.
 *
 * No da de alta a nadie ni lee nada nuevo: encima esta la carga masiva de CURP, que es la
 * que crea productores. Esta seccion solo reparte documentos entre los que ya existen, y por
 * eso el conjunto de destinos es cerrado. Ahi esta la clave de que funcione con lecturas
 * sucias: no hay que leer bien, hay que elegir entre unas decenas.
 *
 * Todo el emparejamiento ocurre en el navegador sobre datos que la API ya devuelve. No se
 * anadio ni un endpoint.
 */
@Component({
  selector: 'app-ine-reparto',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './ine-reparto.component.html',
  styleUrls: ['./ine-reparto.component.scss'],
})
export class IneRepartoComponent implements OnChanges, OnDestroy {
  private readonly lector = inject(IneLectorService);
  private readonly servicio = inject(IneRepartoService);
  private readonly utilidadService = inject(UtilidadService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sanitizador = inject(DomSanitizer);

  @Input() iCveComunidad: number | null = null;

  /** Se emite al terminar una aceptacion masiva, con lo que acabo archivado. */
  @Output() identificacionesArchivadas = new EventEmitter<ResumenReparto>();

  padron: ProductorPadron[] = [];
  cargandoPadron = false;
  errorGlobal: string | null = null;

  filas: FilaReparto[] = [];
  arrastrando = false;
  analizando = false;
  archivando = false;

  /**
   * Conteos del lote. Son CAMPOS y se recalculan en momentos concretos: un getter que
   * recorra la lista se reevalua en cada ciclo de deteccion de cambios, y con 50 filas eso
   * se nota en un equipo de campo.
   */
  avance: ResumenReparto = { total: 0, asignados: 0, enRevision: 0, subidos: 0 };

  readonly maxArchivosLote = 200;

  /**
   * Analisis simultaneos: 6 conexiones en paralelo para aprovechar la concurrencia
   * configurada en el servidor y acelerar los lotes masivos.
   */
  private readonly maxAnalisisSimultaneos = 6;

  private readonly cola: FilaReparto[] = [];
  private analisisEnCurso = 0;

  /** Id del tipo "Identificación Oficial", resuelto contra el catalogo al arrancar. */
  private idTipoIdentificacion = 1;

  /** Expedientes ya consultados, para no volver a preguntar por el mismo productor. */
  private readonly identificacionYaEnExpediente = new Map<number, boolean>();

  // --- Vista previa del documento ---------------------------------------------------
  filaVistaPrevia: FilaReparto | null = null;
  urlVistaPrevia: SafeResourceUrl | null = null;

  /** La URL cruda del blob. Se guarda aparte para poder revocarla; la saneada no sirve. */
  private urlObjeto: string | null = null;

  ngOnChanges(cambios: SimpleChanges): void {
    if (cambios['iCveComunidad']) this.cargarPadron();
  }

  ngOnDestroy(): void {
    this.revocarVistaPrevia();
  }

  /**
   * Muestra el PDF tal cual, desde el archivo que ya esta en memoria.
   *
   * No se pide nada al servidor ni se guarda la imagen que devuelve el analisis: el File ya
   * esta aqui, un blob se ve entero —no solo la primera pagina— y cincuenta base64 de vista
   * previa colgando de las filas serian varios megas de cadenas que nadie mira a la vez.
   */
  abrirVistaPrevia(fila: FilaReparto): void {
    this.revocarVistaPrevia();
    this.urlObjeto = URL.createObjectURL(fila.archivo);
    this.urlVistaPrevia = this.sanitizador.bypassSecurityTrustResourceUrl(this.urlObjeto);
    this.filaVistaPrevia = fila;
  }

  cerrarVistaPrevia(): void {
    this.revocarVistaPrevia();
    this.filaVistaPrevia = null;
  }

  /** Sin esto cada apertura deja el blob retenido hasta que se recargue la pestaña. */
  private revocarVistaPrevia(): void {
    if (this.urlObjeto) URL.revokeObjectURL(this.urlObjeto);
    this.urlObjeto = null;
    this.urlVistaPrevia = null;
  }

  // ==================== PADRÓN ====================

  cargarPadron(): void {
    const id = Number(this.iCveComunidad);
    if (!id || id <= 0) {
      this.padron = [];
      return;
    }

    this.cargandoPadron = true;
    this.errorGlobal = null;

    this.servicio
      .idTipoIdentificacion()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (tipo) => (this.idTipoIdentificacion = tipo) });

    this.servicio
      .padron(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (padron) => {
          this.padron = padron;
          this.cargandoPadron = false;
          if (this.filas.length > 0) {
            this.reemparejarFilasPendientes();
          }
          if (padron.length === 0) {
            this.errorGlobal =
              'La comunidad todavía no tiene productores dados de alta. ' +
              'Registre el padrón con la carga masiva de CURP antes de repartir identificaciones.';
          } else if (this.errorGlobal && this.errorGlobal.includes('todavía no tiene productores')) {
            this.errorGlobal = null;
          }
        },
        // El detalle va en el mensaje a proposito: "no se pudo cargar el padrón" a secas
        // no distingue un 404 de ruta mal escrita de una sesión caducada o del servidor
        // caído, y las tres se arreglan de forma distinta.
        error: (e) => {
          this.cargandoPadron = false;
          this.padron = [];
          const codigo = e?.status ? ` (HTTP ${e.status})` : '';
          this.errorGlobal = `No se pudo cargar el padrón de la comunidad${codigo}.`;
        },
      });
  }

  /** Reevalúa identificaciones que no se habían podido asociar al recibir nuevos productores en el padrón */
  reemparejarFilasPendientes(): void {
    let reasignados = 0;
    for (const fila of this.filas) {
      if (!fila.cargando && !fila.corregidoAMano && fila.iCveProductorElegido <= 0 && fila.textoExtraido) {
        fila.emparejamiento = emparejar(this.padron, fila.textoExtraido, fila.claveVinculacion ?? null);
        if (fila.emparejamiento.veredicto === 'asignado') {
          const elegido = fila.emparejamiento.candidatos[0].productor;
          fila.iCveProductorElegido = elegido.iCveProductor;
          fila.aviso = null;
          fila.seleccionado = true;
          this.comprobarExpediente(fila, elegido.iCveProductor);
          reasignados++;
        }
      }
    }
    if (reasignados > 0) {
      degradarDuplicados(this.filas);
      this.recalcularAvance();
    }
  }

  // ==================== ENTRADA DE ARCHIVOS ====================

  alArrastrar(evento: DragEvent, entrando: boolean): void {
    evento.preventDefault();
    evento.stopPropagation();
    this.arrastrando = entrando;
  }

  alSoltar(evento: DragEvent): void {
    this.alArrastrar(evento, false);
    if (evento.dataTransfer?.files) this.admitir(Array.from(evento.dataTransfer.files));
  }

  alElegirArchivos(evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    if (entrada.files) this.admitir(Array.from(entrada.files));
    entrada.value = '';
  }

  private admitir(archivos: File[]): void {
    this.errorGlobal = null;

    if (this.padron.length === 0) {
      this.errorGlobal = 'Cargue primero el padrón de la comunidad.';
      return;
    }

    const validos: File[] = [];

    for (const archivo of archivos) {
      if (this.filas.length + validos.length >= this.maxArchivosLote) {
        this.errorGlobal =
          `Solo se admiten ${this.maxArchivosLote} identificaciones por lote. ` +
          'El resto quedó fuera.';
        break;
      }
      if (!archivo.name.toLowerCase().endsWith('.pdf')) {
        this.errorGlobal = `"${archivo.name}" no es un PDF.`;
        continue;
      }
      if (archivo.size === 0) {
        this.errorGlobal = `"${archivo.name}" está vacío.`;
        continue;
      }
      validos.push(archivo);
    }

    // Se dan de alta todas las filas antes de lanzar ningun analisis, para que el conteo
    // del lote este completo cuando llegue la primera respuesta.
    const nuevas: FilaReparto[] = validos.map((archivo) => ({
      id: Math.random().toString(36).substring(2, 11),
      archivo,
      cargando: true,
      progreso: 0,
      faseTexto: TEXTO_EN_ESPERA,
      iCveProductorElegido: 0,
      corregidoAMano: false,
      seleccionado: true,
    }));

    this.filas.push(...nuevas);
    this.recalcularAvance();

    this.cola.push(...nuevas);
    this.despacharCola();
  }

  // ==================== ANÁLISIS ====================

  private despacharCola(): void {
    while (this.analisisEnCurso < this.maxAnalisisSimultaneos && this.cola.length > 0) {
      const fila = this.cola.shift()!;
      this.analisisEnCurso++;
      this.analizando = true;
      fila.faseTexto = 'Subiendo el documento';
      this.analizar(fila);
    }
  }

  private analizar(fila: FilaReparto): void {
    this.lector
      .analizar(fila.archivo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (progreso) => {
          fila.progreso = progreso.porcentaje;
          fila.faseTexto = progreso.fase === 'subiendo' ? 'Subiendo el documento' : 'Leyendo la credencial';
          if (progreso.fase === 'listo' && progreso.resultado) {
            this.resolver(fila, progreso.resultado);
          }
        },
        error: (e) => {
          fila.cargando = false;
          fila.error = e?.message ?? 'No se pudo analizar el documento.';
          this.terminarUno();
        },
        complete: () => {
          if (fila.cargando) {
            fila.cargando = false;
            this.terminarUno();
          }
        },
      });
  }

  /** Empareja lo leido con el padron y deja la fila lista para revisar. */
  private resolver(fila: FilaReparto, resultado: IneLecturaResultado): void {
    fila.cargando = false;
    fila.progreso = 100;

    const credencial = resultado.credenciales[0] ?? null;

    // El texto del OCR MAS las tres lineas crudas de la MRZ. Las lineas no sobran: cuando
    // la banda deducida del QR acierta a la primera, el lector no llega a pasar el OCR por
    // la pagina y textoFuente viene vacio.
    const texto = [
      resultado.textoFuente ?? '',
      credencial?.mrz?.linea1 ?? '',
      credencial?.mrz?.linea2 ?? '',
      credencial?.mrz?.linea3 ?? '',
    ].join(' | ');

    const clave = credencial?.campos?.claveVinculacion?.valor ?? null;

    fila.textoExtraido = texto;
    fila.claveVinculacion = clave;

    fila.emparejamiento = emparejar(this.padron, texto, clave);

    if (fila.emparejamiento.veredicto === 'asignado') {
      const elegido = fila.emparejamiento.candidatos[0].productor;
      fila.iCveProductorElegido = elegido.iCveProductor;
      this.comprobarExpediente(fila, elegido.iCveProductor);
    } else {
      // El aviso cuelga de que NO se haya podido asignar, no de por que. Al tecnico le da
      // igual si falto el texto del OCR, si la credencial estaba boca abajo o si el titular
      // no esta en el padron: en los tres casos lo que tiene que hacer es lo mismo.
      fila.aviso = 'Identificación no detectada. Asigne manualmente.';
    }

    this.terminarUno();
  }

  /**
   * Avisa si el productor ya tiene una identificacion vigente en su expediente.
   *
   * Se consulta aqui, segun se resuelve cada fila, y no al aceptar: repartido a lo largo
   * del analisis no cuesta espera, mientras que cuarenta consultas de golpe al pulsar
   * "aceptar" si se notan con mala señal.
   */
  private comprobarExpediente(fila: FilaReparto, iCveProductor: number): void {
    const enCache = this.identificacionYaEnExpediente.get(iCveProductor);
    if (enCache !== undefined) {
      if (enCache) this.marcarYaTiene(fila);
      return;
    }

    this.servicio
      .tieneIdentificacion(iCveProductor)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (tiene) => {
          this.identificacionYaEnExpediente.set(iCveProductor, tiene);
          if (tiene) {
            this.marcarYaTiene(fila);
            this.recalcularAvance();
          }
        },
      });
  }

  private marcarYaTiene(fila: FilaReparto): void {
    if (fila.emparejamiento) fila.emparejamiento.veredicto = 'dudoso';
    fila.seleccionado = false;
    fila.aviso =
      'Este productor ya tiene una identificación vigente en su expediente. ' +
      'Revise antes de reemplazarla.';
  }

  private terminarUno(): void {
    this.analisisEnCurso--;

    if (this.cola.length > 0) {
      this.despacharCola();
    } else if (this.analisisEnCurso <= 0) {
      this.analisisEnCurso = 0;
      this.analizando = false;

      // Dos archivos no pueden ser del mismo titular. Cuando se pelean, NO se sabe cual
      // esta mal, asi que los dos van a revision.
      degradarDuplicados(this.filas);
      for (const fila of this.filas) {
        if (fila.emparejamiento?.veredicto !== 'asignado' && !fila.corregidoAMano) {
          fila.seleccionado = fila.iCveProductorElegido > 0 && !fila.aviso;
        }
      }
    }

    this.recalcularAvance();
  }

  // ==================== REVISIÓN ====================

  alCambiarProductor(fila: FilaReparto): void {
    fila.corregidoAMano = fila.iCveProductorElegido > 0;
    fila.aviso = null;
    fila.seleccionado = fila.iCveProductorElegido > 0;

    if (fila.iCveProductorElegido > 0) {
      this.comprobarExpediente(fila, fila.iCveProductorElegido);
    }
    this.recalcularAvance();
  }

  quitar(fila: FilaReparto): void {
    this.filas = this.filas.filter((f) => f.id !== fila.id);
    this.recalcularAvance();
  }

  limpiar(): void {
    this.filas = [];
    this.cola.length = 0;
    this.recalcularAvance();
  }

  alternarTodas(marcar: boolean): void {
    for (const fila of this.filas) {
      if (fila.subido || fila.iCveProductorElegido <= 0) continue;
      fila.seleccionado = marcar;
    }
    this.recalcularAvance();
  }

  private recalcularAvance(): void {
    let asignados = 0;
    let enRevision = 0;
    let subidos = 0;

    for (const fila of this.filas) {
      if (fila.subido) subidos++;
      if (fila.iCveProductorElegido > 0 && fila.emparejamiento?.veredicto === 'asignado') asignados++;
      else if (!fila.cargando) enRevision++;
    }

    this.avance = { total: this.filas.length, asignados, enRevision, subidos };
  }

  // ==================== ACEPTACIÓN MASIVA ====================

  get listasParaArchivar(): FilaReparto[] {
    return this.filas.filter((f) => f.seleccionado && f.iCveProductorElegido > 0 && !f.subido);
  }

  aceptarSeleccionadas(): void {
    const listas = this.listasParaArchivar;

    if (listas.length === 0) {
      Swal.fire({
        icon: 'info',
        title: 'Nada que archivar',
        text: 'Seleccione al menos una identificación con productor asignado.',
      });
      return;
    }

    const usuario = this.utilidadService.obtenerSesionUsuarioStorage();
    const idUsuario = usuario?.iCveUsuario || 1;

    Swal.fire({
      title: '¿Archivar identificaciones?',
      html:
        `Se adjuntarán <strong>${listas.length}</strong> identificación(es) al expediente ` +
        'de los productores indicados en la tabla.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, archivar',
      cancelButtonText: 'Cancelar',
    }).then((r) => {
      if (r.isConfirmed) this.archivar(listas, idUsuario);
    });
  }

  private archivar(listas: FilaReparto[], idUsuario: number): void {
    this.archivando = true;
    let pendientes = listas.length;
    const errores: string[] = [];

    const alTerminarUna = () => {
      pendientes--;
      this.recalcularAvance();
      if (pendientes > 0) return;

      this.archivando = false;
      this.identificacionesArchivadas.emit(this.avance);

      if (errores.length === 0) {
        Swal.fire({
          icon: 'success',
          title: 'Identificaciones archivadas',
          html: `Se adjuntaron <strong>${listas.length}</strong> identificación(es).`,
        });
      } else {
        Swal.fire({
          icon: 'warning',
          title: 'Archivado con incidencias',
          html:
            `<p>Se adjuntaron <strong>${listas.length - errores.length}</strong> de ` +
            `<strong>${listas.length}</strong>.</p><ul style="text-align:left">` +
            errores.map((e) => `<li>${e}</li>`).join('') +
            '</ul>',
        });
      }
    };

    for (const fila of listas) {
      const productor = this.padron.find((p) => p.iCveProductor === fila.iCveProductorElegido);
      if (!productor) {
        errores.push(`"${fila.archivo.name}": el productor ya no está en el padrón.`);
        alTerminarUna();
        continue;
      }

      fila.subiendo = true;
      fila.errorSubida = null;

      this.servicio
        .subirIdentificacion(
          fila.archivo,
          productor.iCveProductor,
          productor.cCURP,
          idUsuario,
          this.idTipoIdentificacion
        )
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (respuesta) => {
            fila.subiendo = false;
            if (respuesta?.status) {
              fila.subido = true;
              fila.seleccionado = false;
            } else {
              fila.errorSubida = respuesta?.msg ?? 'No se pudo archivar.';
              errores.push(`"${fila.archivo.name}": ${fila.errorSubida}`);
            }
            alTerminarUna();
          },
          error: (e) => {
            fila.subiendo = false;
            fila.errorSubida = e?.message ?? 'No se pudo archivar.';
            errores.push(`"${fila.archivo.name}": ${fila.errorSubida}`);
            alTerminarUna();
          },
        });
    }
  }

  // ==================== AYUDAS DE PLANTILLA ====================

  trackPorId(_indice: number, fila: FilaReparto): string {
    return fila.id;
  }

  trackPorProductor(_indice: number, productor: ProductorPadron): number {
    return productor.iCveProductor;
  }

  nombreDe(productor: ProductorPadron): string {
    return `${productor.cPrimerApellido} ${productor.cSegundoApellido ?? ''} ${productor.cNombre}`
      .replace(/\s+/g, ' ')
      .trim();
  }

  etiquetaVia(fila: FilaReparto): string {
    if (fila.corregidoAMano) return 'Asignado a mano';

    // Sin productor no se reconocio a nadie, y da igual por que via quedo mas cerca el
    // menos malo: poner "CURP impresa" en una fila descartada da a entender que algo se
    // leyo bien.
    if (fila.iCveProductorElegido <= 0) return '—';
    switch (fila.emparejamiento?.candidatos[0]?.via) {
      case 'anverso':
        return 'CURP impresa';
      case 'clave':
        return 'Clave de la MRZ';
      case 'nombre':
        return 'Nombre completo';
      default:
        return '—';
    }
  }

  /** Cuánto encaja, de 0 a 100. Es lo inverso de la distancia, para que se lea bien. */
  ajuste(fila: FilaReparto): number {
    const p = fila.emparejamiento?.candidatos[0]?.puntuacion;
    return p === undefined ? 0 : Math.round((1 - p) * 100);
  }

  claseFila(fila: FilaReparto): string {
    if (fila.subido) return 'fila-archivada';
    if (fila.error || fila.errorSubida) return 'fila-error';
    if (fila.corregidoAMano) return 'fila-manual';
    switch (fila.emparejamiento?.veredicto) {
      case 'asignado':
        return 'fila-asignada';
      case 'dudoso':
        return 'fila-dudosa';
      default:
        return 'fila-descartada';
    }
  }
}
