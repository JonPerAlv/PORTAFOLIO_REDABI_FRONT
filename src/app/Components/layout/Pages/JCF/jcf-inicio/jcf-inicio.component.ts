import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { JcfService } from 'src/app/Services/jcf.service';

@Component({
  selector: 'app-jcf-inicio',
  templateUrl: './jcf-inicio.component.html',
  styleUrls: ['./jcf-inicio.component.css'],
  standalone: false
})
export class JCF_InicioComponent implements OnInit {
  usuario: any;
  rolNombre: string = '';
  cUsuario: string = '';
  cDescEntidad: string = '';
  iCveEntidadFederativa: number = 1;
  iCveTecnico: number = 0;

  // Indicadores y estadísticas para el Dashboard de Inicio
  statsEncargada = {
    cargasProcesadas: 0,
    ultimaCorte: '—',
    totalAprendices: 0,
    excepcionesPendientes: 0,
    bajasTramitadas: 0
  };

  statsEnlace = {
    entidad: '—',
    tecnicosActivos: 0,
    bajasPendientesRevision: 0,
    padronValidadosPct: 0,
    anexoBCompletitudPct: 0
  };

  statsTecnico = {
    cupoUsado: 0,
    /** Un lugar por comunidad milpera activa del técnico; llega de ComunidadesDelTecnico. */
    cupoMaximo: 0,
    nuevosSinValidar: 0,
    avanceAnexoB: 0,
    bajasSolicitadas: 0
  };

  /** Pendientes del técnico: devoluciones, altas sin dictaminar y bajas confirmadas. */
  novedades = {
    iDevueltas: 0,
    iAltasNuevas: 0,
    iBajasConfirmadas: 0,
    devueltas: [] as any[]
  };

  constructor(
    private _UtilidadService: UtilidadService,
    private _jcfService: JcfService,
    private _router: Router
  ) {}

  abrirElMaiztro() {
    const permisos = this._UtilidadService.obtenerSesionListaPermisosRolStorage();
    const tieneEstatal = Array.isArray(permisos) && permisos.some(p => (p.cRuta === 'NotebookConsultasEstatal' || p.cNombrePagina === 'NotebookConsultasEstatal') && (p.bAcceso || p.bConsulta));
    if (tieneEstatal) {
      this._router.navigate(['/pages/NotebookConsultasEstatal']);
    } else {
      this._router.navigate(['/pages/NotebookConsultas']);
    }
  }

  ngOnInit(): void {
    this.usuario = this._UtilidadService.obtenerSesionUsuarioStorage();
    if (this.usuario) {
      this.cUsuario = this.usuario.cUsuario || '';
      this.rolNombre = this.usuario.cDescRol || '';
      this.cDescEntidad = this.usuario.cDescEntidadFederativa || '';
      this.iCveEntidadFederativa = this.usuario.iCveEntidadFederativa || 0;
      this.iCveTecnico = this.usuario.iCveTecnico || 0;
    }
    this.cargarEstadisticas();
  }

  cargarEstadisticas() {
    // 1. Encargada APB / Admin Global
    this._jcfService.obtenerTableroNacional().subscribe({
      next: (res) => {
        if (res.status && res.value) {
          this.statsEncargada.totalAprendices = res.value.iTotalAprendices || 0;
          this.statsEncargada.excepcionesPendientes = res.value.iExcepcionesPendientes || 0;
          this.statsEncargada.bajasTramitadas = res.value.iTotalBajasProcesadas || 0;
        }
      }
    });

    this._jcfService.listarCargasAnteriores().subscribe({
      next: (res) => {
        if (res.status && Array.isArray(res.value)) {
          this.statsEncargada.cargasProcesadas = res.value.length;
          if (res.value.length > 0) {
            this.statsEncargada.ultimaCorte = res.value[0].dFechaCorte || res.value[0].dFechaRegistro || '—';
          }
        }
      }
    });

    // 2. Enlace Estatal. Sólo si la cuenta tiene entidad: antes caía en el estado 1 y
    // el panel mostraba los indicadores de Aguascalientes a quien no tiene ninguna.
    // El tablero de enlace deja elegirla; aquí no hay dónde ponerlo, así que se omite.
    if (this.iCveEntidadFederativa) {
      this._jcfService.obtenerTableroEnlace(this.iCveEntidadFederativa).subscribe({
        next: (res) => {
          if (res.status && res.value) {
            this.statsEnlace.entidad = res.value.cEntidad || this.cDescEntidad || '—';
            this.statsEnlace.tecnicosActivos = res.value.iTecnicosActivos || 0;
            this.statsEnlace.bajasPendientesRevision = res.value.iBajasPendientesRevision || 0;
            this.statsEnlace.padronValidadosPct = res.value.dPadronValidadosPct || 0;
            this.statsEnlace.anexoBCompletitudPct = res.value.dAnexoBCompletitudPct || 0;
          }
        }
      });
    }

    // 3.a Novedades del técnico: lo que tiene que atender al entrar
    if (this.iCveTecnico) {
      this._jcfService.novedadesTecnico(this.iCveTecnico).subscribe({
        next: (res) => {
          if (res.status && res.value) {
            this.novedades = res.value;
            this.statsTecnico.bajasSolicitadas = res.value.iBajasConfirmadas || 0;
          }
        }
      });
    }

    // 3.b El cupo del técnico es cuántas comunidades milperas tiene asignadas: no
    // puede llevar más jóvenes que comunidades.
    if (this.iCveTecnico) {
      this._jcfService.obtenerComunidadesDelTecnico(this.iCveTecnico).subscribe({
        next: (res) => {
          this.statsTecnico.cupoMaximo = res.status && Array.isArray(res.value) ? res.value.length : 0;
        }
      });
    }

    // 3. Técnico / Tutor
    this._jcfService.obtenerPadronTecnico(this.iCveTecnico).subscribe({
      next: (res) => {
        if (res.status && Array.isArray(res.value)) {
          const list = res.value;
          this.statsTecnico.cupoUsado = list.length;
          this.statsTecnico.nuevosSinValidar = list.filter((a: any) => a.cEstatusVinculacion === 'REVISAR' || a.cEstatusVinculacion === 'EXCEPCION').length;
          const totalAvance = list.reduce((sum: number, a: any) => sum + (a.dPorcentajeAnexoB || 0), 0);
          this.statsTecnico.avanceAnexoB = list.length > 0 ? Math.round(totalAvance / list.length) : 0;
        }
      }
    });
  }

  esEncargada(): boolean {
    return this.rolNombre.includes('Encargada') || this.rolNombre.includes('Admin');
  }

  esEnlace(): boolean {
    return this.rolNombre.includes('Enlace');
  }

  esTecnico(): boolean {
    return this.rolNombre.includes('Tecnico') || this.rolNombre.includes('Tutor');
  }

  trackPorDevuelta(_indice: number, devuelta: any): number {
    return devuelta.iCveSolicitudBaja;
  }
}
