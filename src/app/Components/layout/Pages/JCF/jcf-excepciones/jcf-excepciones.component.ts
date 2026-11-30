import { Component, OnInit } from '@angular/core';
import { JcfService } from 'src/app/Services/jcf.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';

interface ExcepcionItem {
  iCveExcepcion: number;
  jovenNombre: string;
  curp: string;
  llaveTipo: string;
  sucursal: string;
  tutorOriginal: string;
  motivoRechazo?: string;
  cEstatusOperativo: string;
  candidatos: CandidatoItem[];
  tutorSeleccionado?: CandidatoItem;
}

interface CandidatoItem {
  curp: string;
  nombre: string;
  sucursal: string;
  score: number;
}

@Component({
  selector: 'app-jcf-excepciones',
  templateUrl: './jcf-excepciones.component.html',
  styleUrls: ['./jcf-excepciones.component.css'],
  standalone: false
})
export class JCF_ExcepcionesComponent implements OnInit {

  cargando: boolean = false;
  excepcionesList: ExcepcionItem[] = [];

  // Modal de corrección manual
  mostrarCorreccionModal: boolean = false;
  excepcionSeleccionada: ExcepcionItem | null = null;
  motivoCorreccionInput: string = '';
  tutoresListSelector: any[] = [];
  planesListSelector: any[] = [];
  tutorSeleccionadoId?: number;
  planSeleccionadoId?: number;

  // Campos de búsqueda manual (CURP o Folio)
  curpTutorInput: string = '';
  folioPlanInput: string = '';
  validandoTutor: boolean = false;
  validandoPlan: boolean = false;
  tutorEncontrado: any = null;
  planEncontrado: any = null;
  tutorError: string = '';
  planError: string = '';

  conteos = {
    total: 0,
    resueltas: 0,
    pendientes: 0
  };

  paginaActual: number = 1;
  itemsPorPagina: number = 10;
  filtroSeleccionado: string = 'TODOS';
  filtroBusqueda: string = '';

  /** Conteo por tipo de excepción, para los chips de la cabecera. */
  tiposConteo: { tipo: string; total: number }[] = [];

  constructor(
    private _jcfService: JcfService,
    private _utilidadService: UtilidadService
  ) {}

  ngOnInit(): void {
    this.cargarExcepciones();
    this.cargarCatalogosCorreccion();
  }

  cargarCatalogosCorreccion(): void {
    this._jcfService.obtenerPadronTutores().subscribe(res => {
      if (res.status && res.value) this.tutoresListSelector = res.value;
    });
    this._jcfService.obtenerPadronPlanes().subscribe(res => {
      if (res.status && res.value) this.planesListSelector = res.value;
    });
  }

  excepcionFiltradas: ExcepcionItem[] = [];
  excepcionPaginadas: ExcepcionItem[] = [];
  totalPaginas: number = 1;

  actualizarListas(): void {
    const busqueda = this.filtroBusqueda.trim().toLowerCase();
    this.excepcionFiltradas = this.excepcionesList.filter(e => {
      const cumpleTipo = this.filtroSeleccionado === 'TODOS' || e.llaveTipo === this.filtroSeleccionado;
      const cumpleBusqueda = !busqueda ||
        e.jovenNombre.toLowerCase().includes(busqueda) ||
        e.curp.toLowerCase().includes(busqueda) ||
        e.tutorOriginal.toLowerCase().includes(busqueda);
      return cumpleTipo && cumpleBusqueda;
    });

    this.totalPaginas = Math.ceil(this.excepcionFiltradas.length / this.itemsPorPagina) || 1;
    this.actualizarPaginacion();
  }

  actualizarPaginacion(): void {
    const inicio = (this.paginaActual - 1) * this.itemsPorPagina;
    const fin = inicio + this.itemsPorPagina;
    this.excepcionPaginadas = this.excepcionFiltradas.slice(inicio, fin);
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

  filtrar(tipo: string): void {
    this.filtroSeleccionado = tipo;
    this.paginaActual = 1;
    this.actualizarListas();
  }

  cargarExcepciones(): void {
    this._jcfService.listarExcepciones().subscribe({
      next: (res) => {
        if (res.status && res.value) {
          this.excepcionesList = res.value.map((e: any) => ({
            iCveExcepcion: e.iCveExcepcion,
            jovenNombre: e.cNombreAprendiz || '—',
            curp: e.cCurpAprendiz || '—',
            llaveTipo: e.cTipoExcepcion || '—',
            sucursal: e.cSucursal || '—',
            tutorOriginal: e.cNombreTutor || '—',
            motivoRechazo: e.cMotivoRechazo || '',
            cEstatusOperativo: e.cEstatus || 'EXCEPCION',
            candidatos: []
          }));
        } else {
          this.excepcionesList = [];
        }
        this.actualizarConteos();
        this.actualizarListas();
      },
      error: () => {
        this.excepcionesList = [];
        this.actualizarConteos();
        this.actualizarListas();
      }
    });
  }

  revocarMemoriaManual(excepcion: ExcepcionItem): void {
    if (this.cargando) return;
    this.cargando = true;
    this._jcfService.revocarCorreccionManual(excepcion.curp).subscribe({
      next: (res) => {
        this.cargando = false;
        if (res.status) {
          excepcion.cEstatusOperativo = 'EXCEPCION';
          this.actualizarConteos();
          this._utilidadService.mostrarAlerta(
            `Memoria manual revocada para ${excepcion.jovenNombre}. El aprendiz vuelve a estar en EXCEPCION.`,
            'Memoria Revocada'
          );
        } else {
          this._utilidadService.mostrarAlerta('Error al revocar memoria: ' + res.msg, 'Error');
        }
      },
      error: () => {
        this.cargando = false;
        this._utilidadService.mostrarAlerta('Error de comunicación con el servidor.', 'Error');
      }
    });
  }

  onBusquedaChange(): void {
    this.paginaActual = 1;
    this.actualizarListas();
  }

  trackPorExcepcion(_indice: number, excepcion: ExcepcionItem): number {
    return excepcion.iCveExcepcion;
  }

  actualizarConteos(): void {
    const porTipo: { [tipo: string]: number } = {};
    this.excepcionesList.forEach(e => {
      const tipo = e.llaveTipo || 'Sin clasificar';
      porTipo[tipo] = (porTipo[tipo] || 0) + 1;
    });
    this.tiposConteo = Object.keys(porTipo)
      .map(tipo => ({ tipo, total: porTipo[tipo] }))
      .sort((a, b) => b.total - a.total);

    this.conteos.total     = this.excepcionesList.length;
    this.conteos.pendientes = this.excepcionesList.filter(e => e.cEstatusOperativo === 'EXCEPCION').length;
    this.conteos.resueltas  = this.excepcionesList.filter(e => e.cEstatusOperativo !== 'EXCEPCION').length;
  }

  getScoreClass(score: number): string {
    if (score >= 0.85) return 'jcf-chip--success';
    if (score >= 0.70) return 'jcf-chip--warning';
    return 'jcf-chip--guinda';
  }

  /** Aprueba al candidato sugerido (resolverExcepcion = true) */
  asignarTutor(excepcion: ExcepcionItem, candidato: CandidatoItem): void {
    if (this.cargando) return;
    this.cargando = true;
    this._jcfService.resolverExcepcion(excepcion.iCveExcepcion, true).subscribe({
      next: (res) => {
        this.cargando = false;
        if (res.status) {
          excepcion.cEstatusOperativo = 'ASIGNADO';
          excepcion.tutorSeleccionado = candidato;
          this.actualizarConteos();
          this._utilidadService.mostrarAlerta(
            `Tutor "${candidato.nombre}" asignado correctamente. El aprendiz pasa a estado ASIGNADO.`,
            'Excepción Resuelta'
          );
        } else {
          this._utilidadService.mostrarAlerta('Error al resolver la excepción: ' + res.msg, 'Error');
        }
      },
      error: () => {
        this.cargando = false;
        this._utilidadService.mostrarAlerta('Error de comunicación con el servidor.', 'Error');
      }
    });
  }

  validarTutorPorCurp(): void {
    this.tutorEncontrado = null;
    this.tutorError = '';
    this.tutorSeleccionadoId = undefined;

    const val = this.curpTutorInput.trim().toUpperCase();
    if (!val) return;

    this.validandoTutor = true;
    const match = this.tutoresListSelector.find(
      t => (t.cCURP && t.cCURP.toUpperCase() === val) || (t.cFolioSTPS && t.cFolioSTPS.toString().trim() === val)
    );

    this.validandoTutor = false;
    if (match) {
      this.tutorEncontrado = match;
      this.tutorSeleccionadoId = match.iCveTutor;
    } else {
      this.tutorError = `No se encontró ningún tutor con la CURP o Folio: ${val}`;
    }
  }

  validarPlanPorFolio(): void {
    this.planEncontrado = null;
    this.planError = '';
    this.planSeleccionadoId = undefined;

    const val = this.folioPlanInput.trim().toUpperCase();
    if (!val) return;

    this.validandoPlan = true;
    const match = this.planesListSelector.find(
      p => p.cFolioPlan && p.cFolioPlan.toString().trim().toUpperCase() === val
    );

    this.validandoPlan = false;
    if (match) {
      this.planEncontrado = match;
      this.planSeleccionadoId = match.iCvePlan;
    } else {
      this.planError = `No se encontró ningún plan con el Folio: ${val}`;
    }
  }

  get debeMostrarCampoTutor(): boolean {
    if (!this.excepcionSeleccionada) return true;
    const tipo = (this.excepcionSeleccionada.llaveTipo || '').toUpperCase();
    if (tipo.includes('FALTA PLAN') || tipo === 'FALTA_PLAN') {
      return false;
    }
    return true;
  }

  get debeMostrarCampoPlan(): boolean {
    if (!this.excepcionSeleccionada) return true;
    const tipo = (this.excepcionSeleccionada.llaveTipo || '').toUpperCase();
    if (tipo.includes('FALTA TUTOR') || tipo === 'FALTA_TUTOR') {
      return false;
    }
    return true;
  }

  /** Abre modal de corrección manual para asignar tutor/plan diferente */
  abrirCorreccionManual(excepcion: ExcepcionItem): void {
    this.excepcionSeleccionada = excepcion;
    this.motivoCorreccionInput = '';
    this.curpTutorInput = '';
    this.folioPlanInput = '';
    this.tutorEncontrado = null;
    this.planEncontrado = null;
    this.tutorError = '';
    this.planError = '';
    this.tutorSeleccionadoId = undefined;
    this.planSeleccionadoId = undefined;
    this.mostrarCorreccionModal = true;
  }

  /** Registra corrección manual con vigencia 30 días */
  confirmarCorreccionManual(): void {
    if (!this.excepcionSeleccionada || !this.motivoCorreccionInput.trim()) {
      this._utilidadService.mostrarAlerta('Debe indicar el motivo de la corrección manual.', 'Campo requerido');
      return;
    }

    if (this.curpTutorInput.trim() && !this.tutorEncontrado) {
      this._utilidadService.mostrarAlerta('La CURP o Folio de Tutor ingresado no es válido.', 'Tutor no encontrado');
      return;
    }

    if (this.folioPlanInput.trim() && !this.planEncontrado) {
      this._utilidadService.mostrarAlerta('El Folio del Plan ingresado no es válido.', 'Plan no encontrado');
      return;
    }

    this.cargando = true;
    const ex = this.excepcionSeleccionada;
    this._jcfService.registrarCorreccionManual(
      ex.curp,
      this.tutorSeleccionadoId,
      this.planSeleccionadoId,
      undefined,
      this.motivoCorreccionInput
    ).subscribe({
      next: (res) => {
        this.cargando = false;
        this.mostrarCorreccionModal = false;
        if (res.status) {
          ex.cEstatusOperativo = 'MEMORIA_APLICADA';
          this.actualizarConteos();
          this._utilidadService.mostrarAlerta(
            `Corrección manual registrada. La memoria se aplicará por 30 días en futuros cortes.`,
            'Corrección Manual Exitosa'
          );
        } else {
          this._utilidadService.mostrarAlerta('Error al registrar corrección: ' + res.msg, 'Error');
        }
      },
      error: () => {
        this.cargando = false;
        this.mostrarCorreccionModal = false;
        this._utilidadService.mostrarAlerta('Error de comunicación con el servidor.', 'Error');
      }
    });
  }

  cerrarModal(): void {
    this.mostrarCorreccionModal = false;
    this.excepcionSeleccionada = null;
  }

  getChipClass(estatus: string): string {
    const map: Record<string, string> = {
      'EXCEPCION':        'jcf-chip--guinda',
      'ASIGNADO':         'jcf-chip--info',
      'MEMORIA_APLICADA': 'jcf-chip--info',
      'ACEPTADO':         'jcf-chip--success',
      'RECHAZADO':        'jcf-chip--guinda',
      'BAJA':             'jcf-chip--guinda',
      'CARGADO':          'jcf-chip--neutral'
    };
    return map[estatus] || 'jcf-chip--guinda';
  }

  getStatusIcon(estatus: string): string {
    const map: Record<string, string> = {
      'EXCEPCION':        'warning',
      'ASIGNADO':         'assignment_ind',
      'MEMORIA_APLICADA': 'auto_fix_high',
      'ACEPTADO':         'check_circle',
      'RECHAZADO':        'cancel',
      'BAJA':             'person_remove',
      'CARGADO':          'upload_file'
    };
    return map[estatus] || 'help_outline';
  }

  getStatusLabel(estatus: string): string {
    const map: Record<string, string> = {
      'EXCEPCION':        'Excepción Pendiente',
      'ASIGNADO':         'Asignado',
      'MEMORIA_APLICADA': 'Memoria Aplicada',
      'ACEPTADO':         'Aceptado ✓',
      'RECHAZADO':        'Rechazado',
      'BAJA':             'Baja',
      'CARGADO':          'Cargado'
    };
    return map[estatus] || estatus;
  }
}
