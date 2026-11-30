import { Component, OnDestroy, OnInit } from '@angular/core';
import { forkJoin, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { JcfService } from 'src/app/Services/jcf.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';

interface TecnicoFila {
  iCveTecnico: number;
  nombre: string;
  municipio: string;
  jovenes: number;
  cupo: number;
  validados: number;
  perfilPct: number;
  bajasEnCurso: number;
}

@Component({
  selector: 'app-jcf-tablero-enlace',
  templateUrl: './jcf-tablero-enlace.component.html',
  styleUrls: ['./jcf-tablero-enlace.component.css'],
  standalone: false
})
export class JCF_TableroEnlaceComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  cargando: boolean = false;
  entidad: string = '';
  fechaCorte: string = '';

  kpisEntidad = {
    tecnicosTotales: 0,
    jovenes: 0,
    cupo: 0,
    cupoUsadoPct: 0,
    perfilesPorLlenar: 0,
    bajasPendientes: 0,
    antiguedadMaxDias: 0
  };

  tecnicosList: TecnicoFila[] = [];
  tecnicosFiltrados: TecnicoFila[] = [];
  filtroTecnicos: string = 'TODOS';

  conteosFiltro = {
    todos: 0,
    cupoLleno: 0,
    sinValidar: 0,
    perfilBajo: 0
  };

  motivosEntidad: { cMotivo: string; iValor: number }[] = [];

  /**
   * Un rol sin entidad —la encargada de ApB, por ejemplo— no tiene una coordinación
   * propia que mirar, así que elige cuál. El enlace sí la tiene y no ve el selector.
   */
  estados: any[] = [];
  entidadSeleccionada: number | null = null;
  puedeElegirEntidad: boolean = false;

  constructor(
    private _jcfService: JcfService,
    private _util: UtilidadService
  ) {}

  ngOnInit(): void {
    const usr = this._util.obtenerSesionUsuarioStorage();
    this.entidadSeleccionada = usr?.iCveEntidadFederativa || null;
    this.puedeElegirEntidad = !this.entidadSeleccionada;

    if (this.puedeElegirEntidad) {
      this.cargarCatalogoEstados();
      return;
    }
    this.cargarDatosTablero();
  }

  private cargarCatalogoEstados(): void {
    this._jcfService.obtenerCatalogoEstados()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => { this.estados = res.status && res.value ? res.value : []; },
        error: () => { this.estados = []; }
      });
  }

  /**
   * El catálogo de JCF devuelve iCveEstado, que es el iCveEntidadFederativa de
   * dbo.CatEntidadFederativa renombrado en el repositorio: sirve tal cual para
   * TableroEnlace y para el filtro de la cola de bajas.
   */
  private nombreEntidadElegida(): string {
    const e = this.estados.find((x) => x.iCveEstado === this.entidadSeleccionada);
    return e?.cNombreEstado || 'Mi entidad';
  }

  onEntidadChange(): void {
    this.tecnicosList = [];
    this.tecnicosFiltrados = [];
    this.motivosEntidad = [];
    if (!this.entidadSeleccionada) {
      this.entidad = '';
      return;
    }
    this.cargarDatosTablero();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  cargarDatosTablero(): void {
    const entidadId = this.entidadSeleccionada;
    // Sin entidad no se carga nada: antes caía en el estado 1 y pintaba la coordinación
    // de Aguascalientes, con sus KPIs en cero, a quien no tiene entidad asignada.
    if (!entidadId) { return; }

    this.cargando = true;

    forkJoin({
      tablero: this._jcfService.obtenerTableroEnlace(entidadId),
      // TableroEnlace solo trae los KPIs de cabecera; el detalle por técnico ya lo
      // calcula el padrón de tutores (un tutor es un técnico, unidos por CURP), así
      // que se toma de ahí y se queda con los de esta entidad.
      tutores: this._jcfService.obtenerPadronTutores(),
      // La cola sin filtro trae la del país entero, y los motivos se pintan bajo el
      // rótulo de esta entidad.
      bajas: this._jcfService.listarSolicitudesBaja(undefined, entidadId)
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.cargando = false;
          const d = res.tablero?.status ? res.tablero.value : null;
          const bajas: any[] = res.bajas?.status && res.bajas.value ? res.bajas.value : [];
          const tutores: any[] = res.tutores?.status && res.tutores.value ? res.tutores.value : [];

          if (d) {
            this.entidad = d.cEntidad || d.cDescEntidadFederativa || this.nombreEntidadElegida();
            this.fechaCorte = d.dFechaCorte || '';
            this.kpisEntidad.tecnicosTotales = d.iTecnicosActivos || 0;
            this.kpisEntidad.bajasPendientes = d.iBajasPendientesRevision || 0;
            this.mapearTecnicos(tutores.filter((t) => t.cEntidad === this.entidad));
          }

          this.calcularMotivos(bajas);
          this.aplicarFiltro('TODOS');
        },
        error: () => { this.cargando = false; }
      });
  }

  private mapearTecnicos(tutores: any[]): void {
    this.tecnicosList = tutores.map((t) => ({
      // Un tutor sin técnico ligado por CURP llega con iCveTecnico nulo: la llave de
      // la fila es el tutor para no repetir la clave en el trackBy.
      iCveTecnico: t.iCveTutor,
      nombre: t.cNombreTecnico || t.cNombreCompleto || '—',
      municipio: t.cMunicipio || '—',
      jovenes: t.iAprendicesActuales || 0,
      cupo: t.iCapacidadMaxima || 0,
      validados: t.iGuardianesValidados || 0,
      perfilPct: Math.round(t.dPerfilPct || 0),
      bajasEnCurso: t.iBajasEnCurso || 0
    }));

    this.kpisEntidad.jovenes = this.tecnicosList.reduce((s, t) => s + t.jovenes, 0);
    this.kpisEntidad.cupo = this.tecnicosList.reduce((s, t) => s + t.cupo, 0);
    this.kpisEntidad.cupoUsadoPct = this.kpisEntidad.cupo
      ? Math.round(this.kpisEntidad.jovenes * 100 / this.kpisEntidad.cupo) : 0;
    this.kpisEntidad.perfilesPorLlenar = this.tecnicosList.filter((t) => t.perfilPct < 50).length;
    if (!this.kpisEntidad.tecnicosTotales) {
      this.kpisEntidad.tecnicosTotales = this.tecnicosList.length;
    }

    this.conteosFiltro = {
      todos: this.tecnicosList.length,
      cupoLleno: this.tecnicosList.filter((t) => t.cupo > 0 && t.jovenes >= t.cupo).length,
      sinValidar: this.tecnicosList.filter((t) => t.validados < t.jovenes).length,
      perfilBajo: this.tecnicosList.filter((t) => t.perfilPct < 50).length
    };
  }

  /** El endpoint no agrupa los motivos, así que se cuentan sobre la cola de solicitudes. */
  private calcularMotivos(bajas: any[]): void {
    const porMotivo: { [motivo: string]: number } = {};
    bajas.forEach((b) => {
      const motivo = b.cMotivoBaja || 'Sin motivo registrado';
      porMotivo[motivo] = (porMotivo[motivo] || 0) + 1;
    });
    this.motivosEntidad = Object.keys(porMotivo)
      .map((cMotivo) => ({ cMotivo, iValor: porMotivo[cMotivo] }))
      .sort((a, b) => b.iValor - a.iValor)
      .slice(0, 5);
  }

  aplicarFiltro(filtro: string): void {
    this.filtroTecnicos = filtro;
    if (filtro === 'CUPO_LLENO') {
      this.tecnicosFiltrados = this.tecnicosList.filter((t) => t.cupo > 0 && t.jovenes >= t.cupo);
    } else if (filtro === 'SIN_VALIDAR') {
      this.tecnicosFiltrados = this.tecnicosList.filter((t) => t.validados < t.jovenes);
    } else if (filtro === 'PERFIL_BAJO') {
      this.tecnicosFiltrados = this.tecnicosList.filter((t) => t.perfilPct < 50);
    } else {
      this.tecnicosFiltrados = this.tecnicosList;
    }
  }

  trackPorTecnico(_indice: number, tecnico: TecnicoFila): number {
    return tecnico.iCveTecnico;
  }

  trackPorMotivo(_indice: number, motivo: { cMotivo: string }): string {
    return motivo.cMotivo;
  }
}
