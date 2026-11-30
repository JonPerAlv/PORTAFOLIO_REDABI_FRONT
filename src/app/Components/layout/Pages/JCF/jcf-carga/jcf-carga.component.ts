import { Component, OnInit } from '@angular/core';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { JcfService } from 'src/app/Services/jcf.service';
import Swal from 'sweetalert2';

// ── Interfaces ──────────────────────────────────────────────────────────────

interface EstadoCatalogo {
  iCveEstado: number;
  cNombreEstado: string;
}

interface ArchivoDetalle {
  nombre: string;
  tamanoKb: number;
  hash: string;
  filasCount: number;
  estado: 'pendiente' | 'procesando' | 'procesado' | 'error';
  tipo: string;
  rawFile: File;
}

/** Un plan corresponde a un estado específico */
interface PlanEstado {
  id: number;
  estado: EstadoCatalogo | null;
  archivo: ArchivoDetalle | null;
}

interface LayoutError {
  nombreArchivo: string;
  tipo: string;
  columnasEsperadas: string[];
  columnasEncontradas: string[];
  columnasFaltantes: string[];
}

// ── Layouts STPS ────────────────────────────────────────────────────────────

const LAYOUTS: Record<string, { etiqueta: string; columnas: string[] }> = {
  jovenes: {
    etiqueta: 'Aprendices (Jóvenes)',
    columnas: ['No.', 'Sucursal', 'Folio postulación', 'Estatus postulación',
               'Folio del aprendiz', 'Nombre', 'Telefono', 'CURP', 'Correo',
               'Fecha de inicio', 'Nombre del tutor', 'Nombre del plan']
  },
  tutores: {
    etiqueta: 'Tutores',
    columnas: ['No.', 'Folio', 'Estatus Tutor', 'Nombre', 'CURP',
               'Numeros de contacto', 'Correo electrónico']
  },
  planes: {
    etiqueta: 'Planes de Actividades',
    columnas: ['No.', 'Folio de plan', 'Nombre', 'Estatus', 'Área de desarrollo',
               'Días', 'Horario', 'Número de vacantes', 'Folio tutor', 'Tutor']
  }
};

// ── Componente ───────────────────────────────────────────────────────────────

@Component({
  selector: 'app-jcf-carga',
  templateUrl: './jcf-carga.component.html',
  styleUrls: ['./jcf-carga.component.css'],
  standalone: false
})
export class JCF_CargaComponent implements OnInit {

  /* Catálogo */
  catalogoEstados: EstadoCatalogo[] = [];
  cargandoCatalogo = false;

  /* Archivos nacionales (un único archivo) */
  archivoJovenes: ArchivoDetalle | null = null;
  archivoTutores: ArchivoDetalle | null = null;

  /* Planes por estado (uno por estado) */
  planesEstado: PlanEstado[] = [];
  private planSeq = 0;

  /* UI */
  cargando = false;
  reconciliando = false;
  // ISO porque es lo que lee y escribe un <input type="date">, y lo que el backend
  // guarda tal cual. Arranca en hoy, que es el caso corriente, pero se puede mover: el
  // archivo de la STPS suele llegar días después del corte al que corresponde.
  //
  // El "hoy" se calcula en hora local, no con toISOString() a secas: en México (UTC-6)
  // eso devolvía el día siguiente a partir de las 18:00, y el corte quedaba fechado un
  // día adelante del archivo que se estaba subiendo.
  fechaCorteDeclarada: string = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().substring(0, 10);

  /** Tope del selector: declarar un corte futuro no significa nada. */
  readonly hoyISO: string = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().substring(0, 10);

  /* Historial y Snapshots */
  cargasAnteriores: any[] = [];
  cargasAgrupadasPorCorte: { corte: string; archivos: any[] }[] = [];
  snapshotsOficiales: any[] = [];
  ultimoSnapshot: any = null;
  cargandoSnapshots = false;

  /* Modal layout error */
  layoutError: LayoutError | null = null;
  mostrarLayoutModal = false;

  constructor(
    private _util: UtilidadService,
    private _jcf: JcfService
  ) {}

  ngOnInit(): void {
    this.cargarCatalogoEstados();
    this.cargarCargasAnterioresDB();
    this.cargarSnapshotsOficiales();
    this.agregarPlan();  // empezar con un slot de plan
  }

  compareEstado(a: EstadoCatalogo, b: EstadoCatalogo): boolean {
    return a && b ? a.iCveEstado === b.iCveEstado : a === b;
  }

  /* ─── Catálogo ───────────────────────────────────────────────────────── */
  cargarCatalogoEstados(): void {
    this.cargandoCatalogo = true;
    this._jcf.obtenerCatalogoEstados().subscribe({
      next: (res) => {
        this.cargandoCatalogo = false;
        if (res.status && res.value) {
          // El recorte a las entidades del piloto ya viene del servicio.
          this.catalogoEstados = (res.value as any[]).map(e => ({
            iCveEstado: e.iCveEstado,
            cNombreEstado: e.cNombreEstado
          }));
        }
      },
      error: () => { this.cargandoCatalogo = false; }
    });
  }

  /* ─── Historial ──────────────────────────────────────────────────────── */
  cargarCargasAnterioresDB(): void {
    this._jcf.listarCargasAnteriores().subscribe({
      next: (res) => {
        if (res.status && res.value)
          this.cargasAnteriores = (res.value as any[]).map(item => ({
            archivo: item.cNombreArchivo,
            tipo: item.cTipoArchivo,
            corte: item.dFechaCorte,
            filas: (item.iTotalFilas || 0).toLocaleString(),
            fullHash: item.cHash || '',
            hash: item.cHash
              ? item.cHash.substring(0, 6) + '…' + item.cHash.substring(item.cHash.length - 4)
              : '—',
            estado: item.cEstatus,
            chipClass: item.cEstatus?.includes('RECHAZ') ? 'chip-rejected'
              : item.cEstatus === 'PROCESANDO' ? 'chip-processing' : 'chip-processed',
            icon: item.cEstatus?.includes('RECHAZ') ? 'block'
              : item.cEstatus === 'PROCESANDO' ? 'sync' : 'check_circle'
          }));
        else this.cargasAnteriores = [];
        this.agruparCargasPorCorte();
      },
      error: () => { this.cargasAnteriores = []; this.agruparCargasPorCorte(); }
    });
  }

  /** Se agrupa al recibir los datos: en un getter correría en cada ciclo de detección. */
  private agruparCargasPorCorte(): void {
    const grupos: { [key: string]: any[] } = {};
    for (const c of this.cargasAnteriores) {
      const key = c.corte || 'Sin Fecha de Corte';
      if (!grupos[key]) grupos[key] = [];
      grupos[key].push(c);
    }
    this.cargasAgrupadasPorCorte = Object.keys(grupos).map(key => ({
      corte: key,
      archivos: grupos[key]
    }));
  }

  trackPorCorte(_indice: number, grupo: { corte: string }): string {
    return grupo.corte;
  }

  trackPorSnapshot(_indice: number, snapshot: any): number {
    return snapshot.iCveSnapshot;
  }

  cargarSnapshotsOficiales(): void {
    this.cargandoSnapshots = true;
    this._jcf.obtenerSnapshotsOficiales().subscribe({
      next: (res) => {
        this.cargandoSnapshots = false;
        this.snapshotsOficiales = res.status && res.value ? res.value : [];
        this.ultimoSnapshot = this.snapshotsOficiales.find((s: any) => s.bEsOficialVigente) ||
                              this.snapshotsOficiales[0] || null;
      },
      error: () => {
        this.cargandoSnapshots = false;
        this.snapshotsOficiales = [];
      }
    });
  }


  /* ─── Gestión de planes por estado ──────────────────────────────────── */
  agregarPlan(): void {
    this.planesEstado.push({ id: ++this.planSeq, estado: null, archivo: null });
  }

  eliminarPlan(id: number): void {
    this.planesEstado = this.planesEstado.filter(p => p.id !== id);
  }

  estadoOcupadoEnPlan(planId: number, est: EstadoCatalogo): boolean {
    return this.planesEstado
      .filter(p => p.id !== planId && p.estado)
      .some(p => p.estado!.iCveEstado === est.iCveEstado);
  }

  /* ─── Selección de archivos ──────────────────────────────────────────── */
  onFileNacional(event: any, tipo: 'jovenes' | 'tutores'): void {
    const f: File = event.target.files?.[0];
    if (f) this.procesarArchivo(f, tipo, null);
    event.target.value = '';
  }

  onFilePlan(event: any, plan: PlanEstado): void {
    if (!plan.estado) {
      this._util.mostrarAlerta('Selecciona el Estado antes de cargar el archivo de Planes.', 'Estado Requerido');
      return;
    }
    const f: File = event.target.files?.[0];
    if (f) this.procesarArchivo(f, 'planes', plan);
    event.target.value = '';
  }

  onDragOver(event: DragEvent): void { event.preventDefault(); event.stopPropagation(); }

  onDropNacional(event: DragEvent, tipo: 'jovenes' | 'tutores'): void {
    event.preventDefault(); event.stopPropagation();
    const f = event.dataTransfer?.files?.[0];
    if (f) this.procesarArchivo(f, tipo, null);
  }

  onDropPlan(event: DragEvent, plan: PlanEstado): void {
    event.preventDefault(); event.stopPropagation();
    if (!plan.estado) {
      this._util.mostrarAlerta('Selecciona el Estado antes de cargar el archivo de Planes.', 'Estado Requerido');
      return;
    }
    const f = event.dataTransfer?.files?.[0];
    if (f) this.procesarArchivo(f, 'planes', plan);
  }

  /* ─── Pipeline ───────────────────────────────────────────────────────── */
  async procesarArchivo(file: File, tipo: string, plan: PlanEstado | null): Promise<void> {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['xlsx', 'xls', 'csv'].includes(ext || '')) {
      this._util.mostrarAlerta(`"${file.name}" debe ser .xlsx o .csv`, 'Formato Inválido');
      return;
    }

    const hash = await this.calcularSHA256(file);

    // 1. Verificación en borrador actual
    if (tipo === 'jovenes' && this.archivoJovenes && (this.archivoJovenes.nombre === file.name || this.archivoJovenes.hash === hash)) {
      this._util.mostrarAlerta(`El archivo "${file.name}" ya se encuentra cargado en este borrador de Aprendices.`, 'Archivo Ya Cargado');
      return;
    }
    if (tipo === 'tutores' && this.archivoTutores && (this.archivoTutores.nombre === file.name || this.archivoTutores.hash === hash)) {
      this._util.mostrarAlerta(`El archivo "${file.name}" ya se encuentra cargado en este borrador de Tutores.`, 'Archivo Ya Cargado');
      return;
    }
    if (plan && plan.archivo && (plan.archivo.nombre === file.name || plan.archivo.hash === hash)) {
      this._util.mostrarAlerta(`El archivo "${file.name}" ya se encuentra cargado para ${plan.estado?.cNombreEstado}.`, 'Archivo Ya Cargado');
      return;
    }

    const layoutResult = await this.validarLayoutExcel(file, tipo);
    if (!layoutResult.valido) {
      this.layoutError = layoutResult.error!;
      this.mostrarLayoutModal = true;
      return;
    }

    const detalle: ArchivoDetalle = {
      nombre: file.name, tamanoKb: Math.round(file.size / 1024),
      hash, filasCount: 0, estado: 'pendiente', tipo, rawFile: file
    };

    this.subirArchivo(file, tipo, detalle, plan);
  }

  private async calcularSHA256(file: File): Promise<string> {
    const buf = await file.arrayBuffer();
    const h = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(h)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  subirArchivo(file: File, tipo: string, detalle: ArchivoDetalle, plan: PlanEstado | null): void {
    this.cargando = true;
    detalle.estado = 'procesando';

    // Nacionales: iCveEstado = 0. Ojo, esto solo vale para la carga a staging;
    // ReconciliarCortePadron rechaza el 0 y exige una entidad concreta.
    const iCveEstado = plan?.estado?.iCveEstado ?? 0;

    // El hash ya no viaja: el servidor lo recalcula sobre el archivo que recibe, que
    // es lo único que prueba algo. Aquí sigue sirviendo para avisar de un repetido
    // dentro del mismo borrador, sin ir al servidor.
    const fd = new FormData();
    fd.append('file', file);
    fd.append('tipo', tipo);
    fd.append('fechaCorte', this.fechaCorteDeclarada);
    fd.append('iCveEstado', String(iCveEstado));

    this._jcf.procesarCarga(fd).subscribe({
      next: (res) => {
        this.cargando = false;
        if (res.status) {
          detalle.estado = 'procesado';
          // La carga a staging no vincula nada todavia: lo que interesa son las
          // filas leidas del Excel, no las vinculaciones. El back las devuelve en
          // iNuevasVinculaciones (ProcesarCargaAsync le asigna el total de filas); sin
          // ese ultimo respaldo la tarjeta decia "0 filas" tras una carga correcta.
          detalle.filasCount = res.value?.iTotalFilas ?? res.value?.iFilasLeidas ?? res.value?.iNuevasVinculaciones ?? 0;

          if (tipo === 'jovenes')      this.archivoJovenes = detalle;
          else if (tipo === 'tutores') this.archivoTutores = detalle;
          else if (tipo === 'planes' && plan) plan.archivo = detalle;

          this.cargarCargasAnterioresDB();
          const donde = iCveEstado > 0 ? `para ${plan?.estado?.cNombreEstado}` : '(archivo nacional)';
          this._util.mostrarAlerta(`"${file.name}" cargado en staging ${donde}.`, 'Carga Exitosa ✓');
        } else {
          detalle.estado = 'error';
          const msg = res.msg || '';
          if (msg.includes('HASH_DUPLICADO'))
            this._util.mostrarAlerta('Archivo duplicado en el servidor.', 'HASH Duplicado');
          else if (msg.includes('LAYOUT_INVALIDO'))
            this._util.mostrarAlerta('Layout inválido detectado en el servidor.', 'Layout Inválido');
          else
            this._util.mostrarAlerta('Error: ' + msg, 'Fallo');
        }
      },
      error: () => {
        this.cargando = false;
        detalle.estado = 'error';
        this._util.mostrarAlerta('Error de comunicación con el servidor.', 'Error');
      }
    });
  }

  removerNacional(tipo: 'jovenes' | 'tutores'): void {
    if (tipo === 'jovenes') this.archivoJovenes = null;
    else this.archivoTutores = null;
  }

  removerPlan(plan: PlanEstado): void { plan.archivo = null; }

  /* ─── Reconciliación ─────────────────────────────────────────────────── */
  get tieneCargaJovenesDB(): boolean {
    return this.cargasAnteriores.some(c => c.tipo === 'jovenes');
  }

  get tieneCargaTutoresDB(): boolean {
    return this.cargasAnteriores.some(c => c.tipo === 'tutores');
  }

  /** Jóvenes y tutores bastan: los planes por estado son opcionales. */
  get puedeReconciliar(): boolean {
    const tieneJovenes = !!this.archivoJovenes || this.tieneCargaJovenesDB;
    const tieneTutores = !!this.archivoTutores || this.tieneCargaTutoresDB;
    return tieneJovenes && tieneTutores && !this.cargando && !this.reconciliando;
  }

  get planesConArchivo(): PlanEstado[] {
    return this.planesEstado.filter(p => p.estado && p.archivo);
  }

  reconciliarTodo(confirmarCierre: boolean = false): void {
    const tieneJovenes = !!this.archivoJovenes || this.tieneCargaJovenesDB;
    const tieneTutores = !!this.archivoTutores || this.tieneCargaTutoresDB;
    if (!tieneJovenes || !tieneTutores) return;

    if (confirmarCierre) {
      this.cargando = true;
      this._jcf.listarExcepciones().subscribe({
        next: (res) => {
          this.cargando = false;
          let pendientes = 0;
          if (res.status && res.value) {
            pendientes = (res.value as any[]).filter(e => !e.cEstatus || e.cEstatus === 'EXCEPCION').length;
          }

          const htmlMsg = pendientes > 0 
            ? `<div style="text-align: left; font-size: 14px;">
                 <p style="color: #B45309; font-weight: 700; background: #FEF3C7; padding: 10px; border-radius: 8px; border: 1px solid #FDE68A; margin-bottom: 12px;">
                   ⚠️ Atención: Existen <strong>${pendientes} Excepciones Pendientes</strong> en la Bandeja de Excepciones.
                 </p>
                 <p style="color: #334155; margin-bottom: 8px;"><strong>¿Qué sucede al confirmar y cerrar el corte?</strong></p>
                 <ul style="color: #475569; padding-left: 20px; margin-bottom: 12px;">
                   <li>Se congelará la <strong>Versión Definitiva (Snapshot Master)</strong> con los registros validados.</li>
                   <li>Las vinculaciones sin resolver continuarán en la bandeja para su dictamen o memoria manual.</li>
                   <li>El Tablero Nacional se actualizará con los totales oficiales congelados.</li>
                 </ul>
                 <p style="font-weight: 600; color: #1E293B; margin: 0;">¿Deseas congelar la versión final del corte?</p>
               </div>`
            : `<div style="text-align: left; font-size: 14px;">
                 <p style="color: #15803D; font-weight: 700; background: #DCFCE7; padding: 10px; border-radius: 8px; border: 1px solid #BBF7D0; margin-bottom: 12px;">
                   ✓ No hay excepciones pendientes por resolver.
                 </p>
                 <p style="color: #334155; margin-bottom: 12px;">Se congelará la <strong>Versión Definitiva (Snapshot Master)</strong> y se establecerá como el padrón vigente oficial.</p>
                 <p style="font-weight: 600; color: #1E293B; margin: 0;">¿Deseas congelar la versión final del corte?</p>
               </div>`;

          Swal.fire({
            title: '¿Confirmar y Cerrar Corte Definitivo?',
            html: htmlMsg,
            icon: pendientes > 0 ? 'warning' : 'question',
            showCancelButton: true,
            confirmButtonColor: '#611232',
            cancelButtonColor: '#64748B',
            confirmButtonText: '<i class="bi bi-lock"></i> Sí, Congelar Versión Final',
            cancelButtonText: 'Cancelar',
            width: 560
          }).then((result) => {
            if (result.isConfirmed) {
              this.ejecutarReconciliacion(true);
            }
          });
        },
        error: () => {
          this.cargando = false;
          this.ejecutarReconciliacion(true);
        }
      });
    } else {
      this.ejecutarReconciliacion(false);
    }
  }

  private ejecutarReconciliacion(confirmarCierre: boolean): void {
    this.reconciliando = true;

    // Una corrida por entidad con archivo de planes y, al final, la nacional. Las de
    // entidad sólo agregan la información del plan (el procedimiento se salta el paso
    // de bajas en cuanto recibe una entidad); la nacional es la única que aplica bajas
    // y la única que cierra el corte, así que va última para que el snapshot retrate
    // el padrón ya con los planes.
    //
    // Antes se corría una por entidad y ninguna nacional: con planes cargados, las bajas
    // salían de la primera corrida por entidad, que es justo la que ya no las aplica.
    // Y después la nacional iba primero pero el cierre viajaba en todas: el procedimiento
    // congela un snapshot por llamada, así que confirmar con dos estados dejaba tres
    // cortes, el vigente con cero bajas.
    const estadosAReconciliar: (number | undefined)[] = [];
    for (const plan of this.planesConArchivo) {
      estadosAReconciliar.push(plan.estado!.iCveEstado);
    }
    estadosAReconciliar.push(undefined);

    const conPlanes = estadosAReconciliar.length - 1;

    const sesion = this._util.obtenerSesionUsuarioStorage();
    const idUsuario = sesion?.iCveUsuario || 0;
    const fallos: string[] = [];

    let idx = 0;
    const next = () => {
      if (idx >= estadosAReconciliar.length) {
        this.reconciliando = false;
        this.cargarCargasAnterioresDB();
        // Al cerrar el corte nace un snapshot y las cargas pasan a CERRADO; sin
        // recargar el panel seguía diciendo que no había ningún corte cerrado.
        if (confirmarCierre) this.cargarSnapshotsOficiales();

        // Sin esto la pantalla avisaba éxito aunque no se hubiera reconciliado nada.
        const alcance = conPlanes
          ? `a nivel nacional, más los planes de ${conPlanes} estado(s)`
          : 'a nivel nacional';

        if (fallos.length) {
          this._util.mostrarAlerta(
            `La reconciliación no se completó en ${fallos.length} de ${estadosAReconciliar.length} corrida(s): ${fallos.join(' · ')}`,
            'La reconciliación falló'
          );
          return;
        }

        this._util.mostrarAlerta(
          confirmarCierre
            ? `Corte cerrado y snapshot congelado con éxito ${alcance}.`
            : `Cruce y reconciliación de borrador completados ${alcance}.`,
          confirmarCierre ? 'Corte Cerrado Definitivo ✓' : 'Borrador Reconciliado ✓'
        );
        return;
      }

      const estado = estadosAReconciliar[idx++];
      const etiqueta = estado ? `estado ${estado}` : 'nacional';
      this._jcf.reconciliarCortePadron(idUsuario, estado, confirmarCierre && !estado, this.fechaCorteDeclarada).subscribe({
        next: (res) => {
          if (!res.status) { fallos.push(`${etiqueta}: ${res.msg || 'sin detalle'}`); }
          next();
        },
        error: (err) => {
          fallos.push(`${etiqueta}: error de servidor`);
          console.error(err);
          next();
        }
      });
    };
    next();
  }

  reiniciarFormulario(): void {
    Swal.fire({
      title: '¿Reiniciar y Descartar Borrador?',
      text: 'Se eliminarán los archivos y datos cargados en staging que no hayan sido congelados en un snapshot definitivo.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#D32F2F',
      cancelButtonColor: '#64748B',
      confirmButtonText: '<i class="bi bi-trash"></i> Sí, Descartar y Empezar de Nuevo',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        this.cargando = true;
        this._jcf.limpiarBorradorStaging().subscribe({
          next: () => {
            this.cargando = false;
            this.archivoJovenes = null;
            this.archivoTutores = null;
            this.planesEstado.forEach(p => p.archivo = null);
            this.cargarCargasAnterioresDB();
            this._util.mostrarAlerta('Borrador de staging eliminado de la BD y formulario reiniciado.', 'Reiniciado Correctamente ✓');
          },
          error: () => {
            this.cargando = false;
            this.archivoJovenes = null;
            this.archivoTutores = null;
            this.planesEstado.forEach(p => p.archivo = null);
            this._util.mostrarAlerta('Formulario de cargas reiniciado.', 'Reiniciado');
          }
        });
      }
    });
  }

  /* ─── Validación layout ──────────────────────────────────────────────── */
  private validarLayoutExcel(file: File, tipo: string): Promise<{ valido: boolean; error?: LayoutError }> {
    return new Promise(async (resolve) => {
      const layout = LAYOUTS[tipo];
      if (!layout) { resolve({ valido: true }); return; }
      // xlsx pesa de más para el bundle inicial: solo se baja al validar un archivo.
      const XLSX = await import('xlsx');
      const reader = new FileReader();
      reader.onload = (e: any) => {
        try {
          const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });
          if (!rows?.length) { resolve({ valido: false, error: this.mkErr(file.name, tipo, layout.columnas, [], layout.columnas) }); return; }
          const esTitulo = (r: any[]) => !r || r.filter(x => x != null && String(x).trim()).length <= 3;
          const hRow: any[] = esTitulo(rows[0]) && rows[1] ? rows[1] : rows[0];
          const enc = hRow.map((c: any) => String(c ?? '').trim()).filter(Boolean);
          const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
          const falt = layout.columnas.filter(exp => !enc.some(h => norm(h).includes(norm(exp))));
          falt.length > 0
            ? resolve({ valido: false, error: this.mkErr(file.name, tipo, layout.columnas, enc, falt) })
            : resolve({ valido: true });
        } catch {
          resolve({ valido: false, error: this.mkErr(file.name, tipo, layout.columnas, [], ['No se pudo leer el archivo']) });
        }
      };
      reader.readAsArrayBuffer(file);
    });
  }

  private mkErr(n: string, t: string, e: string[], f: string[], fa: string[]): LayoutError {
    return { nombreArchivo: n, tipo: t, columnasEsperadas: e, columnasEncontradas: f, columnasFaltantes: fa };
  }

  cerrarLayoutModal(): void { this.layoutError = null; this.mostrarLayoutModal = false; }
}
