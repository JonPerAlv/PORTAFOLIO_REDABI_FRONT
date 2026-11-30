import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { SelectionModel } from '@angular/cdk/collections';
import { Observable, Subject, from } from 'rxjs';
import { concatMap, map, shareReplay, takeUntil } from 'rxjs/operators';
import Swal from 'sweetalert2';
import { environment } from 'src/environments/environment';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import { ProductorService } from 'src/app/Services/productor.service';
import { RevisionService, RenglonRevision } from 'src/app/Services/revision.service';
import { REDABIRevisionFilaDTO, REDABIRevisionListaDTO, REDABIRevisionRevisorDTO, RevisionEtapa } from 'src/app/Interfaces/REDABI-revision-lista-dto';
import {
  REDABIRevisionDetalleDTO, REDABIRevisionEncabezadoDTO, REDABIRevisionObservacionDTO, REDABIRevisionRenglonDTO
} from 'src/app/Interfaces/REDABI-revision-detalle-dto';
import {
  REDABIRevisionAperturaBloqueDTO, REDABIRevisionAperturaHistorialDTO, REDABIRevisionAperturaPiezaDTO,
  REDABIRevisionAperturaRenglonDTO, REDABIRevisionAperturasDTO
} from 'src/app/Interfaces/REDABI-revision-aperturas-dto';
import {
  REDABIRevisionAsignarResultadoDTO, REDABIRevisionBandejaDTO, REDABIRevisionBandejaFilaDTO,
  REDABIRevisionBandejaRevisorDTO, REDABIRevisionCorteDTO, REDABIRevisionSeguimientoDTO
} from 'src/app/Interfaces/REDABI-revision-bandeja-dto';
import { RedabiPdfViewerDialogComponent } from '../redabi-pdf-viewer-dialog/redabi-pdf-viewer-dialog.component';
import { RedabiProductorDialogComponent } from '../redabi-productor-dialog/redabi-productor-dialog.component';

type TipoPerfil = 'REVISOR' | 'TECNICO' | 'CONSULTA';
type ModoReparto = 'CARGA' | 'IGUALES';

const escHtml = (t: string | null | undefined): string =>
  (t || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string));

/**
 * Cuántas comunidades le tocan a cada revisor: una por una, al que lleve menos (base + lo ya
 * repartido); en empate, el primero. Con bases en cero sale partes iguales (la diferencia
 * máxima es 1); con los pendientes como base, nivela la carga final.
 */
export function cuotasReparto(n: number, bases: number[]): number[] {
  const cuotas = bases.map(() => 0);
  if (bases.length === 0) { return cuotas; }
  for (let k = 0; k < n; k++) {
    let min = 0;
    for (let j = 1; j < bases.length; j++) {
      if (bases[j] + cuotas[j] < bases[min] + cuotas[min]) { min = j; }
    }
    cuotas[min]++;
  }
  return cuotas;
}

interface Pestana { cPestana: string; cNombre: string; iTotal: number; }
interface GrupoRenglones { cTitulo: string; cIcono: string; renglones: REDABIRevisionRenglonDTO[]; }
interface Nivel { cEtapa: RevisionEtapa; cNombre: string; cEstado: 'ok' | 'actual' | 'obs' | 'no'; cTexto: string; cIcono: string; }
interface EventoHistorial { dFecha: string; cQuien: string; cQue: string; cDetalle: string; cIcono: string; cColor: string; }
/** Lo mínimo para subir un PDF o abrir el diálogo del productor: un renglón del expediente o una pieza abierta. */
interface PiezaEditable { cObjeto: string; iCveObjeto: number; iCveTipoDocumento?: number | null; cCURP?: string | null; }

const NOMBRE_PUESTO: { [puesto: string]: string } = { PRESIDENTE: 'Presidente', TESORERO: 'Tesorero' };
const NOMBRE_BLOQUE: { [bloque: string]: string } = { COMUNIDAD: 'Comunidad', TITULARES: 'Titulares' };
const CIERRE_APERTURA: { [motivo: string]: string } = {
  VENCIDA: 'Venció', CERRADA: 'La cerró', TERMINADA: 'El técnico terminó'
};

const ETAPAS: RevisionEtapa[] = ['CZ', 'ESTATAL', 'SUB', 'NACIONAL'];
const NOMBRE_ETAPA: { [k: string]: string } = {
  CZ: 'Coordinador de Zona', ESTATAL: 'N23 Estatal', SUB: 'Subgerencia Territorial',
  NACIONAL: 'N23 Nacional', VALIDADO: 'Avanza', PAGADA: 'Pagada'
};
/** Etapas donde el jefe reparte las comunidades y solo el asignado dictamina (script 35). */
const ETAPAS_ASIGNABLES: RevisionEtapa[] = ['SUB', 'NACIONAL'];
type VistaJefe = 'REVISAR' | 'ASIGNAR' | 'SEGUIMIENTO';
type FiltroBandeja = 'SIN_ASIGNAR' | 'HOY' | 'ASIGNADAS' | 'INACTIVO' | 'TODAS';

const ETAPA_POR_ROL: { [rol: number]: RevisionEtapa } = { 20: 'CZ', 13: 'ESTATAL', 14: 'SUB', 21: 'NACIONAL' };
const PESTANAS: { [perfil: string]: [string, string][] } = {
  REVISOR: [['POR_REVISAR', 'Por revisar'], ['FIRMADO', 'Firmado por confirmar'], ['CORRECCION', 'Correcciones'],
            ['ESPERANDO', 'Esperando al técnico'], ['PASARON', 'Ya pasaron de tu etapa']],
  TECNICO: [['CON_OBSERVACION', 'Con observación'], ['EN_REVISION', 'En revisión'], ['VALIDADAS', 'Avanza'],
            ['PAGADAS', 'Pagadas'], ['SIN_ENTRAR', 'Aún no entran']],
  CONSULTA: [['TODAS', 'Todas'], ['SIN', 'Aún no entran'], ['CZ', 'Coord. de Zona'], ['ESTATAL', 'N23 Estatal'],
             ['SUB', 'Subgerencia'], ['NACIONAL', 'N23 Nacional'], ['VALIDADO', 'Avanza'],
             ['PAGADA', 'Pagadas']]
};
const ESTADO_RENGLON: { [k: string]: string } = {
  PEND: 'Por revisar', OK: 'Sin observación', OBS: 'Observado · esperando al técnico',
  CORR: 'Corrección por dictaminar', ESPERA: 'Aún no se sube', BORR: 'Observado · sin mandar'
};

@Component({
  selector: 'app-redabi-revisiones',
  templateUrl: './redabi-revisiones.component.html',
  styleUrls: ['./redabi-revisiones.component.css'],
  standalone: false
})
export class RedabiRevisionesComponent implements OnInit, OnDestroy {

  static obtenerFechaLocalHoy(): string {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dia = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dia}`;
  }


  private destroy$: Subject<void> = new Subject<void>();

  // ==================== PERFIL ====================
  idUsuario: number = 0;
  idRol: number = 0;
  cTipoPerfil: TipoPerfil = 'CONSULTA';
  cEtapaUsuario: RevisionEtapa | null = null;
  cSubtitulo: string = '';
  bEntidadFija: boolean = false;

  // ==================== FILTROS ====================
  listaEntidades: any[] = [];
  listaMunicipios: any[] = [];
  // El CZ filtra por técnico: su alcance son los técnicos que le asignaron, no municipios.
  listaTecnicos: { iCveTecnico: number; cNombreTecnico: string }[] = [];
  filtroEntidad: number | null = null;
  filtroMunicipio: number | null = null;
  filtroTecnico: number | null = null;
  listaZonas: { iCveZona: number; cZona: string }[] = [];
  filtroZona: number | null = null;
  bFiltrosEquipo: boolean = false;
  // Etapas con asignación (Subgerencia y N23 Nacional): el back manda las opciones; vacío = sin filtro.
  listaRevisores: REDABIRevisionRevisorDTO[] = [];
  filtroRevisor: number | null = null;
  filtroBusqueda: string = '';
  // En celular los filtros van plegados tras un botón; en escritorio el CSS los muestra siempre.
  verFiltros: boolean = false;

  // ==================== LISTA ====================
  cargandoLista: boolean = false;
  pestanas: Pestana[] = [];
  pestanaActual: string = '';
  filas: REDABIRevisionFilaDTO[] = [];
  iTotalFilas: number = 0;
  paginaActual: number = 1;
  readonly iTamPagina: number = 50;
  iTotalPaginas: number = 1;
  avance: { cNombre: string; iTotal: number; cPorcentaje: string; cColor: string }[] = [];
  iTotalComunidades: number = 0;
  cTituloAvance: string = '';

  // ==================== EXPEDIENTE ====================
  idComunidadSeleccionada: number | null = null;
  /** Abierta desde un aviso (?comunidad=N): puede no estar en la lista, y recargarla no debe cambiarla por otra. */
  bAbiertaDesdeAviso: boolean = false;
  cargandoDetalle: boolean = false;
  detalle: REDABIRevisionDetalleDTO | null = null;
  enc: REDABIRevisionEncabezadoDTO | null = null;
  niveles: Nivel[] = [];
  gruposObligatorios: GrupoRenglones[] = [];
  correccionesPorDictaminar: REDABIRevisionObservacionDTO[] = [];
  observacionesAbiertas: REDABIRevisionObservacionDTO[] = [];
  renglonDeObs: { [iCveObservacion: number]: REDABIRevisionRenglonDTO | undefined } = {};
  historial: EventoHistorial[] = [];
  renglonFirmado: REDABIRevisionRenglonDTO | null = null;
  bPuedeSubirFirmado: boolean = false;
  // Etapa con asignación y la comunidad no es del usuario: solo consulta (lo vuelve a revisar el SP).
  bSinAsignarme: boolean = false;
  verHistorial: boolean = false;
  procesando: boolean = false;

  // ==================== PERSONAS PRODUCTORAS Y CÁLCULO MONTO ====================
  iPersonasProductoras: number | null = null;
  mMontoCalculado: number | null = null;
  bFueraDeRango: boolean = false;
  bTieneCapturaPropia: boolean = false;
  guardandoProductores: boolean = false;

  // ==================== REPORTES DEL DÍA ====================
  dFechaReporte: string = RedabiRevisionesComponent.obtenerFechaLocalHoy();
  dFechaReporteFin: string = RedabiRevisionesComponent.obtenerFechaLocalHoy();
  descargandoReporteDia: boolean = false;

  // ==================== APERTURAS ====================
  aperturas: REDABIRevisionAperturasDTO | null = null;
  // Bloques que se muestran: el abridor ve los dos; el técnico solo los que tiene abiertos.
  bloquesVisibles: REDABIRevisionAperturaBloqueDTO[] = [];
  piezasPorBloque: { [cBloque: string]: REDABIRevisionAperturaPiezaDTO[] } = {};
  renglonesPorApertura: { [iCveApertura: number]: { cambiaron: REDABIRevisionAperturaRenglonDTO[]; cSinCambio: string } } = {};
  iBloquesAbiertos: number = 0;
  // Renglones del expediente que caen en un bloque abierto: sin botones de marcar.
  clavesAbiertas: Set<string> = new Set<string>();
  verHistorialAperturas: boolean = false;
  // Plegada al elegir comunidad (salvo el técnico con piezas abiertas); se respeta al recargar la misma.
  verAperturas: boolean = false;
  private idComunidadAperturas: number | null = null;
  bloqueAbriendo: string | null = null;
  motivoApertura: string = '';
  diasApertura: number = 7;
  readonly opcionesDias: number[] = Array.from({ length: 15 }, (_, i) => i + 1);
  readonly nombreBloque = NOMBRE_BLOQUE;
  readonly cierreApertura = CIERRE_APERTURA;

  // Observación o dictamen en captura (uno a la vez)
  claveObservando: string | null = null;
  textoObservacion: string = '';
  idDictaminando: number | null = null;
  textoDictamen: string = '';

  // ==================== JEFE: ASIGNACIÓN Y SEGUIMIENTO ====================
  bEtapaAsignable: boolean = false;
  bJefe: boolean = false;
  vistaJefe: VistaJefe = 'REVISAR';
  cargandoBandeja: boolean = false;
  bandeja: REDABIRevisionBandejaFilaDTO[] = [];
  bandejaFiltrada: REDABIRevisionBandejaFilaDTO[] = [];
  bandejaPagina: REDABIRevisionBandejaFilaDTO[] = [];
  revisoresAsignables: REDABIRevisionBandejaRevisorDTO[] = [];
  conteosBandeja: { [k in FiltroBandeja]: number } = { SIN_ASIGNAR: 0, HOY: 0, ASIGNADAS: 0, INACTIVO: 0, TODAS: 0 };
  readonly filtrosBandeja: [FiltroBandeja, string][] = [
    ['SIN_ASIGNAR', 'Sin asignar'], ['HOY', 'Llegaron hoy'], ['ASIGNADAS', 'Asignadas'],
    ['INACTIVO', 'Revisor inactivo'], ['TODAS', 'Todas']
  ];
  filtroBandeja: FiltroBandeja = 'SIN_ASIGNAR';
  filtroBandejaRevisor: number | null = null;
  busquedaBandeja: string = '';
  seleccionBandeja = new SelectionModel<number>(true, []);
  paginaBandeja: number = 1;
  iTotalPaginasBandeja: number = 1;
  readonly iTamPaginaBandeja: number = 50;
  fechaSeguimiento: string = new Date().toLocaleDateString('en-CA');
  seguimiento: REDABIRevisionSeguimientoDTO[] = [];
  /** Suma de las columnas de los revisores; se calcula al cargar, no en el template. */
  totalSeguimiento: { iPendientes: number; iAvanzaron: number; iObservadas: number } = { iPendientes: 0, iAvanzaron: 0, iObservadas: 0 };
  cargandoSeguimiento: boolean = false;
  /** Corte de hoy de la etapa; null si el back todavía no lo tiene (se oculta el panel). */
  corte: REDABIRevisionCorteDTO | null = null;
  cHoraCorte: string = '18:00';
  cDiaSiguienteCorte: string = '';
  guardandoCorte: boolean = false;

  readonly nombreEtapa = NOMBRE_ETAPA;
  readonly estadoRenglon = ESTADO_RENGLON;

  constructor(
    private _revisionService: RevisionService,
    private _unidadesService: UnidadesService,
    private _productorService: ProductorService,
    private _utilidadService: UtilidadService,
    private http: HttpClient,
    private dialog: MatDialog,
    private router: Router,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    this.idUsuario = Number(usuario?.iCveUsuario) || 0;
    this.idRol = Number(usuario?.iCveRol);
    this.cEtapaUsuario = ETAPA_POR_ROL[this.idRol] || null;
    this.cTipoPerfil = this.cEtapaUsuario ? 'REVISOR' : this.idRol === 1 ? 'TECNICO' : 'CONSULTA';

    const entidadUsuario = Number(usuario?.iCveEntidadFederativa) || null;
    // CZ, N23 Estatal, técnico y los de consulta estatal ven solo su estado.
    // Oficinas Centrales (23) solo cuando tiene estado; sin estado es nacional.
    this.bEntidadFija = [1, 2, 8, 12, 13, 20, 23].includes(this.idRol) && !!entidadUsuario;
    if (this.bEntidadFija) { this.filtroEntidad = entidadUsuario; }
    // Filtros por técnico y por zona: CZ y consulta (Coordinación Estatal, especialista y nacionales).
    this.bFiltrosEquipo = [0, 2, 3, 4, 6, 12, 14, 20, 21, 23].includes(this.idRol);

    this.cSubtitulo = this.cTipoPerfil === 'TECNICO'
      ? 'En qué nivel va cada una de tus comunidades y qué corregir'
      : this.cTipoPerfil === 'CONSULTA'
        ? 'Consulta: avance de la primera revisión y reporte'
        : this.cEtapaUsuario === 'ESTATAL'
          ? 'Anexo VII de las comunidades de tu estado: revisarlo, firmarlo y confirmar el firmado'
          : 'Primera revisión de expediente para tarjetas';

    this.cTituloAvance = this.cTipoPerfil === 'CONSULTA' ? 'Avance de la primera revisión'
      : this.cEtapaUsuario === 'CZ' || this.cEtapaUsuario === 'ESTATAL' ? 'Cómo van las comunidades milperas de tu estado'
          : 'Cómo van las comunidades milperas del país';

    this.pestanaActual = PESTANAS[this.cTipoPerfil][0][0];
    // Subgerencia y N23 Nacional entran con "Las mías"; quitar el filtro deja ver el resto en consulta.
    this.bEtapaAsignable = !!this.cEtapaUsuario && ETAPAS_ASIGNABLES.includes(this.cEtapaUsuario);
    if (this.bEtapaAsignable) {
      this.filtroRevisor = this.idUsuario;
      this.cargarBandeja(true);
    }
    this.cargarEntidades();

    // ?comunidad=N (notificaciones, "Ir a Revisiones") abre ese expediente aunque no esté en la
    // primera pestaña. Se escucha el cambio porque la campana puede navegar estando ya aquí.
    this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe(params => {
      const id = Number(params.get('comunidad')) || null;
      // El jefe puede estar en Asignar o Seguimiento: el expediente solo se ve en Revisar.
      if (id) { this.vistaJefe = 'REVISAR'; }
      if (id && id !== this.idComunidadSeleccionada) {
        this.idComunidadSeleccionada = id;
        this.bAbiertaDesdeAviso = true;
        this.cargarDetalle();
        this.vistaMovil = 'DETALLE';
      }
    });
    this.cargarLista(!!this.idComunidadSeleccionada);
  }


  // ==================== PERSONAS PRODUCTORAS ====================

  onCambioPersonasProductoras(): void {
    this.actualizarCalculoMonto(false);
  }

  actualizarCalculoMonto(autoGuardar: boolean = false): void {
    if (this.iPersonasProductoras === null || this.iPersonasProductoras === undefined || (this.iPersonasProductoras as any) === '') {
      this.mMontoCalculado = null;
      this.bFueraDeRango = false;
      return;
    }
    const n = Number(this.iPersonasProductoras);
    if (isNaN(n) || n <= 0) {
      this.mMontoCalculado = null;
      this.bFueraDeRango = true;
    } else if (n >= 10 && n <= 29) {
      this.mMontoCalculado = 135000;
      this.bFueraDeRango = false;
    } else if (n >= 30 && n <= 50) {
      this.mMontoCalculado = 190000;
      this.bFueraDeRango = false;
    } else {
      this.mMontoCalculado = null;
      this.bFueraDeRango = true;
    }

    if (autoGuardar && this.enc?.bPuedeEditarPersonas && this.idComunidadSeleccionada && !this.bFueraDeRango && n >= 10 && n <= 50) {
      this.guardarPersonasProductoras();
    }
  }

  /** Guarda únicamente cuando hay un número válido y cambió respecto al valor del expediente (Issue #149, #151). */
  guardarPersonasProductoras(): void {
    if (!this.idComunidadSeleccionada || !this.enc?.bPuedeEditarPersonas) { return; }
    
    // Si está vacío, null o no numérico: NO guardar 0, mantener el último valor guardado (Issue #149)
    if (this.iPersonasProductoras === null || this.iPersonasProductoras === undefined || (this.iPersonasProductoras as any) === '') {
      return;
    }
    const n = Number(this.iPersonasProductoras);
    if (isNaN(n) || n <= 0) {
      return;
    }

    // Si el valor no cambió respecto al que ya tiene el expediente, NO guardar redundantemente (Issue #151)
    if (this.enc.iPersonasProductoras !== undefined && this.enc.iPersonasProductoras !== null && n === Number(this.enc.iPersonasProductoras)) {
      return;
    }

    this.guardandoProductores = true;
    this._revisionService.GuardarPersonasProductoras(this.idComunidadSeleccionada, n).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.guardandoProductores = false;
        if (this._utilidadService.hayErrorApi(res, 'Personas productoras')) { return; }
        if (this.enc) {
          this.enc.iPersonasProductoras = n;
          this.enc.mMontoCalculado = this.mMontoCalculado;
          this.enc.bTieneCapturaPropia = true;
        }
        this.bTieneCapturaPropia = true;
      },
      error: () => {
        this.guardandoProductores = false;
      }
    });
  }

  /** Al mover el inicio después del fin, el fin lo sigue: el rango nunca queda al revés. */
  cambiarInicioReporte(): void {
    if (this.dFechaReporte && this.dFechaReporteFin < this.dFechaReporte) { this.dFechaReporteFin = this.dFechaReporte; }
  }

  descargarReporteDia(tipo: 'AVANZA' | 'NO_AVANZA'): void {
    if (!this.dFechaReporte || !this.dFechaReporteFin) {
      this._utilidadService.mostrarAlerta('Selecciona las dos fechas. Para un solo día, pon el mismo en ambas.', 'Atención');
      return;
    }
    if (this.dFechaReporteFin < this.dFechaReporte) {
      this._utilidadService.mostrarAlerta('La fecha final no puede ser anterior a la inicial.', 'Atención');
      return;
    }
    const sufijo = this.dFechaReporteFin === this.dFechaReporte ? this.dFechaReporte : `${this.dFechaReporte}_${this.dFechaReporteFin}`;
    this.descargandoReporteDia = true;
    const obs = tipo === 'AVANZA'
      ? this._revisionService.DescargarReporteAvanzaDia(this.dFechaReporte, this.dFechaReporteFin)
      : this._revisionService.DescargarReporteNoAvanzaDia(this.dFechaReporte, this.dFechaReporteFin);

    obs.pipe(takeUntil(this.destroy$)).subscribe({
      next: (blob: Blob) => {
        this.descargandoReporteDia = false;
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${tipo}_${sufijo}.xlsx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      },
      error: () => {
        this.descargandoReporteDia = false;
        this._utilidadService.mostrarAlerta(`No se pudo descargar el reporte ${tipo}.`, 'Error');
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ==================== FILTROS ====================

  cargarEntidades(): void {
    this._unidadesService.Leer_CatEntidadFederativa().pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        if (res.status) { this.listaEntidades = res.value || []; }
        if (this.filtroEntidad) { this.cargarMunicipios(); this.cargarFiltrosEquipo(); }
      }
    });
  }

  /** Técnicos y zonas del estado elegido; sin estado no hay opciones. */
  cargarFiltrosEquipo(): void {
    this.listaTecnicos = [];
    this.listaZonas = [];
    if (!this.bFiltrosEquipo || !this.filtroEntidad) { return; }
    this._revisionService.Filtros(this.filtroEntidad).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        if (res.status) {
          this.listaTecnicos = res.value?.tecnicos || [];
          this.listaZonas = res.value?.zonas || [];
        }
      }
    });
  }

  cargarMunicipios(): void {
    this.listaMunicipios = [];
    if (!this.filtroEntidad) { return; }
    this._unidadesService.Leer_CatMunicipios(this.filtroEntidad).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => { if (res.status) { this.listaMunicipios = res.value || []; } }
    });
  }

  onEntidadChange(): void {
    this.filtroMunicipio = null;
    this.filtroTecnico = null;
    this.filtroZona = null;
    this.cargarMunicipios();
    this.cargarFiltrosEquipo();
    this.buscar();
  }

  buscar(): void {
    this.paginaActual = 1;
    this.cargarLista();
  }

  // ==================== LISTA ====================

  /** Con mantenerSeleccion el detalle abierto no cambia aunque la comunidad salga de la pestaña. */
  cargarLista(mantenerSeleccion: boolean = false): void {
    this.cargandoLista = true;
    this._revisionService.Lista({
      cPestana: this.pestanaActual,
      iCveEntidadFederativa: this.filtroEntidad,
      iCveMunicipio: this.filtroEntidad ? this.filtroMunicipio : null,
      iCveTecnico: this.filtroEntidad ? this.filtroTecnico : null,
      iCveZona: this.filtroEntidad ? this.filtroZona : null,
      iCveRevisor: this.filtroRevisor,
      cBusqueda: this.filtroBusqueda.trim() || null,
      iPagina: this.paginaActual,
      iTamPagina: this.iTamPagina
    }).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.cargandoLista = false;
        if (this._utilidadService.hayErrorApi(res, 'Revisiones')) { return; }
        const lista: REDABIRevisionListaDTO = res.value;
        this.filas = lista.filas || [];
        this.iTotalFilas = lista.iTotalFilas || 0;
        this.listaRevisores = lista.revisores || [];
        this.iTotalPaginas = Math.max(1, Math.ceil(this.iTotalFilas / this.iTamPagina));
        this.armarPestanas(lista.pestanas || []);
        // La gráfica es del alcance completo: con filtros puestos se pide aparte, sin ellos.
        if (this.cTipoPerfil !== 'TECNICO') {
          this.hayFiltros() ? this.cargarAvance() : this.armarAvance(lista.pestanas || []);
        }
        // La abierta desde un aviso se queda aunque no esté en la lista: saltar a otra sin que el
        // revisor lo note hizo que una observación cayera en la comunidad equivocada.
        if (!mantenerSeleccion && !this.bAbiertaDesdeAviso && !this.filas.some(f => f.iCveComunidad === this.idComunidadSeleccionada)) {
          this.filas.length ? this.seleccionar(this.filas[0]) : this.limpiarDetalle();
        }
      },
      error: () => {
        this.cargandoLista = false;
        this._utilidadService.mostrarAlerta('No se pudo cargar la lista de Revisiones.', 'Error');
      }
    });
  }

  armarPestanas(conteos: { cPestana: string; iTotal: number }[]): void {
    const total = (clave: string) => conteos.find(c => c.cPestana === clave)?.iTotal || 0;
    this.pestanas = PESTANAS[this.cTipoPerfil]
      .filter(([clave]) => clave !== 'FIRMADO' || this.cEtapaUsuario === 'ESTATAL')
      .map(([clave, nombre]) => ({ cPestana: clave, cNombre: nombre, iTotal: total(clave) }));
  }

  hayFiltros(): boolean {
    return !!this.filtroMunicipio || !!this.filtroTecnico || this.filtroZona !== null || this.filtroRevisor !== null || !!this.filtroBusqueda.trim() || (!!this.filtroEntidad && !this.bEntidadFija);
  }

  cargarAvance(): void {
    this._revisionService.Lista({
      cPestana: this.pestanaActual,
      iCveEntidadFederativa: this.bEntidadFija ? this.filtroEntidad : null,
      iCveMunicipio: null,
      cBusqueda: null,
      iPagina: 1,
      iTamPagina: 1
    }).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => { if (res.status) { this.armarAvance(res.value?.pestanas || []); } }
    });
  }

  /** Revisor: su situación sobre todo su alcance, incluidas las que no han entrado o van atrás. */
  armarAvance(conteos: { cPestana: string; iTotal: number }[]): void {
    const total = (clave: string) => conteos.find(c => c.cPestana === clave)?.iTotal || 0;
    let categorias: [string, string, string][];
    if (this.cTipoPerfil === 'CONSULTA') {
      categorias = [['SIN', 'Aún no entran', '#9ca3af'], ['CZ', 'Coord. de Zona', '#3f5f7a'],
                    ['ESTATAL', 'N23 Estatal', '#7a5c1f'], ['SUB', 'Subgerencia', '#6b2a5c'],
                    ['NACIONAL', 'N23 Nacional', '#611323'], ['VALIDADO', 'Avanza', '#1e7a46'],
                    ['PAGADA', 'Pagadas', '#a57f2c']];
    } else {
      categorias = [['SIN_ENVIAR', 'Sin enviar a revisión', '#9ca3af'], ['ANTERIOR', 'En etapa anterior', '#c7cdd6'],
                    ['POR_REVISAR', 'Por revisar', '#3f5f7a'], ['FIRMADO', 'Firmado por confirmar', '#6b2a5c'],
                    ['CORRECCION', 'Correcciones', '#b45309'], ['ESPERANDO', 'Esperando al técnico', '#a3352b'],
                    ['PASARON', 'Ya pasaron de tu etapa', '#1e7a46']];
      categorias = categorias.filter(([clave]) =>
        (clave !== 'ANTERIOR' || this.cEtapaUsuario !== 'CZ') && (clave !== 'FIRMADO' || this.cEtapaUsuario === 'ESTATAL'));
    }
    this.iTotalComunidades = categorias.reduce((suma, [clave]) => suma + total(clave), 0);
    this.avance = categorias.map(([clave, nombre, color]) => ({
      cNombre: nombre, iTotal: total(clave), cColor: color,
      cPorcentaje: this.iTotalComunidades ? (total(clave) * 100 / this.iTotalComunidades).toFixed(1) + '%' : '0%'
    }));
  }

  elegirPestana(clave: string): void {
    if (clave === this.pestanaActual) { return; }
    this.pestanaActual = clave;
    this.idComunidadSeleccionada = null;
    this.bAbiertaDesdeAviso = false;
    this.buscar();
  }

  cambiarPagina(delta: number): void {
    const nueva = this.paginaActual + delta;
    if (nueva < 1 || nueva > this.iTotalPaginas) { return; }
    this.paginaActual = nueva;
    this.cargarLista();
  }

  textoFecha(fila: REDABIRevisionFilaDTO): string {
    if (this.cTipoPerfil === 'REVISOR' && fila.cSituacion === 'PASARON') {
      return 'Va en ' + (NOMBRE_ETAPA[fila.cEtapa || ''] || '') + ': solo seguimiento';
    }
    if (!fila.iCveExpedienteRevision) {
      return fila.cFaltantes ? 'Falta: ' + fila.cFaltantes
        : fila.bCumpleRequisitos ? 'Lista: envíala desde Editar Comunidad' : 'Todavía no entra a revisión';
    }
    const fecha = fila.dFechaEtapa || fila.dFechaIngreso;
    return fecha ? 'En ' + NOMBRE_ETAPA[fila.cEtapa || ''] + ' desde el ' + new Date(fecha).toLocaleDateString('es-MX') : '';
  }

  trackByFila(_: number, fila: REDABIRevisionFilaDTO): number { return fila.iCveComunidad; }
  trackByClave(_: number, item: { cPestana?: string; cNombre?: string }): string { return item.cPestana || item.cNombre || ''; }

  // ==================== EXPEDIENTE ====================

  seleccionar(fila: REDABIRevisionFilaDTO): void {
    this.idComunidadSeleccionada = fila.iCveComunidad;
    this.bAbiertaDesdeAviso = false;
    this.cargarDetalle();
  }

  /**
   * En celular lista y expediente no caben lado a lado y apilados el expediente queda dos pantallas
   * abajo: se ve uno a la vez (lo resuelve el CSS con esta bandera) y se sube al inicio. En
   * escritorio la bandera no tiene efecto y no se mueve el scroll. Solo cambia por un toque del
   * usuario o un enlace ?comunidad=, no por la selección automática de la primera fila.
   */
  vistaMovil: 'LISTA' | 'DETALLE' = 'LISTA';
  mostrarEnCelular(vista: 'LISTA' | 'DETALLE'): void {
    this.vistaMovil = vista;
    if (window.matchMedia('(max-width: 768px)').matches) {
      setTimeout(() => document.getElementById('rev-columnas')?.scrollIntoView({ block: 'start' }));
    }
  }

  limpiarDetalle(): void {
    this.idComunidadSeleccionada = null;
    this.detalle = null;
    this.enc = null;
    this.armarAperturas(null);
  }

  cargarDetalle(): void {
    if (!this.idComunidadSeleccionada) { return; }
    const id = this.idComunidadSeleccionada;
    if (id !== this.idComunidadPdfs) { this.pdfs.clear(); this.idComunidadPdfs = id; }
    this.cargandoDetalle = true;
    this.cargarAperturas(id);
    this._revisionService.Detalle(id).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.cargandoDetalle = false;
        if (id !== this.idComunidadSeleccionada) { return; }
        if (this._utilidadService.hayErrorApi(res, 'Expediente')) { return; }
        this.armarDetalle(res.value);
      },
      error: () => {
        this.cargandoDetalle = false;
        this._utilidadService.mostrarAlerta('No se pudo cargar el expediente.', 'Error');
      }
    });
  }

  armarDetalle(detalle: REDABIRevisionDetalleDTO): void {
    this.detalle = detalle;
    this.enc = detalle.encabezado;
    this.iPersonasProductoras = this.enc?.iPersonasProductoras ?? null;
    this.mMontoCalculado = this.enc?.mMontoCalculado ?? null;
    this.bTieneCapturaPropia = !!this.enc?.bTieneCapturaPropia;
    this.actualizarCalculoMonto(false);
    this.bSinAsignarme = this.bEtapaAsignable && this.enc?.iCveRevisorAsignado !== this.idUsuario;
    this.claveObservando = null;
    this.idDictaminando = null;
    const renglones = detalle.renglones || [];
    const vista = this.enc?.cEtapaVista;

    // N23 Estatal solo revisa el Anexo VII; los demás ven los grupos de tarjetas.
    const visibles = vista === 'ESTATAL' && this.cTipoPerfil === 'REVISOR'
      ? renglones.filter(r => r.cGrupo === 'COMUNIDAD' && (r.bObligatorio || this.esAnexoVIISinFirmas(r)))
      : renglones.filter(r => r.cGrupo !== 'OPCIONAL');
    const grupo = (clave: string) => visibles.filter(r => r.cGrupo === clave);
    const titular = (clave: string, cargo: string) => {
      const rs = grupo(clave);
      return { cTitulo: cargo + ' titular' + (rs[0]?.cProductor ? ' · ' + rs[0].cProductor : ''), cIcono: 'person', renglones: rs };
    };
    this.gruposObligatorios = [
      { cTitulo: vista === 'ESTATAL' ? 'Anexo VII' : 'Comunidad', cIcono: 'folder_open', renglones: grupo('COMUNIDAD') },
      titular('PRESIDENTE', 'Presidente'),
      titular('TESORERO', 'Tesorero')
    ].filter(g => g.renglones.length > 0);

    const observaciones = detalle.observaciones || [];
    this.correccionesPorDictaminar = this.cTipoPerfil === 'REVISOR'
      ? observaciones.filter(o => o.cEstatus === 'CORREGIDA' && o.cEtapa === this.cEtapaUsuario && !this.bSinAsignarme) : [];
    this.observacionesAbiertas = observaciones.filter(o => o.cEstatus === 'ABIERTA');
    const porClave = new Map(renglones.map(r => [this.claveRenglon(r), r] as [string, REDABIRevisionRenglonDTO]));
    this.renglonDeObs = {};
    observaciones.forEach(o => this.renglonDeObs[o.iCveObservacion] = porClave.get(this.claveRenglon(o)));

    this.renglonFirmado = renglones.find(r => r.cObjeto === 'COMUNIDAD_DOC' && r.iCveTipoDocumento === 5) || null;
    this.bPuedeSubirFirmado = this.cTipoPerfil === 'TECNICO' && (this.enc?.cEtapa === 'CZ' || this.enc?.cEtapa === 'ESTATAL');

    this.armarNiveles();
    this.armarHistorial();
  }

  armarNiveles(): void {
    const etapaExp = this.enc?.cEtapa;
    const ordenExp = etapaExp === 'VALIDADO' || etapaExp === 'PAGADA' ? 4 : etapaExp ? ETAPAS.indexOf(etapaExp) : -1;
    const observadas = new Set((this.detalle?.observaciones || [])
      .filter(o => o.bObligatorio && (o.cEstatus === 'ABIERTA' || o.cEstatus === 'CORREGIDA')).map(o => o.cEtapa));
    this.niveles = ETAPAS.map((etapa, i) => {
      if (i < ordenExp) { return { cEtapa: etapa, cNombre: NOMBRE_ETAPA[etapa], cEstado: 'ok', cTexto: 'Validado', cIcono: 'task_alt' }; }
      if (i === ordenExp) {
        return observadas.has(etapa)
          ? { cEtapa: etapa, cNombre: NOMBRE_ETAPA[etapa], cEstado: 'obs', cTexto: 'Observado', cIcono: 'error' }
          : { cEtapa: etapa, cNombre: NOMBRE_ETAPA[etapa], cEstado: 'actual', cTexto: 'En revisión', cIcono: 'pending' };
      }
      return { cEtapa: etapa, cNombre: NOMBRE_ETAPA[etapa], cEstado: 'no', cTexto: 'Aún no', cIcono: 'remove' };
    });
  }

  /** Historial desplegable: lo de las etapas anteriores a la del revisor (todo, para técnico y consulta). */
  armarHistorial(): void {
    const d = this.detalle;
    if (!d) { this.historial = []; return; }
    const ordenMio = this.cTipoPerfil === 'REVISOR' && this.cEtapaUsuario ? ETAPAS.indexOf(this.cEtapaUsuario) : 99;
    const antes = (etapa?: string | null) => ETAPAS.indexOf(etapa as RevisionEtapa) < ordenMio;
    const quien = (etapa?: string | null, nombre?: string | null) => (NOMBRE_ETAPA[etapa || ''] || '') + (nombre ? ' · ' + nombre : '');
    const etiqueta = (o: { cObjeto: string; iCveObjeto: number; iCveTipoDocumento?: number | null }) => {
      const r = d.renglones.find(x => x.cObjeto === o.cObjeto && x.iCveObjeto === o.iCveObjeto && (x.iCveTipoDocumento || null) === (o.iCveTipoDocumento || null));
      return r ? (r.cProductor ? r.cProductor + ' · ' : '') + (r.cRenglon || '') : '';
    };
    const eventos: EventoHistorial[] = [];
    (d.observaciones || []).filter(o => antes(o.cEtapa)).forEach(o => {
      const que = (o.cProductor ? o.cProductor + ' · ' : '') + (o.cRenglon || '');
      eventos.push({ dFecha: o.dFechaObservacion, cQuien: quien(o.cEtapa, o.cNombreObserva), cQue: 'Observó: ' + que,
                     cDetalle: '"' + o.cObservacion + '"', cIcono: 'error', cColor: '#9b1c1c' });
      if (o.dFechaCorreccion) {
        eventos.push({ dFecha: o.dFechaCorreccion, cQuien: d.encabezado.cNombreTecnico || 'Técnico', cQue: 'Corrigió: ' + que,
                       cDetalle: '', cIcono: 'published_with_changes', cColor: '#8a4b00' });
      }
      if (o.dFechaDictamen) {
        const atendida = o.cEstatus === 'ATENDIDA';
        eventos.push({ dFecha: o.dFechaDictamen, cQuien: quien(o.cEtapa, o.cNombreDictamen),
                       cQue: 'Dictaminó: ' + (atendida ? 'atendida' : 'no atendida'), cDetalle: que,
                       cIcono: atendida ? 'task_alt' : 'error', cColor: atendida ? '#1e7a46' : '#9b1c1c' });
      }
    });
    (d.revisados || []).filter(r => antes(r.cEtapa)).forEach(r => {
      eventos.push({ dFecha: r.dFecha, cQuien: quien(r.cEtapa, r.cNombreUsuario), cQue: 'Sin observación: ' + etiqueta(r),
                     cDetalle: '', cIcono: 'check', cColor: '#1e7a46' });
    });
    (d.aprobaciones || []).filter(a => antes(a.cEtapa)).forEach(a => {
      eventos.push({ dFecha: a.dFecha, cQuien: quien(a.cEtapa, a.cNombreUsuario), cQue: 'Aprobó su etapa',
                     cDetalle: '', cIcono: 'verified', cColor: '#1e7a46' });
    });
    if (d.encabezado.dFechaIngreso && ordenMio > 0) {
      eventos.push({ dFecha: d.encabezado.dFechaIngreso, cQuien: d.encabezado.cNombreTecnico || 'Técnico',
                     cQue: 'Envió la comunidad a revisión', cDetalle: '', cIcono: 'login', cColor: '#3f5f7a' });
    }
    this.historial = eventos.sort((a, b) => new Date(b.dFecha).getTime() - new Date(a.dFecha).getTime());
  }

  claveRenglon(r: { cObjeto: string; iCveObjeto: number; iCveTipoDocumento?: number | null }): string {
    return r.cObjeto + '-' + r.iCveObjeto + '-' + (r.iCveTipoDocumento || 0);
  }

  trackByRenglon = (_: number, r: REDABIRevisionRenglonDTO): string => this.claveRenglon(r);
  trackByObservacion(_: number, o: REDABIRevisionObservacionDTO): number { return o.iCveObservacion; }
  trackByIndice(i: number): number { return i; }

  private renglonParaApi(r: REDABIRevisionRenglonDTO): RenglonRevision {
    return { iCveComunidad: this.idComunidadSeleccionada!, cObjeto: r.cObjeto, iCveObjeto: r.iCveObjeto, iCveTipoDocumento: r.iCveTipoDocumento };
  }

  /** Con la pieza abierta al técnico no se marca: lo que cambie después se tendría que volver a revisar. */
  puedeMarcar(r: REDABIRevisionRenglonDTO): boolean {
    return !!this.enc?.bPuedeRevisar && (r.cEstado === 'PEND' || r.cEstado === 'OK') && (!!r.iCveDocumento || r.cObjeto === 'PRODUCTOR_DATOS')
      && !this.clavesAbiertas.has(this.claveRenglon(r));
  }

  /** Marcar solo lo que cuenta para la etapa o lo opcional del padrón (lo rechaza el SP desde el script 05).
   *  Observar sí se permite en todo: fuera de la etapa llega como opcional. */
  puedeMarcarSinObservacion(r: REDABIRevisionRenglonDTO): boolean {
    return this.puedeMarcar(r) && (r.bObligatorio || r.cGrupo === 'OPCIONAL' || this.esAnexoVIISinFirmas(r));
  }

  /** El Anexo VII sin firmas (tipo 9) es opcional y solo lo ven CZ y N23 Estatal (script 23). */
  esAnexoVIISinFirmas(r: REDABIRevisionRenglonDTO): boolean {
    return r.cObjeto === 'COMUNIDAD_DOC' && r.iCveTipoDocumento === 9;
  }

  // ==================== ACCIONES DEL REVISOR ====================

  marcar(r: REDABIRevisionRenglonDTO, bSinObservacion: boolean, alTerminar?: () => void): void {
    this.procesando = true;
    this._revisionService.Renglon(this.renglonParaApi(r), bSinObservacion).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.procesando = false;
        if (this._utilidadService.hayErrorApi(res, 'Revisión')) { return; }
        r.cEstado = bSinObservacion ? 'OK' : 'PEND';
        this.actualizarFalta(res.value?.cFaltaParaAprobar ?? null);
        // El último renglón pendiente puede cambiar la comunidad de pestaña.
        this.cargarLista(true);
        if (alTerminar) { alTerminar(); }
      },
      error: () => { this.procesando = false; this._utilidadService.mostrarAlerta('No se pudo guardar.', 'Error'); }
    });
  }

  abrirObservar(r: REDABIRevisionRenglonDTO): void {
    this.claveObservando = this.claveRenglon(r);
    this.textoObservacion = '';
  }

  cancelarObservar(): void {
    this.claveObservando = null;
    this.textoObservacion = '';
  }

  guardarObservacion(r: REDABIRevisionRenglonDTO, texto?: string, alTerminar?: () => void): void {
    const cObservacion = (texto ?? this.textoObservacion).trim();
    if (!cObservacion) { return; }
    this.procesando = true;
    this._revisionService.Observacion(this.renglonParaApi(r), cObservacion).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.procesando = false;
        if (this._utilidadService.hayErrorApi(res, 'Observación')) { return; }
        this.cancelarObservar();
        // Queda en borrador: el técnico no la ve hasta "Mandar a corrección". Desde el visor no se
        // recarga el expediente, así que el renglón se actualiza aquí para que el botón cambie.
        if (alTerminar) {
          r.cEstado = 'BORR';
          r.iCveObservacion = res.value?.iCveObservacion;
          r.cEstatusObservacion = 'BORRADOR';
          r.cObservacionAbierta = cObservacion;
          this.recalcularMandar();
          alTerminar();
        } else {
          this.cargarDetalle();
        }
      },
      error: () => { this.procesando = false; this._utilidadService.mostrarAlerta('No se pudo guardar la observación.', 'Error'); }
    });
  }

  /** Mientras no se mande, la observación se puede quitar; el renglón vuelve a "Por revisar". */
  quitarObservacion(r: REDABIRevisionRenglonDTO): void {
    if (!r.iCveObservacion) { return; }
    this.procesando = true;
    this._revisionService.QuitarObservacion(r.iCveObservacion).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.procesando = false;
        if (this._utilidadService.hayErrorApi(res, 'Observación')) { return; }
        // Si venía de un "No atendida", su corrección vuelve a estar por dictaminar: recargar.
        this.cargarDetalle();
        this.cargarLista(true);
      },
      error: () => { this.procesando = false; this._utilidadService.mostrarAlerta('No se pudo quitar la observación.', 'Error'); }
    });
  }

  mandarCorreccion(): void {
    if (!this.enc?.bPuedeMandar) { return; }
    const n = (this.detalle?.observaciones || []).filter(o => o.cEstatus === 'BORRADOR' && o.cEtapa === this.cEtapaUsuario).length;
    this._utilidadService.mostrarConfirmacion(
      `¿Mandar ${n === 1 ? 'la observación' : 'las ' + n + ' observaciones'} al técnico? Le llega un aviso y la comunidad queda esperando su corrección.`, () => {
        this.procesando = true;
        this._revisionService.MandarCorreccion(this.idComunidadSeleccionada!).pipe(takeUntil(this.destroy$)).subscribe({
          next: (res) => {
            this.procesando = false;
            if (this._utilidadService.hayErrorApi(res, 'Mandar a corrección')) { return; }
            this._utilidadService.MostrarMensajeAccionOK('Mandada a corrección');
            this.cargarLista();
            this.cargarDetalle();
          },
          error: () => { this.procesando = false; this._utilidadService.mostrarAlerta('No se pudo mandar a corrección.', 'Error'); }
        });
      });
  }

  /** Lo que devuelve el SP tras marcar o quitar, y el botón que toca. */
  private actualizarFalta(cFalta: string | null): void {
    if (!this.enc) { return; }
    this.enc.cFaltaParaAprobar = cFalta;
    this.enc.bPuedeAprobar = this.enc.bPuedeRevisar && !cFalta;
    this.recalcularMandar();
  }

  /** Misma regla que el SP (Detalle.bPuedeMandar): ningún obligatorio por revisar ni corrección por
   *  dictaminar, y al menos una obligatoria en borrador. Se recalcula al marcar sin recargar. */
  private recalcularMandar(): void {
    if (!this.enc) { return; }
    const obligatorios = (this.detalle?.renglones || []).filter(r => r.bObligatorio);
    this.enc.bPuedeMandar = this.enc.bPuedeRevisar
      && !obligatorios.some(r => r.cEstado === 'PEND' || r.cEstado === 'CORR')
      && obligatorios.some(r => r.cEstado === 'BORR');
    if (this.enc.bPuedeMandar) { this.enc.bPuedeAprobar = false; }
  }

  abrirDictamenNo(o: REDABIRevisionObservacionDTO): void {
    this.idDictaminando = o.iCveObservacion;
    this.textoDictamen = '';
  }

  dictaminar(o: REDABIRevisionObservacionDTO, bAtendida: boolean): void {
    const texto = this.textoDictamen.trim();
    if (!bAtendida && !texto) { return; }
    this.procesando = true;
    this._revisionService.Dictaminar(o.iCveObservacion, bAtendida, bAtendida ? undefined : texto).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.procesando = false;
        if (this._utilidadService.hayErrorApi(res, 'Dictamen')) { return; }
        this.idDictaminando = null;
        this.cargarDetalle();
        // Tras la última corrección sigue aprobar: no cerrar el expediente aunque salga de "Correcciones".
        this.cargarLista(true);
      },
      error: () => { this.procesando = false; this._utilidadService.mostrarAlerta('No se pudo guardar el dictamen.', 'Error'); }
    });
  }

  aprobar(): void {
    if (!this.enc?.bPuedeAprobar) { return; }

    // Si la etapa puede/debe editar personas (SUB / NACIONAL), validar rango obligatorio 10..50 (Issue #150)
    if (this.enc?.bPuedeEditarPersonas) {
      const n = Number(this.iPersonasProductoras);
      if (!this.iPersonasProductoras || isNaN(n) || n < 10 || n > 50 || this.bFueraDeRango) {
        this._utilidadService.mostrarAlerta(
          'No se puede aprobar: el número de personas productoras participantes debe estar entre 10 y 50. Puedes observar la comunidad si es necesario.',
          'Atención'
        );
        return;
      }
    }

    const siguiente = { CZ: 'N23 Estatal', ESTATAL: 'Subgerencia Territorial', SUB: 'N23 Nacional', NACIONAL: 'Avanza' }[this.cEtapaUsuario as string];
    this._utilidadService.mostrarConfirmacion(`¿Aprobar y enviar a ${siguiente}?`, () => {
      this.procesando = true;
      const procedeAprobar = () => {
        this._revisionService.Aprobar(this.idComunidadSeleccionada!).pipe(takeUntil(this.destroy$)).subscribe({
          next: (res) => {
            this.procesando = false;
            if (this._utilidadService.hayErrorApi(res, 'Aprobar')) { return; }
            this._utilidadService.MostrarMensajeAccionOK('Aprobada');
            this.cargarLista();
            this.cargarDetalle();
          },
          error: () => { this.procesando = false; this._utilidadService.mostrarAlerta('No se pudo aprobar.', 'Error'); }
        });
      };

      // Si la etapa todavía no tiene su propia captura, al aprobar debe guardar el número que se ve aunque no lo hayan cambiado;
      // si ya tiene captura propia, solo guarda si cambió respecto al valor registrado.
      const n = Number(this.iPersonasProductoras);
      const debeGuardar = this.enc?.bPuedeEditarPersonas
        && this.iPersonasProductoras !== null
        && !isNaN(n)
        && (!this.bTieneCapturaPropia || n !== Number(this.enc.iPersonasProductoras));

      if (debeGuardar) {
        this._revisionService.GuardarPersonasProductoras(this.idComunidadSeleccionada!, n)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              if (this.enc) {
                this.enc.iPersonasProductoras = n;
                this.enc.bTieneCapturaPropia = true;
              }
              this.bTieneCapturaPropia = true;
              procedeAprobar();
            },
            error: () => procedeAprobar()
          });
      } else {
        procedeAprobar();
      }
    });
  }

  // ==================== DOCUMENTOS ====================

  /** "Presidente: … · Tesorero: …" para el visor; de todos los renglones, porque N23 Estatal solo ve el Anexo VII. */
  textoTitulares(): string {
    const nombre = (cGrupo: string) => this.detalle?.renglones?.find(x => x.cGrupo === cGrupo && x.cProductor)?.cProductor;
    return [['Presidente', nombre('PRESIDENTE')], ['Tesorero', nombre('TESORERO')]]
      .filter(([, n]) => !!n).map(([cargo, n]) => cargo + ': ' + n).join(' · ');
  }

  /**
   * Abre el PDF; las flechas recorren todos los documentos de la comunidad en el orden de la
   * pantalla (comunidad y titulares) y, si revisa, se marca con A/R. La lista se toma una vez y
   * viaja en la recursión: recargar la lista de comunidades a media navegación no la cambia.
   */
  verDocumento(r: REDABIRevisionRenglonDTO, lista?: REDABIRevisionRenglonDTO[]): void {
    if (!r.cGoogleDriveFileId) { return; }
    if (!lista) {
      const todos = this.gruposObligatorios.flatMap(g => g.renglones);
      // Un renglón fuera de los grupos (observación de un opcional) se abre solo.
      lista = todos.includes(r) ? todos : [r];
    }
    const conArchivo = lista.filter(x => !!x.cGoogleDriveFileId);
    const i = conArchivo.indexOf(r);
    // El aviso solo aparece si la descarga tarda: un PDF ya precargado abre sin parpadeo.
    let bAviso = false;
    const aviso = setTimeout(() => {
      bAviso = true;
      Swal.fire({ title: 'Cargando documento...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    }, 200);
    const quitarAviso = () => { clearTimeout(aviso); if (bAviso) { Swal.close(); } };

    this.pdf$(r).pipe(takeUntil(this.destroy$)).subscribe({
      next: (blob: Blob) => {
        quitarAviso();
        const blobUrl = window.URL.createObjectURL(blob);
        const abrir = (siguiente: REDABIRevisionRenglonDTO | undefined, ref: any) => {
          ref.close();
          if (siguiente) { this.verDocumento(siguiente, lista); } else { this.cargarDetalle(); }
        };
        const revisa = this.puedeMarcar(r);
        const dialogRef = this.dialog.open(RedabiPdfViewerDialogComponent, {
          width: '95vw', maxWidth: '1350px', height: '92vh', panelClass: 'pdf-viewer-dialog',
          data: {
            pdfUrl: blobUrl,
            urlExterna: this.urlDocumento(r),
            titulo: (r.cProductor ? r.cProductor + ' · ' : '') + (r.cRenglon || ''),
            permiteNavegacion: true,
            comunidad: this.enc?.cNombreComunidad,
            titulares: this.textoTitulares(),
            productor: r.cProductor || 'Expediente de la comunidad',
            curp: r.cCURP || this.enc?.cClaveComunidad,
            docIndex: i + 1,
            totalDocs: conArchivo.length,
            hasAnterior: i > 0,
            hasSiguiente: i < conArchivo.length - 1,
            onSiguiente: () => abrir(conArchivo[i + 1], dialogRef),
            onAnterior: () => abrir(conArchivo[i - 1], dialogRef),
            modoRevision: revisa,
            estadoRevision: ESTADO_RENGLON[r.cEstado],
            onSinObservacion: revisa && r.cEstado === 'PEND' && this.puedeMarcarSinObservacion(r) ?() => this.marcar(r, true, () => abrir(conArchivo[i + 1], dialogRef)) : undefined,
            onObservar: revisa ? (texto: string) => this.guardarObservacion(r, texto, () => abrir(conArchivo[i + 1], dialogRef)) : undefined,
            onAccion: (cAccion: 'PESTANA' | 'DESCARGA') => this.registrarConsulta(cAccion, r)
          }
        });
        const dAbierto = Date.now();
        dialogRef.afterClosed().subscribe(() => {
          window.URL.revokeObjectURL(blobUrl);
          this.registrarConsulta('VISOR', r, Math.round((Date.now() - dAbierto) / 1000));
        });
        // Mientras se lee este, bajar los vecinos para que la flecha abra al instante.
        [conArchivo[i + 1], conArchivo[i - 1]].forEach(v => {
          if (v) { this.pdf$(v).pipe(takeUntil(this.destroy$)).subscribe({ error: () => {} }); }
        });
      },
      error: () => {
        quitarAviso();
        this._utilidadService.mostrarAlerta('No se pudo abrir el documento.', 'Error');
      }
    });
  }

  /**
   * PDFs de la comunidad abierta, por fileId. Bajar uno tarda ~1 s (el back lo trae completo
   * de Drive y no manda cabeceras de caché), así que se guardan los vistos y los precargados.
   * Guardar el observable compartido evita bajar dos veces el que está en camino. Subir un
   * documento nuevo genera otro fileId, así que la caché no sirve versiones viejas; se vacía
   * al cambiar de comunidad para que la memoria no crezca más allá de un expediente.
   */
  private pdfs = new Map<string, Observable<Blob>>();
  private idComunidadPdfs: number | null = null;

  /** URL directa del PDF; el endpoint es anónimo, así que también sirve para abrirlo en otra pestaña. */
  urlDocumento(r: REDABIRevisionRenglonDTO): string {
    return `${environment.endpoint}Documentos/DescargarDocumento/${r.cGoogleDriveFileId}/${encodeURIComponent(r.cNombreArchivo || 'documento.pdf')}`;
  }

  /** "Ver" es un enlace: clic abre el visor; Ctrl/Cmd/Shift+clic o la rueda lo dejan al navegador (pestaña nueva). */
  clicVer(e: MouseEvent, r: REDABIRevisionRenglonDTO): void {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) { this.registrarConsulta('PESTANA', r); return; }
    if (e.button !== 0) { return; }
    e.preventDefault();
    this.verDocumento(r);
  }

  /**
   * Bitácora de consulta (script 52): qué hizo el usuario con el PDF, para comparar lo que revisa
   * contra lo que abre. Sin takeUntil, para que el aviso del visor salga aunque se cierre la pantalla,
   * y sin mensajes: si falla, el revisor no se entera ni se detiene.
   */
  private registrarConsulta(cAccion: 'VISOR' | 'PESTANA' | 'DESCARGA' | 'ZIP_REVISION', r?: REDABIRevisionRenglonDTO, iSegundos?: number): void {
    this._revisionService.ConsultaDocumento({
      cAccion,
      iCveComunidad: this.idComunidadSeleccionada,
      cObjeto: r?.cObjeto ?? null,
      iCveObjeto: r?.iCveObjeto ?? null,
      iCveTipoDocumento: r?.iCveTipoDocumento ?? null,
      iCveDocumento: r?.iCveDocumento ?? null,
      cGoogleDriveFileId: r?.cGoogleDriveFileId ?? null,
      iSegundos: iSegundos ?? null
    }).subscribe({ error: () => {} });
  }

  private pdf$(r: REDABIRevisionRenglonDTO): Observable<Blob> {
    const id = r.cGoogleDriveFileId!;
    let pdf = this.pdfs.get(id);
    if (!pdf) {
      pdf = this.http.get(this.urlDocumento(r), { responseType: 'blob' }).pipe(shareReplay(1));
      this.pdfs.set(id, pdf);
      // Un fallo no se queda guardado: el siguiente intento vuelve a pedirlo.
      pdf.subscribe({ error: () => this.pdfs.delete(id) });
    }
    return pdf;
  }

  /**
   * ZIP con solo los PDF de las tarjetas en revisión (comunidad, presidente y tesorero), no el expediente
   * completo del Rastreo. Se arma en el navegador con los mismos renglones que se ven en pantalla.
   */
  async descargarDocumentosRevision(): Promise<void> {
    const grupos = this.gruposObligatorios
      .map(g => ({ cTitulo: g.cTitulo, renglones: g.renglones.filter(r => !!r.cGoogleDriveFileId) }))
      .filter(g => g.renglones.length > 0);
    if (grupos.length === 0) {
      this._utilidadService.mostrarAlerta('Esta comunidad no tiene documentos en revisión.', 'Atención');
      return;
    }
    const limpiar = (s: string) => s.replace(/[\\/:*?"<>|]/g, '_').trim();
    Swal.fire({ title: 'Preparando documentos...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    try {
      const [{ default: JSZip }, { saveAs }] = await Promise.all([import('jszip'), import('file-saver')]);
      const zip = new JSZip();
      // Un documento ilegible en Drive responde error: se omite y se avisa, sin tirar el ZIP completo.
      const faltantes: string[] = [];
      let agregados: number = 0;
      for (const g of grupos) {
        const carpeta = zip.folder(limpiar(g.cTitulo))!;
        for (const r of g.renglones) {
          const url = `${environment.endpoint}Documentos/DescargarDocumento/${r.cGoogleDriveFileId}/${encodeURIComponent(r.cNombreArchivo || 'documento.pdf')}`;
          try {
            const blob = await this.http.get(url, { responseType: 'blob' }).toPromise();
            carpeta.file(limpiar(`${r.cRenglon || 'Documento'} - ${r.cNombreArchivo || 'documento.pdf'}`), blob!);
            agregados++;
          } catch {
            faltantes.push(`${g.cTitulo}: ${r.cRenglon || r.cNombreArchivo || 'Documento'}`);
          }
        }
      }
      if (agregados === 0) { throw new Error('Sin documentos'); }
      saveAs(await zip.generateAsync({ type: 'blob' }), `REVISION_${limpiar(this.enc?.cClaveComunidad || String(this.idComunidadSeleccionada))}.zip`);
      this.registrarConsulta('ZIP_REVISION');
      Swal.close();
      if (faltantes.length > 0) {
        this._utilidadService.mostrarAlerta(`No se pudieron leer ${faltantes.length} documento(s) y no van en el ZIP: ${faltantes.join('; ')}.`, 'Atención');
      }
    } catch {
      Swal.close();
      this._utilidadService.mostrarAlerta('No se pudieron descargar los documentos.', 'Error');
    }
  }

  /** El técnico resube el PDF observado o sube el Anexo VII firmado (tipo de comunidad 5; el 9 es el sin firmas). */
  subirDocumento(event: any, r: PiezaEditable): void {
    const file: File = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) { return; }
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      this._utilidadService.mostrarAlerta('Solo se permiten archivos PDF.', 'Atención');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this._utilidadService.mostrarAlerta('El archivo pasa de 10 MB.', 'Atención');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('iCveUsuarioRegistro', String(this.idUsuario));
    let url = '';
    if (r.cObjeto === 'PRODUCTOR_DOC') {
      formData.append('iCveProductor', String(r.iCveObjeto));
      formData.append('curp', r.cCURP || '');
      formData.append('iCveTipoDocumento', String(r.iCveTipoDocumento));
      url = `${environment.endpoint}Documentos/SubirDocumento`;
    } else {
      formData.append('iCveComunidad', String(r.iCveObjeto));
      formData.append('claveComunidad', this.enc?.cClaveComunidad || '');
      formData.append('iCveTipoDocumentoComunidad', String(r.iCveTipoDocumento));
      url = `${environment.endpoint}Documentos/SubirDocumentoComunidad`;
    }

    this.procesando = true;
    Swal.fire({ title: 'Subiendo documento...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    this.http.post<any>(url, formData).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.procesando = false;
        Swal.close();
        if (this._utilidadService.hayErrorApi(res, 'Subir documento')) { return; }
        this._utilidadService.mostrarAlerta('Documento subido.', 'Listo');
        this.cargarDetalle();
      },
      error: () => {
        this.procesando = false;
        Swal.close();
        this._utilidadService.mostrarAlerta('Error de red al subir el documento.', 'Error');
      }
    });
  }

  // ==================== ACCIONES DEL TÉCNICO ====================

  enviarCorreccion(): void {
    this._utilidadService.mostrarConfirmacion('¿Enviar lo corregido? Cada corrección regresa a la etapa que la observó.', () => {
      this.procesando = true;
      this._revisionService.EnviarCorreccion(this.idComunidadSeleccionada!).pipe(takeUntil(this.destroy$)).subscribe({
        next: (res) => {
          this.procesando = false;
          if (this._utilidadService.hayErrorApi(res, 'Enviar corrección')) { return; }
          this._utilidadService.MostrarMensajeAccionOK('Corrección enviada');
          this.cargarLista();
          this.cargarDetalle();
        },
        error: () => { this.procesando = false; this._utilidadService.mostrarAlerta('No se pudo enviar.', 'Error'); }
      });
    });
  }

  retirar(): void {
    this._utilidadService.mostrarConfirmacion('¿Retirar la comunidad de revisión? Vuelve a "Aún no entran" y se desbloquea.', () => {
      this.procesando = true;
      this._revisionService.Retirar(this.idComunidadSeleccionada!).pipe(takeUntil(this.destroy$)).subscribe({
        next: (res) => {
          this.procesando = false;
          if (this._utilidadService.hayErrorApi(res, 'Retirar')) { return; }
          this.cargarLista();
          this.cargarDetalle();
        },
        error: () => { this.procesando = false; this._utilidadService.mostrarAlerta('No se pudo retirar.', 'Error'); }
      });
    });
  }

  // ==================== JEFE: ASIGNACIÓN ====================

  /**
   * La bandeja dice si el usuario es jefe: el back responde status:false (50070) si no lo es.
   * Al entrar se pide en silencio; un error ahí solo significa "no es jefe".
   */
  cargarBandeja(silencioso: boolean = false): void {
    this.cargandoBandeja = true;
    this._revisionService.Bandeja().pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.cargandoBandeja = false;
        if (!res.status) {
          if (!silencioso) { this._utilidadService.hayErrorApi(res, 'Bandeja'); }
          return;
        }
        const bandeja: REDABIRevisionBandejaDTO = res.value;
        this.bJefe = true;
        this.bandeja = bandeja.comunidades || [];
        this.revisoresAsignables = bandeja.revisores || [];
        const contar = (f: FiltroBandeja) => this.bandeja.filter(c => this.pasaFiltroBandeja(c, f)).length;
        this.filtrosBandeja.forEach(([f]) => this.conteosBandeja[f] = contar(f));
        this.seleccionBandeja.clear();
        this.filtrarBandeja();
      },
      error: () => {
        this.cargandoBandeja = false;
        if (!silencioso) { this._utilidadService.mostrarAlerta('No se pudo cargar la bandeja.', 'Error'); }
      }
    });
  }

  private pasaFiltroBandeja(c: REDABIRevisionBandejaFilaDTO, f: FiltroBandeja): boolean {
    switch (f) {
      case 'SIN_ASIGNAR': return !c.iCveRevisorAsignado;
      case 'HOY': return c.bLlegoHoy;
      case 'ASIGNADAS': return !!c.iCveRevisorAsignado;
      case 'INACTIVO': return c.bRevisorInactivo;
      default: return true;
    }
  }

  filtrarBandeja(): void {
    const q = this.busquedaBandeja.trim().toLowerCase();
    this.bandejaFiltrada = this.bandeja.filter(c =>
      this.pasaFiltroBandeja(c, this.filtroBandeja)
      && (this.filtroBandejaRevisor === null || c.iCveRevisorAsignado === this.filtroBandejaRevisor)
      && (!q || (c.cClaveComunidad || '').toLowerCase().includes(q) || (c.cNombreComunidad || '').toLowerCase().includes(q)
             || (c.cNombreTecnico || '').toLowerCase().includes(q) || (c.cEntidadFederativa || '').toLowerCase().includes(q)));
    this.paginaBandeja = 1;
    this.paginarBandeja();
  }

  elegirFiltroBandeja(f: FiltroBandeja): void {
    this.filtroBandeja = f;
    this.seleccionBandeja.clear();
    this.filtrarBandeja();
  }

  paginarBandeja(): void {
    this.iTotalPaginasBandeja = Math.max(1, Math.ceil(this.bandejaFiltrada.length / this.iTamPaginaBandeja));
    const inicio = (this.paginaBandeja - 1) * this.iTamPaginaBandeja;
    this.bandejaPagina = this.bandejaFiltrada.slice(inicio, inicio + this.iTamPaginaBandeja);
  }

  cambiarPaginaBandeja(delta: number): void {
    const nueva = this.paginaBandeja + delta;
    if (nueva < 1 || nueva > this.iTotalPaginasBandeja) { return; }
    this.paginaBandeja = nueva;
    this.paginarBandeja();
  }

  /** "Seleccionar todo" toma todo lo filtrado, no solo la página. */
  todasSeleccionadas(): boolean {
    return this.bandejaFiltrada.length > 0 && this.seleccionBandeja.selected.length === this.bandejaFiltrada.length;
  }

  alternarTodas(): void {
    this.todasSeleccionadas()
      ? this.seleccionBandeja.clear()
      : this.seleccionBandeja.select(...this.bandejaFiltrada.map(c => c.iCveComunidad));
  }

  asignarUna(c: REDABIRevisionBandejaFilaDTO): void {
    this.abrirAsignacion([c]);
  }

  asignarSeleccionadas(): void {
    const ids = new Set(this.seleccionBandeja.selected);
    this.abrirAsignacion(this.bandeja.filter(c => ids.has(c.iCveComunidad)));
  }

  /** Mismo flujo que las transferencias (resumen, destino y confirmar), pero el lote va en una sola llamada. */
  abrirAsignacion(comunidades: REDABIRevisionBandejaFilaDTO[]): void {
    if (comunidades.length === 0) { return; }
    if (this.revisoresAsignables.length === 0) {
      this._utilidadService.mostrarAlerta('No hay revisores activos en tu rol.', 'Atención');
      return;
    }
    const esc = escHtml;
    const reasignar = comunidades.filter(c => !!c.iCveRevisorAsignado).length;
    const opciones = this.revisoresAsignables.map(r =>
      `<option value="${r.iCveUsuario}">${esc(r.cNombre)}${r.iCveUsuario === this.idUsuario ? ' (tú)' : ''} · ${r.iPendientes} pendientes</option>`).join('');
    const lista = comunidades.slice(0, 30).map(c =>
      `<li><strong>${esc(c.cClaveComunidad)}</strong> ${esc(c.cNombreComunidad)}${c.cRevisorAsignado ? ' <small>· hoy: ' + esc(c.cRevisorAsignado) + '</small>' : ''}</li>`).join('')
      + (comunidades.length > 30 ? `<li><small>… y ${comunidades.length - 30} más</small></li>` : '');

    Swal.fire({
      title: comunidades.length === 1 ? 'Asignar comunidad' : `Asignar ${comunidades.length} comunidades`,
      width: '600px',
      html: `
        <div style="text-align:left;font-size:13.5px">
          <ul style="max-height:140px;overflow-y:auto;padding-left:18px;margin:0 0 12px">${lista}</ul>
          <label for="swal-revisor" style="font-weight:600;display:block;margin-bottom:4px">Revisor</label>
          <select id="swal-revisor" class="swal2-select" style="width:100%;margin:0">
            <option value="">Elige un revisor</option>${opciones}
          </select>
          ${reasignar > 0 ? `<p style="margin:12px 0 0;color:#8a4b00">${reasignar} ya ${reasignar === 1 ? 'tiene' : 'tienen'} revisor: se reasignan y se borran sus marcas "sin observación" de esta etapa. Las observaciones se quedan.</p>` : ''}
        </div>`,
      showCancelButton: true,
      confirmButtonText: 'Asignar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#611323',
      preConfirm: () => {
        const valor = (document.getElementById('swal-revisor') as HTMLSelectElement)?.value;
        if (!valor) {
          Swal.showValidationMessage('Elige un revisor.');
          return false;
        }
        return Number(valor);
      }
    }).then(resultado => {
      if (resultado.isConfirmed && resultado.value) {
        this.ejecutarAsignacion(resultado.value as number, comunidades.map(c => c.iCveComunidad));
      }
    });
  }

  ejecutarAsignacion(iCveUsuarioDestino: number, comunidades: number[]): void {
    this.procesando = true;
    this._revisionService.AsignarLote(iCveUsuarioDestino, comunidades).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.procesando = false;
        if (this._utilidadService.hayErrorApi(res, 'Asignar')) { return; }
        const r: REDABIRevisionAsignarResultadoDTO = res.value;
        const partes = [`${r.iAsignadas} ${r.iAsignadas === 1 ? 'asignada' : 'asignadas'}`];
        if (r.iReasignadas > 0) { partes.push(`${r.iReasignadas} de ellas reasignadas`); }
        if (r.iSinCambio > 0) { partes.push(`${r.iSinCambio} ya eran de ese revisor`); }
        this._utilidadService.MostrarMensajeAccionOK(partes.join(', '));
        this.recargarTrasAsignar(comunidades);
      },
      error: () => { this.procesando = false; this._utilidadService.mostrarAlerta('No se pudo asignar.', 'Error'); }
    });
  }

  private recargarTrasAsignar(comunidades: number[]): void {
    this.cargarBandeja();
    this.cargarLista(true);
    // El expediente abierto pudo cambiar de revisor: sin recargar seguiría diciendo "Sin asignar".
    if (this.idComunidadSeleccionada && comunidades.includes(this.idComunidadSeleccionada)) { this.cargarDetalle(); }
  }

  // ==================== JEFE: REPARTO ENTRE VARIOS ====================

  /**
   * Reparte la selección entre varios revisores en un solo paso. Ordena por técnico y corta en
   * tramos consecutivos, así las comunidades de un técnico caen juntas (solo se parte un técnico
   * en la frontera entre dos revisores). Dos modos: CARGA iguala lo que cada uno tendrá en total;
   * IGUALES da la misma cantidad a todos sin mirar rezagos.
   */
  repartirSeleccionadas(): void {
    const ids = new Set(this.seleccionBandeja.selected);
    const comunidades = this.bandeja.filter(c => ids.has(c.iCveComunidad)).sort((a, b) =>
      (a.cNombreTecnico || '').localeCompare(b.cNombreTecnico || '') || (a.cClaveComunidad || '').localeCompare(b.cClaveComunidad || ''));
    if (comunidades.length === 0) { return; }
    if (this.revisoresAsignables.length < 2) {
      this._utilidadService.mostrarAlerta('Para repartir hacen falta al menos dos revisores activos en tu rol. Usa "Asignar seleccionadas".', 'Atención');
      return;
    }

    // Lo que el lote ya tenía asignado deja de contar como carga: al repartir se le quita a su revisor.
    const delLote = new Map<number, number>();
    comunidades.forEach(c => { if (c.iCveRevisorAsignado) { delLote.set(c.iCveRevisorAsignado, (delLote.get(c.iCveRevisorAsignado) || 0) + 1); } });
    const revisores = this.revisoresAsignables.map(r => ({
      iCveUsuario: r.iCveUsuario,
      cNombre: r.cNombre,
      iBase: Math.max(0, r.iPendientes - (delLote.get(r.iCveUsuario) || 0))
    }));
    const reasignar = comunidades.filter(c => !!c.iCveRevisorAsignado).length;

    const leerModo = (): ModoReparto =>
      (document.querySelector('input[name="swal-modo"]:checked') as HTMLInputElement)?.value === 'IGUALES' ? 'IGUALES' : 'CARGA';
    const leerMarcados = (): boolean[] =>
      revisores.map((_, i) => (document.getElementById('swal-rev-' + i) as HTMLInputElement)?.checked ?? true);
    const calcular = () => {
      const modo = leerModo();
      const marcados = leerMarcados();
      const activos = revisores.map((r, i) => ({ r, i })).filter(x => marcados[x.i]);
      const cuotas = cuotasReparto(comunidades.length, activos.map(x => modo === 'CARGA' ? x.r.iBase : 0));
      const recibe = revisores.map(() => 0);
      activos.forEach((x, k) => recibe[x.i] = cuotas[k]);
      return { activos, recibe };
    };
    const pintar = () => {
      const { recibe } = calcular();
      revisores.forEach((r, i) => {
        (document.getElementById('swal-recibe-' + i) as HTMLElement).textContent = recibe[i] ? '+' + recibe[i] : '—';
        (document.getElementById('swal-total-' + i) as HTMLElement).textContent = String(r.iBase + recibe[i]);
      });
    };

    const filas = revisores.map((r, i) => `
      <tr>
        <td style="padding:4px 6px"><input type="checkbox" id="swal-rev-${i}" checked style="width:16px;height:16px;accent-color:#611323"></td>
        <td style="padding:4px 6px"><label for="swal-rev-${i}">${escHtml(r.cNombre)}${r.iCveUsuario === this.idUsuario ? ' (tú)' : ''}</label></td>
        <td style="padding:4px 6px;text-align:right">${r.iBase}</td>
        <td style="padding:4px 6px;text-align:right;font-weight:600;color:#611323" id="swal-recibe-${i}"></td>
        <td style="padding:4px 6px;text-align:right" id="swal-total-${i}"></td>
      </tr>`).join('');

    Swal.fire({
      title: `Repartir ${comunidades.length} comunidades`,
      width: '640px',
      html: `
        <div style="text-align:left;font-size:13.5px">
          <fieldset style="border:0;padding:0;margin:0 0 12px">
            <legend style="font-size:13.5px;font-weight:600;margin-bottom:6px">Modo</legend>
            <label style="display:block;margin-bottom:6px"><input type="radio" name="swal-modo" value="CARGA" checked style="accent-color:#611323">
              <strong>Equilibrar carga</strong> · quien tiene más pendientes recibe menos, para que todos queden parejos.</label>
            <label style="display:block"><input type="radio" name="swal-modo" value="IGUALES" style="accent-color:#611323">
              <strong>Partes iguales</strong> · todos reciben lo mismo, sin importar sus pendientes.</label>
          </fieldset>
          <div style="max-height:260px;overflow-y:auto">
            <table style="width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums">
              <thead><tr style="font-size:12px;color:#475569;text-align:left">
                <th></th><th style="padding:4px 6px">Revisor</th><th style="padding:4px 6px;text-align:right">Pendientes</th>
                <th style="padding:4px 6px;text-align:right">Recibe</th><th style="padding:4px 6px;text-align:right">Quedaría</th>
              </tr></thead>
              <tbody>${filas}</tbody>
            </table>
          </div>
          <p style="margin:10px 0 0;color:#64748b;font-size:12.5px">Las comunidades de un mismo técnico se quedan juntas siempre que se pueda.</p>
          ${reasignar > 0 ? `<p style="margin:8px 0 0;color:#8a4b00">${reasignar} ya ${reasignar === 1 ? 'tiene' : 'tienen'} revisor: se reasignan y se borran sus marcas "sin observación" de esta etapa. Las observaciones se quedan.</p>` : ''}
        </div>`,
      showCancelButton: true,
      confirmButtonText: 'Repartir',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#611323',
      didOpen: (popup) => {
        popup.querySelectorAll('input').forEach(el => el.addEventListener('change', pintar));
        pintar();
      },
      preConfirm: () => {
        const { activos, recibe } = calcular();
        if (activos.length === 0) {
          Swal.showValidationMessage('Marca al menos un revisor.');
          return false;
        }
        let inicio = 0;
        return activos
          .map(x => ({ iCveUsuario: x.r.iCveUsuario, comunidades: comunidades.slice(inicio, inicio += recibe[x.i]).map(c => c.iCveComunidad) }))
          .filter(p => p.comunidades.length > 0);
      }
    }).then(resultado => {
      if (resultado.isConfirmed && resultado.value) {
        this.ejecutarReparto(resultado.value as { iCveUsuario: number; comunidades: number[] }[]);
      }
    });
  }

  /**
   * Una llamada a AsignarLote por revisor, en serie. No es atómico: si una falla, las anteriores
   * ya quedaron y las siguientes no se mandan; el mensaje lo dice y lo pendiente sigue en la bandeja.
   */
  ejecutarReparto(plan: { iCveUsuario: number; comunidades: number[] }[]): void {
    this.procesando = true;
    let iRevisores = 0;
    let iAsignadas = 0;
    const todas = plan.flatMap(p => p.comunidades);
    from(plan).pipe(
      concatMap(p => this._revisionService.AsignarLote(p.iCveUsuario, p.comunidades).pipe(map(res => {
        if (!res.status) { throw new Error(res.msg || 'El servidor rechazó la asignación.'); }
        const r: REDABIRevisionAsignarResultadoDTO = res.value;
        return r.iAsignadas + r.iSinCambio;
      }))),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (n) => { iRevisores++; iAsignadas += n; },
      error: (e) => {
        this.procesando = false;
        this._utilidadService.mostrarAlerta(
          `Se repartieron ${iAsignadas} comunidades entre ${iRevisores} de ${plan.length} revisores; las demás siguen como estaban. ${e?.message || 'Error de red.'}`, 'Reparto incompleto');
        this.recargarTrasAsignar(todas);
      },
      complete: () => {
        this.procesando = false;
        this._utilidadService.MostrarMensajeAccionOK(`${iAsignadas} comunidades repartidas entre ${plan.length} revisores`);
        this.recargarTrasAsignar(todas);
      }
    });
  }

  trackByBandeja(_: number, c: REDABIRevisionBandejaFilaDTO): number { return c.iCveComunidad; }

  // ==================== JEFE: SEGUIMIENTO ====================

  elegirVistaJefe(vista: VistaJefe): void {
    this.vistaJefe = vista;
    if (vista === 'SEGUIMIENTO') { this.cargarSeguimiento(); this.cargarCorte(); }
    if (vista === 'ASIGNAR') { this.cargarBandeja(); }
  }

  cargarSeguimiento(): void {
    if (!this.fechaSeguimiento) { return; }
    this.cargandoSeguimiento = true;
    this._revisionService.Seguimiento(this.fechaSeguimiento).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.cargandoSeguimiento = false;
        if (this._utilidadService.hayErrorApi(res, 'Seguimiento')) { return; }
        this.seguimiento = res.value || [];
        this.totalSeguimiento = this.seguimiento.reduce((t, r) => ({
          iPendientes: t.iPendientes + (r.iPendientes || 0),
          iAvanzaron: t.iAvanzaron + (r.iAvanzaron || 0),
          iObservadas: t.iObservadas + (r.iObservadas || 0)
        }), { iPendientes: 0, iAvanzaron: 0, iObservadas: 0 });
      },
      error: () => {
        this.cargandoSeguimiento = false;
        this._utilidadService.mostrarAlerta('No se pudo cargar el seguimiento.', 'Error');
      }
    });
  }

  /** En silencio: un error solo significa que el back o el script del corte aún no están arriba. */
  cargarCorte(): void {
    this._revisionService.Corte().pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => { res?.status ? this.aplicarCorte(res.value) : this.corte = null; },
      error: () => { this.corte = null; }
    });
  }

  private aplicarCorte(c: REDABIRevisionCorteDTO): void {
    this.corte = c;
    this.cHoraCorte = c.cHora;
    const siguiente = new Date(c.dDia);
    siguiente.setDate(siguiente.getDate() + 1);
    this.cDiaSiguienteCorte = siguiente.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  /** Mueve la hora del corte de hoy para toda la etapa; más tarde que la actual reabre el día. */
  guardarHoraCorte(): void {
    if (!/^\d{2}:\d{2}$/.test(this.cHoraCorte || '')) {
      this._utilidadService.mostrarAlerta('Escribe la hora del corte como HH:mm.', 'Atención');
      return;
    }
    this.guardarCorte(this.cHoraCorte, `Corte de hoy a las ${this.cHoraCorte}`);
  }

  cerrarCorteAhora(): void {
    this._utilidadService.mostrarConfirmacion(
      'Se cierra el día para toda la etapa. Lo que se apruebe u observe desde ahora cuenta para mañana.',
      () => this.guardarCorte(null, 'Corte cerrado'));
  }

  private guardarCorte(cHora: string | null, mensajeOk: string): void {
    this.guardandoCorte = true;
    this._revisionService.GuardarCorte(cHora).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.guardandoCorte = false;
        if (this._utilidadService.hayErrorApi(res, 'Corte')) { return; }
        this.aplicarCorte(res.value);
        this._utilidadService.MostrarMensajeAccionOK(mensajeOk);
        this.cargarSeguimiento();
      },
      error: () => {
        this.guardandoCorte = false;
        this._utilidadService.mostrarAlerta('No se pudo guardar el corte.', 'Error');
      }
    });
  }

  /** Clic en un revisor: su lista en Revisiones. */
  verComunidadesDe(r: REDABIRevisionSeguimientoDTO): void {
    this.filtroRevisor = r.iCveUsuario;
    this.vistaJefe = 'REVISAR';
    this.buscar();
  }

  trackBySeguimiento(_: number, r: REDABIRevisionSeguimientoDTO): number { return r.iCveUsuario; }

  irAEditarComunidad(): void {
    this.router.navigate(['/pages/REDABI_RegistroComunidad'], { queryParams: { id: this.idComunidadSeleccionada } });
  }

  /**
   * Abre la edición del productor ahí mismo, sin pasar por Editar Comunidad. El diálogo pide
   * el renglón completo de la lista, no solo el id; los bloqueos de revisión los resuelve él.
   */
  corregirDatosProductor(o: { iCveObjeto: number }): void {
    const idComunidad = this.idComunidadSeleccionada;
    if (!idComunidad) return;
    this.procesando = true;
    this._productorService.lista(undefined, idComunidad).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.procesando = false;
        const productor = res.status && Array.isArray(res.value) ? res.value.find((p: any) => p.iCveProductor === o.iCveObjeto) : null;
        // La lista solo trae activos: un titular dado de baja sigue asignado pero ya no se edita aquí.
        if (!productor) {
          this._utilidadService.mostrarAlerta('Ese titular ya no es productor activo de la comunidad (está dado de baja). '
            + 'Asigna otro titular desde "Cambiar titular" o reincorpóralo en Editar Comunidad.', 'Atención');
          return;
        }
        this.dialog.open(RedabiProductorDialogComponent, {
          disableClose: true,
          width: '90vw',
          maxWidth: '95vw',
          data: { iCveComunidad: idComunidad, cNombreComunidad: this.enc?.cNombreComunidad, productor }
        }).afterClosed().pipe(takeUntil(this.destroy$)).subscribe(r => {
          if (r === 'true' || r === true) { this.cargarDetalle(); }
        });
      },
      error: () => { this.procesando = false; this._utilidadService.mostrarAlerta('No se pudo cargar el productor.', 'Error'); }
    });
  }

  // ==================== APERTURAS PARA EDICIÓN ====================

  /** Sin el script 30 el endpoint responde status:false: la sección simplemente no aparece. */
  cargarAperturas(id: number): void {
    this._revisionService.Aperturas(id).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        if (id !== this.idComunidadSeleccionada) { return; }
        this.armarAperturas(res.status ? res.value : null);
      },
      error: () => this.armarAperturas(null)
    });
  }

  armarAperturas(datos: REDABIRevisionAperturasDTO | null): void {
    this.aperturas = datos;
    this.bloqueAbriendo = null;
    const bloques = datos?.bloques || [];
    const abiertos = new Set(bloques.filter(b => b.iCveAperturaVigente).map(b => b.cBloque));
    this.iBloquesAbiertos = abiertos.size;
    this.bloquesVisibles = datos?.encabezado?.bPuedeAbrir ? bloques : bloques.filter(b => b.iCveAperturaVigente);

    this.piezasPorBloque = {};
    (datos?.piezas || []).forEach(p => (this.piezasPorBloque[p.cBloque] = this.piezasPorBloque[p.cBloque] || []).push(p));
    this.clavesAbiertas = new Set((datos?.piezas || []).filter(p => abiertos.has(p.cBloque)).map(p => this.claveRenglon(p)));

    // Historial por renglón: los que cambiaron con su antes y después; los demás en una línea.
    this.renglonesPorApertura = {};
    (datos?.historial || []).forEach(a => {
      const rs = (datos?.renglones || []).filter(r => r.iCveApertura === a.iCveApertura);
      this.renglonesPorApertura[a.iCveApertura] = {
        cambiaron: rs.filter(r => r.bCambio),
        cSinCambio: a.bVigente ? '' : rs.filter(r => r.bCambio === false).map(r => this.nombreRenglon(r)).join(', ')
      };
    });

    if (this.idComunidadAperturas !== this.idComunidadSeleccionada) {
      this.idComunidadAperturas = this.idComunidadSeleccionada;
      this.verAperturas = !!datos?.encabezado?.bPuedeTerminar && abiertos.size > 0;
      this.verHistorialAperturas = false;
    }
  }

  get hayAperturas(): boolean {
    return !!this.aperturas && (this.bloquesVisibles.length > 0 || this.aperturas.historial.length > 0);
  }

  nombreRenglon(r: { cPuesto?: string; cPieza?: string; cProductor?: string | null }): string {
    const puesto = NOMBRE_PUESTO[r.cPuesto || ''];
    return (puesto ? puesto + ' · ' : '') + (r.cPieza || '') + (r.cProductor ? ' · ' + r.cProductor : '');
  }

  /** "3 observaciones · 1 abierta" para la tarjeta de la lista. */
  textoConteo(iTotal: number, iAbiertas: number, cSingular: string, cPlural: string): string {
    return iTotal + ' ' + (iTotal === 1 ? cSingular : cPlural) + (iAbiertas > 0 ? ' · ' + iAbiertas + (iAbiertas === 1 ? ' abierta' : ' abiertas') : '');
  }

  abrirCapturaApertura(b: REDABIRevisionAperturaBloqueDTO): void {
    this.bloqueAbriendo = b.cBloque;
    this.motivoApertura = '';
    this.diasApertura = 7;
  }

  guardarApertura(b: REDABIRevisionAperturaBloqueDTO): void {
    const cMotivo = this.motivoApertura.trim();
    if (!cMotivo || !this.idComunidadSeleccionada) { return; }
    this.procesando = true;
    this._revisionService.AbrirApertura(this.idComunidadSeleccionada, b.cBloque, this.diasApertura, cMotivo)
      .pipe(takeUntil(this.destroy$)).subscribe({
        next: (res) => {
          this.procesando = false;
          if (this._utilidadService.hayErrorApi(res, 'Abrir para edición')) { return; }
          this._utilidadService.MostrarMensajeAccionOK('Bloque abierto para el técnico');
          this.cargarLista(true);
          this.cargarDetalle();
        },
        error: () => { this.procesando = false; this._utilidadService.mostrarAlerta('No se pudo abrir el bloque.', 'Error'); }
      });
  }

  cerrarApertura(b: REDABIRevisionAperturaBloqueDTO): void {
    if (!b.iCveAperturaVigente) { return; }
    const texto = this.aperturas?.encabezado?.bPuedeTerminar
      ? '¿Terminaste con ' + b.cTitulo + '? Se vuelve a bloquear.'
      : '¿Cerrar ' + b.cTitulo + '? El técnico ya no podrá editarlo.';
    this._utilidadService.mostrarConfirmacion(texto, () => {
      this.procesando = true;
      this._revisionService.CerrarApertura(b.iCveAperturaVigente!).pipe(takeUntil(this.destroy$)).subscribe({
        next: (res) => {
          this.procesando = false;
          if (this._utilidadService.hayErrorApi(res, 'Cerrar apertura')) { return; }
          this.cargarLista(true);
          this.cargarDetalle();
        },
        error: () => { this.procesando = false; this._utilidadService.mostrarAlerta('No se pudo cerrar la apertura.', 'Error'); }
      });
    });
  }

  trackByBloque(_: number, b: REDABIRevisionAperturaBloqueDTO): string { return b.cBloque; }
  trackByPieza = (_: number, p: REDABIRevisionAperturaPiezaDTO): string => this.claveRenglon(p);
  trackByApertura(_: number, a: REDABIRevisionAperturaHistorialDTO): number { return a.iCveApertura; }

  // ==================== REPORTE ====================

  /** Excel con una hoja por lista del back; las llaves de cada fila ya son los encabezados. */
  descargarReporte(): void {
    this.procesando = true;
    this._revisionService.Reporte().pipe(takeUntil(this.destroy$)).subscribe({
      next: async (res) => {
        if (this._utilidadService.hayErrorApi(res, 'Reporte')) { this.procesando = false; return; }
        const hojas: [string, any[]][] = [
          ['Seguimiento', res.value?.seguimiento || []],
          ['Observaciones', res.value?.observaciones || []],
          ['Desempeño', res.value?.desempeno || []]
        ];
        if (!hojas.some(([, filas]) => filas.length)) {
          this.procesando = false;
          this._utilidadService.mostrarAlerta('No hay datos para el reporte.', 'Atención');
          return;
        }
        try {
          const XLSX = await import('xlsx');
          const libro = XLSX.utils.book_new();
          const esFecha = /^\d{4}-\d{2}-\d{2}T00:00:00$/;
          for (const [nombre, filas] of hojas) {
            if (!filas.length) { continue; }
            // Las fechas llegan como texto ISO; como Date, Excel las ordena y filtra como fecha.
            const datos = filas.map(f => {
              const fila: any = {};
              Object.keys(f).forEach(k => { fila[k] = typeof f[k] === 'string' && esFecha.test(f[k]) ? new Date(f[k]) : f[k]; });
              return fila;
            });
            const hoja = XLSX.utils.json_to_sheet(datos, { cellDates: true, dateNF: 'dd/mm/yyyy' });
            hoja['!cols'] = Object.keys(filas[0]).map(k => ({ wch: Math.min(45, Math.max(k.length, 10)) }));
            hoja['!autofilter'] = { ref: hoja['!ref'] as string };
            XLSX.utils.book_append_sheet(libro, hoja, nombre);
          }
          XLSX.writeFile(libro, `Primera_Revision_${new Date().toISOString().slice(0, 10)}.xlsx`);
        } catch {
          this._utilidadService.mostrarAlerta('No se pudo generar el Excel.', 'Error');
        }
        this.procesando = false;
      },
      error: () => { this.procesando = false; this._utilidadService.mostrarAlerta('No se pudo generar el reporte.', 'Error'); }
    });
  }
}
