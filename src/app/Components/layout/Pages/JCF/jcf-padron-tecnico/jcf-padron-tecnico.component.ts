import { Component, OnInit } from '@angular/core';
import { forkJoin } from 'rxjs';
import { JcfService } from 'src/app/Services/jcf.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';

interface AprendizItem {
  iCveAprendiz: number;
  nombre: string;
  folio: string;
  curp: string;
  avanceAnexoB: number;
  fechaIngreso: string;
  cEstatusOperativo: string;
  tecnicoAsignado?: string;
  cMotivoRechazo?: string;
  /** Comunidad Milpera asignada; null mientras el técnico no la elija. */
  comunidad: string | null;
}

@Component({
  selector: 'app-jcf-padron-tecnico',
  templateUrl: './jcf-padron-tecnico.component.html',
  styleUrls: ['./jcf-padron-tecnico.component.css'],
  standalone: false
})
export class JCF_PadronTecnicoComponent implements OnInit {

  tecnicoNombre: string = 'Técnico JCF';
  cupoActual: number = 0;
  /**
   * Un lugar por comunidad milpera activa del técnico: no puede tener más aprendices
   * que comunidades. Sale de ComunidadesDelTecnico, no de una constante.
   */
  cupoMaximo: number = 0;
  fechaCorte: string = '';

  /** Falso cuando la sesión no es de un técnico: la pantalla no tiene qué mostrarle. */
  esTecnico: boolean = true;
  /**
   * En true la pantalla solo muestra el aviso de sección en desarrollo. Se usó mientras
   * JCF no salía a producción; se libera el 2026-09-21.
   */
  enConstruccion: boolean = false;
  /** Claves de los jóvenes con una solicitud de baja abierta, para el chip del filtro. */
  aprendicesConBajaEnCurso: number[] = [];
  /** Las solicitudes de baja del técnico, en cualquier estado, para la tabla del pie. */
  solicitudesBaja: any[] = [];

  mostrarAnexoBModal: boolean = false;
  mostrarBajaModal: boolean = false;
  mostrarComunidadModal: boolean = false;
  aprendizSeleccionado: AprendizItem | null = null;
  comunidadesTecnico: any[] = [];
  comunidadSeleccionada: number | null = null;
  etiquetaComunidad = (c: any): string => `${c.cNombreComunidad} · ${c.cDescEntidadFederativa}`;
  cargando: boolean = false;

  aprendices: AprendizItem[] = [];

  // Paginación, Filtro y Ordenamiento
  paginaActual: number = 1;
  itemsPorPagina: number = 10;
  columnaOrden: string = 'nombre';
  ordenAscendente: boolean = true;
  filtroBusqueda: string = '';

  /**
   * Jóvenes que todavía no tienen comunidad milpera. Validar un joven es asignarle
   * la suya: hasta entonces no se sabe en qué comunidad va a trabajar.
   */
  aprendicesSinComunidad: AprendizItem[] = [];

  /** Chips de filtro y avisos del wireframe. */
  conteos = {
    total: 0,
    sinValidar: 0,
    perfilIncompleto: 0,
    bajasEnCurso: 0
  };

  /** Celdas del medidor de cupo: una por lugar, ocupadas primero. */
  celdasCupo: boolean[] = [];

  private recalcularDerivados(): void {
    this.aprendicesSinComunidad = this.aprendices.filter(a => !a.comunidad);

    this.conteos = {
      total: this.aprendices.length,
      sinValidar: this.aprendicesSinComunidad.length,
      perfilIncompleto: this.aprendices.filter(a => a.avanceAnexoB < 100).length,
      bajasEnCurso: this.aprendices.filter(
        a => this.aprendicesConBajaEnCurso.indexOf(a.iCveAprendiz) >= 0
      ).length
    };

    this.celdasCupo = Array.from(
      { length: this.cupoMaximo },
      (_, i) => i < this.cupoActual
    );
  }

  trackPorSolicitud(_indice: number, solicitud: any): number {
    return solicitud.iCveSolicitudBaja;
  }

  /**
   * El estatus tal como lo guarda la base. PENDIENTE es el inicial; SOLICITADA se
   * acepta por si queda alguna fila vieja, mapeada al mismo estado.
   */
  estadoSolicitud(solicitud: any): string {
    const crudo = (solicitud?.cEstatusDictamen || 'PENDIENTE').toUpperCase();
    return crudo === 'SOLICITADA' ? 'PENDIENTE' : crudo;
  }

  claseEstadoSolicitud(solicitud: any): string {
    const estado = this.estadoSolicitud(solicitud);
    if (estado === 'CONFIRMADA' || estado === 'VERIFICADA') { return 'jcf-chip--success'; }
    if (estado === 'TRAMITADA') { return 'jcf-chip--warning'; }
    if (estado === 'DEVUELTA') { return 'jcf-chip--guinda'; }
    if (estado === 'CANCELADA') { return 'jcf-chip--neutral'; }
    return 'jcf-chip--info';
  }

  trackPorAprendiz(_indice: number, aprendiz: AprendizItem): number {
    return aprendiz.iCveAprendiz;
  }

  // Modal Nuevo Aprendiz Manual
  tutoresList: any[] = [];
  planesList: any[] = [];


  constructor(
    private _jcfService: JcfService,
    private _utilidadService: UtilidadService
  ) {}

  ngOnInit(): void {
    if (this.enConstruccion) { return; }
    this.cargarPadron();
  }

  cargarPadron(): void {
    const sesion = this._utilidadService.obtenerSesionUsuarioStorage();
    const idTecnico = sesion?.iCveTecnico || undefined;

    // Sin técnico, PadronTecnico devuelve el padrón nacional y esta pantalla lo pintaba
    // como si fuera de una persona: con la encargada decía "2862 / 10 lugares" y
    // "-2852 lugares libres", y ofrecía "Es mío / No es mío" sobre 2,774 jóvenes ajenos.
    this.esTecnico = !!idTecnico;
    if (!this.esTecnico) {
      this.aprendices = [];
      this.cupoActual = 0;
      this.actualizarListas();
      return;
    }

    forkJoin({
      padron: this._jcfService.obtenerPadronTecnico(idTecnico),
      // El cupo es el número de comunidades milperas asignadas al técnico.
      comunidades: this._jcfService.obtenerComunidadesDelTecnico(idTecnico),
      // Las bajas en curso no se pueden deducir del padrón: una solicitud pendiente no
      // cambia el estatus del joven, sigue ACEPTADO hasta que la reconciliación la
      // confirme. Hay que preguntarlas aparte.
      solicitudes: this._jcfService.listarSolicitudesBaja(idTecnico)
    }).subscribe({
      next: (res) => {
        this.cupoMaximo = res.comunidades?.status && Array.isArray(res.comunidades.value)
          ? res.comunidades.value.length : 0;

        const padron = res.padron;
        if (padron?.status && padron.value) {
          this.aprendices = padron.value.map((a: any) => ({
            iCveAprendiz: a.iCveAprendiz,
            nombre: a.cNombreCompleto || '—',
            folio: a.cFolio || '—',
            curp: a.cCURP || '—',
            avanceAnexoB: a.dPorcentajeAnexoB || 0,
            fechaIngreso: '—',
            cEstatusOperativo: a.cEstatusVinculacion || 'CARGADO',
            tecnicoAsignado: a.cNombreTecnico || 'Sin Asignar',
            cMotivoRechazo: a.cMotivoRechazo,
            comunidad: a.cNombreComunidad || null
          }));
          this.cupoActual = this.aprendices.length;
        } else {
          this.aprendices = [];
        }

        const solicitudes: any[] = res.solicitudes?.status && res.solicitudes.value
          ? res.solicitudes.value : [];
        this.solicitudesBaja = solicitudes;
        // El estado inicial en la base es PENDIENTE, no SOLICITADA: con la lista
        // anterior, la baja recien pedida no marcaba al joven y el tecnico podia
        // pedirla otra vez. SOLICITADA se acepta por si queda alguna fila vieja.
        this.aprendicesConBajaEnCurso = solicitudes
          .filter((s) => ['PENDIENTE', 'SOLICITADA', 'VERIFICADA', 'TRAMITADA']
            .indexOf((s.cEstatusDictamen || 'PENDIENTE').toUpperCase()) >= 0)
          .map((s) => s.iCveAprendiz);

        this.actualizarListas();
      },
      error: () => {
        this.aprendices = [];
        this.aprendicesConBajaEnCurso = [];
        this.solicitudesBaja = [];
        this.cupoActual = this.aprendices.length;
        this.cupoMaximo = 0;
        this.actualizarListas();
      }
    });
  }

  // Listas cacheadas para evitar recálculo continuo en ChangeDetection
  aprendicesFiltrados: AprendizItem[] = [];
  aprendicesPaginados: AprendizItem[] = [];
  totalPaginas: number = 1;

  actualizarListas(): void {
    const filtro = this.filtroBusqueda.trim().toLowerCase();
    let list = this.aprendices.filter(a => {
      return !filtro || 
        a.nombre.toLowerCase().includes(filtro) ||
        a.curp.toLowerCase().includes(filtro) ||
        a.folio.toLowerCase().includes(filtro);
    });

    if (this.columnaOrden) {
      list.sort((a, b) => {
        let valA: any = a[this.columnaOrden as keyof AprendizItem] || '';
        let valB: any = b[this.columnaOrden as keyof AprendizItem] || '';
        if (typeof valA === 'string') valA = valA.toLowerCase();
        if (typeof valB === 'string') valB = valB.toLowerCase();
        if (valA < valB) return this.ordenAscendente ? -1 : 1;
        if (valA > valB) return this.ordenAscendente ? 1 : -1;
        return 0;
      });
    }

    this.aprendicesFiltrados = list;
    this.totalPaginas = Math.ceil(this.aprendicesFiltrados.length / this.itemsPorPagina) || 1;
    this.actualizarPaginacion();
  }

  actualizarPaginacion(): void {
    const inicio = (this.paginaActual - 1) * this.itemsPorPagina;
    this.aprendicesPaginados = this.aprendicesFiltrados.slice(inicio, inicio + this.itemsPorPagina);
    this.recalcularDerivados();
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

  getEstadoLabel(estatus: string): string {
    const map: Record<string, string> = {
      'CARGADO':          'Cargado',
      'MEMORIA_APLICADA': 'Memoria Aplicada',
      'EXCEPCION':        'Excepción',
      'ASIGNADO':         'Asignado',
      'ACEPTADO':         'Aceptado ✓',
      'RECHAZADO':        'Rechazado',
      'BAJA':             'Baja'
    };
    return map[estatus] || estatus;
  }

  getEstadoClass(estatus: string): string {
    const map: Record<string, string> = {
      'CARGADO':          'jcf-chip--neutral',
      'MEMORIA_APLICADA': 'jcf-chip--info',
      'EXCEPCION':        'jcf-chip--warning',
      'ASIGNADO':         'jcf-chip--info',
      'ACEPTADO':         'jcf-chip--success',
      'RECHAZADO':        'jcf-chip--guinda',
      'BAJA':             'jcf-chip--guinda'
    };
    return map[estatus] || 'jcf-chip--neutral';
  }

  getEstadoIcon(estatus: string): string {
    const map: Record<string, string> = {
      'CARGADO':          'upload_file',
      'MEMORIA_APLICADA': 'auto_fix_high',
      'EXCEPCION':        'warning',
      'ASIGNADO':         'assignment_ind',
      'ACEPTADO':         'check_circle',
      'RECHAZADO':        'cancel',
      'BAJA':             'person_remove'
    };
    return map[estatus] || 'help_outline';
  }

  abrirAnexoB(aprendiz: AprendizItem): void {
    this.aprendizSeleccionado = aprendiz;
    this.mostrarAnexoBModal = true;
  }

  onAnexoBGuardado(avance: number): void {
    if (this.aprendizSeleccionado) {
      this.aprendizSeleccionado.avanceAnexoB = avance;
      this.recalcularDerivados();
    }
  }

  abrirSolicitarBaja(aprendiz: AprendizItem): void {
    this.aprendizSeleccionado = aprendiz;
    this.mostrarBajaModal = true;
  }

  /**
   * La comunidad asignada no viene en el padrón, que sale de un procedimiento
   * almacenado. Se lee del expediente, que es el que la conoce, junto con las
   * comunidades del técnico para el selector.
   */
  abrirAsignarComunidad(aprendiz: AprendizItem): void {
    this.aprendizSeleccionado = aprendiz;
    this.comunidadSeleccionada = null;
    this.comunidadesTecnico = [];
    this.mostrarComunidadModal = true;

    const sesion = this._utilidadService.obtenerSesionUsuarioStorage();
    const idTecnico = sesion?.iCveTecnico || 0;

    forkJoin({
      comunidades: this._jcfService.obtenerComunidadesDelTecnico(idTecnico),
      expediente: this._jcfService.obtenerAnexoB(aprendiz.iCveAprendiz)
    }).subscribe({
      next: (res) => {
        this.comunidadesTecnico = res.comunidades?.value || [];
        this.comunidadSeleccionada = res.expediente?.value?.iCveComunidad ?? null;
      },
      error: () => {
        this.comunidadesTecnico = [];
      }
    });
  }

  confirmarAsignarComunidad(): void {
    if (!this.aprendizSeleccionado) { return; }
    this.cargando = true;
    this._jcfService.asignarComunidad(this.aprendizSeleccionado.iCveAprendiz, this.comunidadSeleccionada)
      .subscribe({
        next: (res) => {
          this.cargando = false;
          if (res.status) {
            // La fila muestra la comunidad al instante, sin volver a pedir el padrón:
            // el nombre ya está en el catálogo que llenó el selector.
            const elegida = this.comunidadesTecnico
              .find((c) => c.iCveComunidad === this.comunidadSeleccionada);
            this.aprendizSeleccionado.comunidad = elegida ? elegida.cNombreComunidad : null;
            // El aviso y el chip salen de aprendicesSinComunidad: sin recalcular, el
            // joven recién validado seguía contando como pendiente.
            this.recalcularDerivados();
            this._utilidadService.mostrarAlerta(
              this.comunidadSeleccionada
                ? 'Comunidad asignada al joven.'
                : 'Se quitó la comunidad del joven.',
              'Asignación actualizada'
            );
            this.cerrarModales();
          } else {
            this._utilidadService.mostrarAlerta('No se pudo asignar: ' + res.msg, 'Error');
          }
        },
        error: () => {
          this.cargando = false;
          this._utilidadService.mostrarAlerta('Error de servidor al asignar la comunidad.', 'Error');
        }
      });
  }

  get esAdminOEnlace(): boolean {
    const usr = this._utilidadService.obtenerSesionUsuarioStorage();
    if (!usr) return true;
    const rol = Number(usr.iCveRol);
    const descRol = String(usr.cDescRol || '').toUpperCase();
    return rol === 0 || rol === 1 || rol === 6 || descRol.includes('ADMIN') || descRol.includes('ENCARGADA') || descRol.includes('ENLACE') || descRol.includes('TECNICO');
  }





  cerrarModales(): void {
    this.mostrarAnexoBModal = false;
    this.mostrarBajaModal = false;
    this.mostrarComunidadModal = false;
    this.aprendizSeleccionado = null;
  }
}
