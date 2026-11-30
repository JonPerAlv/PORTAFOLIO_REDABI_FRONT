import { Component, OnDestroy, OnInit } from '@angular/core';
import { JcfService } from 'src/app/Services/jcf.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { forkJoin, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import Swal from 'sweetalert2';

interface TutorItem {
  iCveTutor: number;
  sede: string;
  estado: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  nombres: string;
  nombreCompleto: string;
  curp: string;
  /** Estatus del técnico en REDMAIZ (REDABI_CatEstatusOperacion), no el de la STPS. */
  status: string;
  /** Estatus que reporta el archivo de la plataforma de la JCF en la última carga. */
  estatusJCF: string;
  folioPlan: string;
  observaciones: string;

  // Se conservan: los KPIs de la cabecera y el detalle expandible los usan.
  municipio: string;
  aprendices: number;
  capacidad: number;
  validados: number;
  perfilPct: number;
  bajas: number;
  /** Jóvenes del tutor que ya causaron baja, desde que hay registro. */
  bajasHistoricas: number;
  /** Comunidades milperas activas del técnico en REDMAIZ; 0 si el tutor no es técnico. */
  comunidadesRedmaiz: number;
  /** De esas comunidades, las que no tienen ningún productor activo. */
  comunidades0Productores: number;
  /** De esas comunidades, las que tienen de 1 a 9 productores activos. */
  comunidades1a9Productores: number;
  tecnicoAsignado: string;
  /** Técnico de REDABI al que no le llegó ningún joven en este corte. */
  sinJovenes: boolean;

  /** Registro tal como lo mando el back, para reenviarlo intacto al guardar. */
  raw: any;
}

/**
 * La sede es la coordinación regional a la que pertenece la entidad del tutor.
 * No se usa cSedeLaboral del padrón: ese campo viene de la base de técnicos, trae
 * 53 valores distintos mezclando coordinaciones con municipios sueltos, y llega
 * vacío en 784 de 1,274 tutores.
 */
const SEDE_POR_ENTIDAD: Record<string, string> = {
  'CHIAPAS':          'COORDINACIÓN CHIAPAS',
  'OAXACA':           'COORDINACIÓN OAXACA',
  'GUERRERO':         'COORDINACIÓN GUERRERO',
  'QUINTANA ROO':     'COORDINACIÓN QUINTANA ROO-YUCATÁN',
  'YUCATAN':          'COORDINACIÓN QUINTANA ROO-YUCATÁN',
  'CAMPECHE':         'COORDINACIÓN CAMPECHE-TABASCO',
  'TABASCO':          'COORDINACIÓN CAMPECHE-TABASCO',
  'ESTADO DE MEXICO': 'ESTADO DE MÉXICO',
  'MEXICO':           'ESTADO DE MÉXICO'
};

/** Las llaves van sin acento y en mayúsculas: el padrón manda "Yucatán" y "Yucatan". */
function sedeDeEntidad(entidad: any): string {
  const clave = String(entidad ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .trim().toUpperCase();
  // "Nacional" es el relleno que manda el back cuando el tutor no tiene entidad;
  // son los 775 sin técnico ni aprendices, no una sede real.
  return SEDE_POR_ENTIDAD[clave] || '—';
}

@Component({
  selector: 'app-jcf-padron-tutores',
  templateUrl: './jcf-padron-tutores.component.html',
  styleUrls: ['./jcf-padron-tutores.component.css'],
  standalone: false
})
export class JCF_PadronTutoresComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  cargando: boolean = false;

  // KPIs de la cabecera del padrón
  totalTutoresActivos: number = 0;
  totalJovenes: number = 0;
  lugaresLibres: number = 0;
  tutoresList: TutorItem[] = [];
  planesList: any[] = [];
  aprendicesList: any[] = [];

  // Filtros
  filtroBusqueda: string = '';
  filtroEntidad: string = '';
  filtroTecnico: string = '';
  /** '' todos · 'sin' solo marcados sin jóvenes · 'con' solo los que sí tienen. */
  filtroJovenes: string = '';

  entidadesList: string[] = [];
  tecnicosList: string[] = [];

  // Paginación y Ordenamiento
  paginaActual: number = 1;
  itemsPorPagina: number = 10;
  columnaOrden: string = 'nombreCompleto';
  ordenAscendente: boolean = true;

  // Detalle expandido
  tutorExpandidoId: number | null = null;

  /** Cuantos se filtraron por no ser tecnicos ni tener jovenes; se avisa en pantalla. */
  tutoresOcultos: number = 0;




  constructor(
    private _jcfService: JcfService,
    private _util: UtilidadService
  ) {}

  ngOnInit(): void {
    this.cargarDatosPadron();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  cargarDatosPadron(): void {
    this.cargando = true;
    
    forkJoin({
      tutores: this._jcfService.obtenerPadronTutores(),
      planes: this._jcfService.obtenerPadronPlanes(),
      aprendices: this._jcfService.obtenerPadronTecnico()
    }).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.cargando = false;
        
        if (res.planes && res.planes.status && res.planes.value) {
          this.planesList = res.planes.value;
        }
        if (res.aprendices && res.aprendices.status && res.aprendices.value) {
          this.aprendicesList = res.aprendices.value;
        }

        this._util.hayErrorApi(res.tutores, 'Padrón de tutores');

        if (res.tutores && res.tutores.status && res.tutores.value) {
          // El back manda " " (un espacio) donde no tiene dato; como es truthy se
          // colaba por los || y la celda quedaba vacia sin explicar nada.
          const texto = (...vs: any[]) => vs.map(v => String(v ?? '').trim()).find(Boolean);

          // El folio del plan vive en PadronPlanes, no en PadronTutores. Hoy la
          // relacion es 1 plan por tutor (440 de 440 en el corte del 17/06/2026),
          // asi que se resuelve por clave sin riesgo de duplicar la fila.
          const folioPorTutor = new Map<number, string>();
          for (const p of this.planesList) {
            const folio = String(p.cFolioPlan ?? '').trim();
            if (p.iCveTutor != null && folio && !folioPorTutor.has(p.iCveTutor)) {
              folioPorTutor.set(p.iCveTutor, folio);
            }
          }

          // Grupo A: ni son tecnicos de REDABI ni tienen jovenes. Vienen en el
          // archivo de la JCF, pero no participan en el programa: 775 renglones sin
          // sede ni tecnico que tapaban a los 499 que si importan. Se ocultan.
          // Se conserva al tutor con jovenes que no es tecnico (grupo D): ese es un
          // hueco real que hay que ver, no ruido.
          const todos = res.tutores.value as any[];
          const relevantes = todos.filter(t => t.iCveTecnico != null || (t.iAprendicesActuales || 0) > 0);
          this.tutoresOcultos = todos.length - relevantes.length;

          this.tutoresList = relevantes.map(t => ({
            iCveTutor: t.iCveTutor,
            sede: sedeDeEntidad(t.cEntidad),
            estado: texto(t.cEntidad, t.cDescEntidadFederativa) || '—',
            // Los apellidos no se derivan partiendo cNombreCompleto: en México hay
            // apellidos compuestos ("DE LEÓN", "DE LA CRUZ") y partir por espacios
            // deja mal el padrón. Tienen que venir separados del back.
            apellidoPaterno: texto(t.cPrimerApellido) || '—',
            apellidoMaterno: texto(t.cSegundoApellido) || '—',
            nombres: texto(t.cNombre) || '—',
            nombreCompleto: texto(
              t.cNombreCompleto,
              [t.cNombre, t.cPrimerApellido, t.cSegundoApellido].filter(Boolean).join(' ')
            ) || '—',
            curp: texto(t.cCURP) || '—',
            // Estatus del técnico en REDMAIZ. No se asume 'ACTIVO' cuando falta: el
            // tutor puede no estar ligado a ningún técnico.
            status: texto(t.cEstatus) || '—',
            estatusJCF: texto(t.cEstatusJCF, t.cEstatusTutorJCF) || '—',
            folioPlan: texto(t.cFolioPlan, folioPorTutor.get(t.iCveTutor)) || '—',
            observaciones: texto(t.cObservaciones) || '',

            municipio: texto(t.cMunicipio) || '—',
            aprendices: t.iAprendicesActuales || 0,
            capacidad: t.iCapacidadMaxima || 0,
            validados: t.iGuardianesValidados || 0,
            perfilPct: Math.round(t.dPerfilPct || 0),
            bajas: t.iBajasEnCurso || 0,
            bajasHistoricas: t.iBajasHistoricas || 0,
            comunidadesRedmaiz: t.iComunidadesRedmaiz || 0,
            comunidades0Productores: t.iComunidades0Productores || 0,
            comunidades1a9Productores: t.iComunidades1a9Productores || 0,
            tecnicoAsignado: texto(t.cNombreTecnico) || 'Sin técnico asignado',
            sinJovenes: t.iCveTecnico != null && (t.iAprendicesActuales || 0) === 0,
            raw: t
          }));

          const entidadesSet = new Set<string>();
          const tecnicosSet = new Set<string>();

          this.tutoresList.forEach(t => {
            if (t.estado && t.estado !== '—') entidadesSet.add(t.estado);
            if (t.tecnicoAsignado && t.tecnicoAsignado !== '—') tecnicosSet.add(t.tecnicoAsignado);
          });

          this.entidadesList = Array.from(entidadesSet).sort();
          this.tecnicosList = Array.from(tecnicosSet).sort();
        } else {
          this.tutoresList = [];
        }
        this.calcularKPIs();
        this.actualizarListas();
      },
      error: () => {
        this.cargando = false;
        this.tutoresList = [];
        this.actualizarListas();
        this._util.mostrarAlerta('Error al obtener el padrón de tutores.', 'Error');
      }
    });
  }

  private calcularKPIs(): void {
    // La lista trae tambien a los inactivos en JCF; los jovenes se suman de todos.
    this.totalTutoresActivos = this.tutoresList.filter(t => t.estatusJCF.toUpperCase() === 'ACTIVO').length;
    this.totalJovenes = this.tutoresList.reduce((suma, t) => suma + t.aprendices, 0);
    const capacidad = this.tutoresList.reduce((suma, t) => suma + t.capacidad, 0);
    this.lugaresLibres = Math.max(0, capacidad - this.totalJovenes);
  }

  async exportarExcel(): Promise<void> {
    if (!this.tutoresFiltrados.length) { return; }
    // exceljs y no xlsx: la edición comunitaria de xlsx no escribe estilos y el
    // encabezado tiene que salir guinda.
    const { Workbook } = await import('exceljs');
    const datos = this.tutoresFiltrados.map((t) => ({
      'SEDE': t.sede,
      'ESTADO': t.estado,
      'APELLIDO PATERNO': t.apellidoPaterno,
      'APELLIDO MATERNO': t.apellidoMaterno,
      'NOMBRE (S)': t.nombres,
      'NOMBRE COMPLETO': t.nombreCompleto,
      'CURP': t.curp,
      'STATUS': t.status,
      'COMUNIDADES REDMAIZ': t.comunidadesRedmaiz,
      'COMUNIDADES CON 0 PRODUCTORES': t.comunidades0Productores,
      'COMUNIDADES CON 1 A 9 PRODUCTORES': t.comunidades1a9Productores,
      'APRENDICES': t.aprendices,
      'ESTATUS EN PLATAFORMA DE JCF': t.estatusJCF,
      'FOLIO DE PLAN DE ACTIVIDADES': t.folioPlan,
      'BAJAS HISTÓRICAS': t.bajasHistoricas,
      'OBSERVACIONES': t.observaciones
    }));
    const encabezados = Object.keys(datos[0]);
    const libro = new Workbook();
    const hoja = libro.addWorksheet('Padrón de tutores', { views: [{ state: 'frozen', ySplit: 1 }] });
    hoja.columns = encabezados.map(h => ({ header: h, key: h, width: Math.max(12, h.length + 2) }));
    hoja.addRows(datos);

    const encabezado = hoja.getRow(1);
    encabezado.height = 30;
    encabezado.eachCell(celda => {
      celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF611232' } };
      celda.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      celda.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    });
    hoja.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: encabezados.length } };

    const buffer = await libro.xlsx.writeBuffer();
    const url = URL.createObjectURL(new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `padron_tutores_${new Date().toLocaleDateString('sv-SE')}.xlsx`;
    enlace.click();
    URL.revokeObjectURL(url);
  }

  trackPorTutor(_indice: number, tutor: TutorItem): number {
    return tutor.iCveTutor;
  }

  /* ─── Observaciones ──────────────────────────────────────────────────── */

  /** Deja una observación o borra la que ya existía. */
  async editarObservaciones(tutor: TutorItem): Promise<void> {
    const resultado = await Swal.fire({
      title: 'Observaciones',
      input: 'textarea',
      inputLabel: tutor.nombreCompleto,
      inputValue: tutor.observaciones,
      inputPlaceholder: 'Escribe la observación…',
      inputAttributes: { maxlength: '500', rows: '4' },
      showCancelButton: true,
      // Solo se ofrece borrar cuando hay algo que borrar.
      showDenyButton: !!tutor.observaciones,
      confirmButtonText: 'Guardar',
      denyButtonText: 'Borrar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#611232',
      denyButtonColor: '#B3261E',
      cancelButtonColor: '#64748B'
    });

    if (resultado.isDismissed) { return; }

    const nuevoTexto = resultado.isDenied ? '' : String(resultado.value ?? '').trim();
    if (nuevoTexto === tutor.observaciones) { return; }

    this.guardarObservaciones(tutor, nuevoTexto);
  }

  private guardarObservaciones(tutor: TutorItem, texto: string): void {
    const anterior = tutor.observaciones;
    tutor.observaciones = texto;   // optimista: en campo la señal se cae seguido

    // Se reenvía el registro completo que mandó el back y solo se cambia la
    // observación: si ActualizarTutor sobrescribe la fila con lo que reciba, un
    // payload de dos campos borraría el resto del tutor.
    this._jcfService.actualizarTutor({ ...tutor.raw, iCveTutor: tutor.iCveTutor, cObservaciones: texto })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          if (this._util.hayErrorApi(res, 'No se guardó la observación')) {
            tutor.observaciones = anterior;
            return;
          }
          tutor.raw = { ...tutor.raw, cObservaciones: texto };
          this._util.mostrarAlerta(
            texto ? 'Observación guardada.' : 'Observación borrada.',
            'Listo'
          );
        },
        error: () => {
          tutor.observaciones = anterior;
          this._util.mostrarAlerta('No se pudo guardar la observación.', 'Error de comunicación');
        }
      });
  }

  /** Ícono de la columna ordenada, como en el wireframe. */
  iconoOrden(columna: string): string {
    if (this.columnaOrden !== columna) { return 'unfold_more'; }
    return this.ordenAscendente ? 'arrow_upward' : 'arrow_downward';
  }


  tutoresFiltrados: TutorItem[] = [];
  tutoresPaginados: TutorItem[] = [];
  totalPaginas: number = 1;

  actualizarListas(): void {
    const busqueda = this.filtroBusqueda.trim().toLowerCase();
    let list = this.tutoresList.filter(t => {
      const cumpleBusqueda = !busqueda ||
        t.nombreCompleto.toLowerCase().includes(busqueda) ||
        t.curp.toLowerCase().includes(busqueda) ||
        t.folioPlan.toLowerCase().includes(busqueda);

      const cumpleEntidad = !this.filtroEntidad || t.estado === this.filtroEntidad;
      const cumpleTecnico = !this.filtroTecnico || t.tecnicoAsignado === this.filtroTecnico;
      const cumpleJovenes = !this.filtroJovenes
        || (this.filtroJovenes === 'sin' && t.sinJovenes)
        || (this.filtroJovenes === 'con' && t.aprendices > 0);

      return cumpleBusqueda && cumpleEntidad && cumpleTecnico && cumpleJovenes;
    });

    if (this.columnaOrden) {
      list.sort((a, b) => {
        let valA: any = a[this.columnaOrden as keyof TutorItem] || '';
        let valB: any = b[this.columnaOrden as keyof TutorItem] || '';
        if (typeof valA === 'string') valA = valA.toLowerCase();
        if (typeof valB === 'string') valB = valB.toLowerCase();
        if (valA < valB) return this.ordenAscendente ? -1 : 1;
        if (valA > valB) return this.ordenAscendente ? 1 : -1;
        return 0;
      });
    }

    this.tutoresFiltrados = list;
    this.totalPaginas = Math.ceil(this.tutoresFiltrados.length / this.itemsPorPagina) || 1;
    this.actualizarPaginacion();
  }

  actualizarPaginacion(): void {
    const inicio = (this.paginaActual - 1) * this.itemsPorPagina;
    this.tutoresPaginados = this.tutoresFiltrados.slice(inicio, inicio + this.itemsPorPagina);
  }

  onFiltroChange(): void {
    this.paginaActual = 1;
    this.actualizarListas();
  }

  ordenar(columna: string): void {
    if (this.columnaOrden === columna) {
      this.ordenAscendente = !this.ordenAscendente;
    } else {
      this.columnaOrden = columna;
      this.ordenAscendente = true;
    }
    this.paginaActual = 1;
    this.actualizarListas();
  }

  siguientePagina(): void {
    if (this.paginaActual < this.totalPaginas) {
      this.paginaActual++;
      this.actualizarPaginacion();
    }
  }

  anteriorPagina(): void {
    if (this.paginaActual > 1) {
      this.paginaActual--;
      this.actualizarPaginacion();
    }
  }

  // Se resuelven al expandir, no en el template: el filtro correría en cada ciclo de detección.
  planesDelTutor: any[] = [];
  aprendicesDelTutor: any[] = [];

  toggleExpandirTutor(tutorId: number): void {
    this.tutorExpandidoId = this.tutorExpandidoId === tutorId ? null : tutorId;
    this.planesDelTutor = this.tutorExpandidoId
      ? this.planesList.filter(p => p.iCveTutor === tutorId) : [];
    this.aprendicesDelTutor = this.tutorExpandidoId
      ? this.aprendicesList.filter(a => a.iCveTutor === tutorId) : [];
  }

  limpiarFiltros(): void {
    this.filtroBusqueda = '';
    this.filtroEntidad = '';
    this.filtroTecnico = '';
    this.filtroJovenes = '';
    this.tutorExpandidoId = null;
    this.paginaActual = 1;
    this.actualizarListas();
  }


  getEstadoClassAprendiz(estatus: string): string {
    const map: Record<string, string> = {
      'VALIDADO': 'chip-aceptado',
      'MEMORIA_APLICADA': 'chip-memoria',
      'EXCEPCION': 'chip-excepcion',
      'CARGADO': 'chip-cargado',
      'ASIGNADO': 'chip-asignado',
      'BAJA': 'chip-baja'
    };
    return map[estatus] || 'chip-aceptado';
  }








}
