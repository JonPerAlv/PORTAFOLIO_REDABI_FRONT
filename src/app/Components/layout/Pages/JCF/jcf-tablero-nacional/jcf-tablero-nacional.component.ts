import { Component, OnDestroy, OnInit } from '@angular/core';
import { forkJoin, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { JcfService } from 'src/app/Services/jcf.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';

/** Fila del corte por entidad, agrupada desde el padrón de tutores. */
interface FilaEntidad {
  cEntidad: string;
  iJovenes: number;
  iCupo: number;
  dCupoUsadoPct: number;
  dPerfilPct: number;
  iBajasPendientes: number;
}

interface BarraConteo {
  cEtiqueta: string;
  iValor: number;
  dAlturaPct: number;
  bCritico: boolean;
}

/** Grupo de edad (de 5 años; 25-30 cierra en el límite) con sus dos barras, hombres y mujeres. */
interface GrupoEdad {
  cGrupoEdad: string;
  iHombres: number;
  iMujeres: number;
  dAltoHombresPct: number;
  dAltoMujeresPct: number;
  /** JCF llega a 30 años inclusive: el grupo "Más de 30" son jóvenes que no deberían estar. */
  bFueraRango: boolean;
}

/** Un renglón del desglose del perfil, con su propia base. */
interface IndicadorPerfil {
  cEtiqueta: string;
  iValor: number;
  iBase: number;
  cBase: string;
  dPct: number;
}

interface MotivoConteo {
  cMotivo: string;
  iValor: number;
  dAnchoPct: number;
}

@Component({
  selector: 'app-jcf-tablero-nacional',
  templateUrl: './jcf-tablero-nacional.component.html',
  styleUrls: ['./jcf-tablero-nacional.component.css'],
  standalone: false
})
export class JCF_TableroNacionalComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  cargando: boolean = false;
  fechaCorte: string = '';

  // KPIs del tablero
  totalAprendices: number = 0;
  totalTutores: number = 0;
  capacidadTotal: number = 0;
  vacantesTotal: number = 0;
  tecnicosConVacante: number = 0;
  perfilCompletoPct: number = 0;
  perfilIncompletos: number = 0;
  excepcionesPendientes: number = 0;

  // Bajas: el tablero ya entrega el corte por estado y los motivos
  bajasPorEstado: BarraConteo[] = [];
  bajasTramitadasPendientes: number = 0;
  antiguedadMaxDias: number = 0;
  motivosFrecuentes: MotivoConteo[] = [];

  // Sexo y edad: salen del CURP, el SP ya los entrega agrupados
  gruposEdad: GrupoEdad[] = [];
  totalHombres: number = 0;
  totalMujeres: number = 0;
  fueraRango: number = 0;

  // Desglose del perfil: solo jóvenes con Anexo B al 100 %
  perfilesCompletos: number = 0;
  indicadoresPerfil: IndicadorPerfil[] = [];

  // Corte por entidad, derivado del padrón de tutores
  filasEntidad: FilaEntidad[] = [];
  filaTotal: FilaEntidad | null = null;

  // Filtros en cascada: el tablero se recalcula del lado del servidor
  estados: any[] = [];
  municipios: any[] = [];
  estadoSeleccionado: number | null = null;
  municipioSeleccionado: number | null = null;
  cargandoMunicipios: boolean = false;

  /** Orden en que se pinta el flujo de bajas del wireframe. */
  private readonly estadosFlujo: { clave: string; etiqueta: string; critico: boolean }[] = [
    { clave: 'iSolicitadas',          etiqueta: 'Solicitada',  critico: false },
    { clave: 'iDevueltas',            etiqueta: 'Devuelta',    critico: false },
    { clave: 'iVerificadas',          etiqueta: 'Verificada',  critico: false },
    { clave: 'iTramitadasPendientes', etiqueta: 'Tramitada',   critico: true },
    { clave: 'iConfirmadas',          etiqueta: 'Confirmada',  critico: false },
    // La solicitud que el joven se llevó al salir del archivo antes de que el enlace la
    // verificara. Sin este renglón el flujo no cuadra: la baja aparece confirmada como
    // externa y la solicitud del técnico se ve desaparecida.
    { clave: 'iCanceladas',           etiqueta: 'Cancelada',   critico: false }
  ];

  constructor(
    private _jcfService: JcfService,
    private _unidadesService: UnidadesService,
    private _util: UtilidadService
  ) {}

  ngOnInit(): void {
    this.cargarCatalogoEstados();
    this.cargarTablero();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  cargarCatalogoEstados(): void {
    this._jcfService.obtenerCatalogoEstados()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => { this.estados = res.status && res.value ? res.value : []; },
        error: () => { this.estados = []; }
      });
  }

  cargarTablero(): void {
    this.cargando = true;
    forkJoin({
      tablero: this._jcfService.obtenerTableroNacional(
        this.estadoSeleccionado || undefined,
        this.municipioSeleccionado || undefined
      ),
      tutores: this._jcfService.obtenerPadronTutores()
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.cargando = false;
          this._util.hayErrorApi(res.tablero, 'Tablero nacional');
          this.mapearTablero(res.tablero?.status ? res.tablero.value : null);
          const listaTutores: any[] = res.tutores?.status && res.tutores.value ? res.tutores.value : [];
          this.calcularPorEntidad(listaTutores);
        },
        error: () => { this.cargando = false; }
      });
  }

  private mapearTablero(valor: any): void {
    if (!valor) { return; }
    this.totalAprendices = valor.iTotalAprendices || 0;
    this.totalTutores = valor.iTotalTutores || 0;
    this.excepcionesPendientes = valor.iExcepcionesPendientes || 0;
    this.fechaCorte = valor.dFechaCorte || '';

    const bajas = valor.bajas || {};
    const maximo = Math.max(1, ...this.estadosFlujo.map((e) => bajas[e.clave] || 0));
    this.bajasPorEstado = this.estadosFlujo.map((estado) => ({
      cEtiqueta: estado.etiqueta,
      iValor: bajas[estado.clave] || 0,
      dAlturaPct: Math.round((bajas[estado.clave] || 0) * 100 / maximo),
      bCritico: estado.critico
    }));
    this.bajasTramitadasPendientes = bajas.iTramitadasPendientes || 0;
    this.antiguedadMaxDias = bajas.iAntiguedadMaxDias || 0;

    const motivos: any[] = valor.motivosFrecuentes || [];
    const maxMotivo = Math.max(1, ...motivos.map((m) => m.iConteo || 0));
    this.motivosFrecuentes = motivos.slice(0, 6).map((m) => ({
      cMotivo: m.cMotivo,
      iValor: m.iConteo || 0,
      dAnchoPct: Math.round((m.iConteo || 0) * 100 / maxMotivo)
    }));

    // Llega vacío mientras el SP no traiga el bloque de edad: la tarjeta muestra "sin datos".
    const grupos: any[] = valor.gruposEdad || [];
    const maxGrupo = Math.max(1, ...grupos.map((g) => Math.max(g.iHombres || 0, g.iMujeres || 0)));
    this.gruposEdad = grupos.map((g) => ({
      cGrupoEdad: g.cGrupoEdad,
      iHombres: g.iHombres || 0,
      iMujeres: g.iMujeres || 0,
      dAltoHombresPct: Math.round((g.iHombres || 0) * 100 / maxGrupo),
      dAltoMujeresPct: Math.round((g.iMujeres || 0) * 100 / maxGrupo),
      bFueraRango: g.iOrden === 31
    }));
    this.totalHombres = this.gruposEdad.reduce((suma, g) => suma + g.iHombres, 0);
    this.totalMujeres = this.gruposEdad.reduce((suma, g) => suma + g.iMujeres, 0);
    this.fueraRango = this.gruposEdad
      .filter((g) => g.bFueraRango)
      .reduce((suma, g) => suma + g.iHombres + g.iMujeres, 0);

    // Llega en ceros mientras el SP no traiga el bloque del perfil.
    const p = valor.perfilAgregado || {};
    this.perfilesCompletos = p.iPerfilesCompletos || 0;
    this.indicadoresPerfil = this.perfilesCompletos ? [
      { cEtiqueta: 'Hablan lengua indígena', iValor: p.iLenguaIndigena || 0,
        iBase: this.perfilesCompletos, cBase: 'con perfil completo', dPct: p.dLenguaIndigenaPct || 0 },
      { cEtiqueta: 'Licenciatura o más, concluida', iValor: p.iEscolaridadSuperior || 0,
        iBase: this.perfilesCompletos, cBase: 'con perfil completo', dPct: p.dEscolaridadSuperiorPct || 0 },
      { cEtiqueta: 'Madres solteras', iValor: p.iMadresSolteras || 0,
        iBase: p.iMujeres || 0, cBase: 'mujeres', dPct: p.dMadresSolterasPct || 0 },
      { cEtiqueta: 'Sede distinta a su localidad', iValor: p.iSedeDistinta || 0,
        iBase: p.iConSede || 0, cBase: 'con comunidad asignada', dPct: p.dSedeDistintaPct || 0 }
    ] : [];
  }

  porcentaje(parte: number): number {
    const total = this.totalHombres + this.totalMujeres;
    return total ? Math.round(parte * 100 / total) : 0;
  }

  /**
   * El corte por entidad y los KPIs de cupo y perfil no vienen en el tablero,
   * así que se agrupan sobre el padrón de tutores.
   */
  /** Quita acentos y mayusculas: el catalogo y el padron escriben distinto la misma entidad. */
  private normalizar(texto: string): string {
    return (texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase();
  }

  private calcularPorEntidad(listaCompleta: any[]): void {
    // PadronTutores no acepta filtro de entidad, asi que el recorte se hace aqui.
    // Sin esto los KPIs salian de la entidad elegida y la tabla de abajo del pais entero.
    const entidadElegida = this.estadoSeleccionado
      ? this.estados.find((e) => e.iCveEstado === this.estadoSeleccionado)?.cNombreEstado
      : null;
    const tutores = entidadElegida
      ? listaCompleta.filter((t) => this.normalizar(t.cEntidad) === this.normalizar(entidadElegida))
      : listaCompleta;

    // El perfil se mide en jóvenes, no en tutores: promediar el % de cada tutor contaba
    // a los tutores sin jóvenes y daba 5% cuando el 10% de los jóvenes lo tenía completo.
    const acumulado: { [clave: string]: FilaEntidad & { iCompletos: number } } = {};

    tutores.forEach((tutor) => {
      const clave = tutor.cEntidad || 'Sin entidad';
      if (!acumulado[clave]) {
        acumulado[clave] = {
          cEntidad: clave,
          iJovenes: 0,
          iCupo: 0,
          dCupoUsadoPct: 0,
          dPerfilPct: 0,
          iBajasPendientes: 0,
          iCompletos: 0
        };
      }
      const fila = acumulado[clave];
      fila.iJovenes += tutor.iAprendicesActuales || 0;
      fila.iCupo += tutor.iCapacidadMaxima || 0;
      fila.iCompletos += tutor.iPerfilesCompletos || 0;
      fila.iBajasPendientes += tutor.iBajasEnCurso || 0;
    });

    // Un grupo sin jóvenes no aporta nada. El que más estorbaba era "Nacional": los
    // tutores sin plan ni técnico, que en 0 se leía como el total del país.
    const aFila = (f: FilaEntidad & { iCompletos: number }): FilaEntidad => ({
      cEntidad: f.cEntidad,
      iJovenes: f.iJovenes,
      iCupo: f.iCupo,
      dCupoUsadoPct: f.iCupo ? Math.round(f.iJovenes * 100 / f.iCupo) : 0,
      dPerfilPct: f.iJovenes ? Math.round(f.iCompletos * 100 / f.iJovenes) : 0,
      iBajasPendientes: f.iBajasPendientes
    });
    const grupos = Object.keys(acumulado).map((clave) => acumulado[clave]).filter((f) => f.iJovenes > 0);
    this.filasEntidad = grupos.map(aFila).sort((a, b) => b.iJovenes - a.iJovenes);
    this.filaTotal = this.filasEntidad.length > 1
      ? aFila(grupos.reduce((t, f) => ({
          ...t,
          iJovenes: t.iJovenes + f.iJovenes,
          iCupo: t.iCupo + f.iCupo,
          iCompletos: t.iCompletos + f.iCompletos,
          iBajasPendientes: t.iBajasPendientes + f.iBajasPendientes
        }), { cEntidad: 'Total', iJovenes: 0, iCupo: 0, dCupoUsadoPct: 0, dPerfilPct: 0, iBajasPendientes: 0, iCompletos: 0 }))
      : null;

    this.capacidadTotal = tutores.reduce((suma, t) => suma + (t.iCapacidadMaxima || 0), 0);
    this.vacantesTotal = Math.max(0, this.capacidadTotal - this.totalAprendices);
    this.tecnicosConVacante = tutores.filter(
      (t) => (t.iCapacidadMaxima || 0) > (t.iAprendicesActuales || 0)
    ).length;

    const jovenes = tutores.reduce((suma, t) => suma + (t.iAprendicesActuales || 0), 0);
    const completos = tutores.reduce((suma, t) => suma + (t.iPerfilesCompletos || 0), 0);
    this.perfilCompletoPct = jovenes ? Math.round(completos * 100 / jovenes) : 0;
    this.perfilIncompletos = Math.max(0, jovenes - completos);
  }

  onEstadoChange(): void {
    this.municipioSeleccionado = null;
    this.municipios = [];
    this.cargarTablero();
    if (!this.estadoSeleccionado) { return; }

    // Pendiente de confirmar con back que iCveEstado del catálogo JCF es el mismo
    // iCveEntidadFederativa del catálogo de REDABI.
    this.cargandoMunicipios = true;
    this._unidadesService.Leer_CatMunicipios(this.estadoSeleccionado)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.cargandoMunicipios = false;
          this.municipios = res.status && res.value ? res.value : [];
        },
        error: () => {
          this.cargandoMunicipios = false;
          this.municipios = [];
        }
      });
  }

  onMunicipioChange(): void {
    this.cargarTablero();
  }

  limpiarFiltros(): void {
    this.estadoSeleccionado = null;
    this.municipioSeleccionado = null;
    this.municipios = [];
    this.cargarTablero();
  }

  async exportarExcel(): Promise<void> {
    if (!this.filasEntidad.length) { return; }
    const XLSX = await import('xlsx');
    const datos = this.filasEntidad.map((fila) => ({
      'Entidad': fila.cEntidad,
      'Jóvenes': fila.iJovenes,
      'Cupo': fila.iCupo,
      'Cupo usado %': fila.dCupoUsadoPct,
      'Perfil %': fila.dPerfilPct,
      'Bajas en curso': fila.iBajasPendientes
    }));
    const hoja = XLSX.utils.json_to_sheet(datos);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Tablero nacional');
    XLSX.writeFile(libro, 'tablero_nacional.xlsx');
  }

  trackPorEntidad(_indice: number, fila: FilaEntidad): string {
    return fila.cEntidad;
  }

  trackPorEtiqueta(_indice: number, barra: BarraConteo): string {
    return barra.cEtiqueta;
  }

  trackPorGrupo(_indice: number, grupo: GrupoEdad): string {
    return grupo.cGrupoEdad;
  }

  trackPorIndicador(_indice: number, indicador: IndicadorPerfil): string {
    return indicador.cEtiqueta;
  }

  trackPorMotivo(_indice: number, motivo: MotivoConteo): string {
    return motivo.cMotivo;
  }
}
