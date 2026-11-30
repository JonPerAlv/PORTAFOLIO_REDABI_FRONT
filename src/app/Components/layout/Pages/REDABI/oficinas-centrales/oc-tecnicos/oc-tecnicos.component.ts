import { Component, OnDestroy, OnInit } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';
import { debounceTime, distinctUntilChanged, forkJoin, Subject, takeUntil } from 'rxjs';
import { OficinasCentralesService } from 'src/app/Services/oficinas-centrales.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import {
  REDABI_OCGrupoAvance, REDABI_OCNivelActividad, REDABI_OCTecnicoDTO, REDABI_OCTecnicosDistribucionDTO
} from 'src/app/Interfaces/REDABI-oficinas-centrales-dto';
import { Nivel, NIVELES, Umbrales, numero } from '../oc-comun';

interface Tramo<T> { valor: T; etiqueta: string; cuenta: string; peso: number; nivel: Nivel; activo: boolean; }
interface Fila {
  iCveTecnico: number; iCveEntidadFederativa: number; cTecnico: string; cEstado: string; comunidades: string;
  listas: string; nListas: Nivel; padron: string; falta: string; actividad: string; nActividad: Nivel;
}

const AVANCE: { valor: REDABI_OCGrupoAvance; etiqueta: string; nivel: Nivel }[] = [
  { valor: 'SinListas', etiqueta: 'Sin listas', nivel: 'guinda' },
  { valor: 'MenosMitad', etiqueta: 'Menos de la mitad', nivel: 'ambar' },
  { valor: 'MitadOMas', etiqueta: 'La mitad o más', nivel: 'verde' },
  { valor: 'Todas', etiqueta: 'Todas listas', nivel: 'verde' }
];
const ACTIVIDAD: Record<REDABI_OCNivelActividad, Nivel> = { Verde: 'verde', Ambar: 'ambar', Guinda: 'guinda' };

/**
 * Desempeño de técnicos: barras de Avance y Actividad que filtran combinadas (uno de cada una), búsqueda y
 * tabla paginada del lado del servidor. Las cuentas de cada barra respetan el filtro de la otra; salen de
 * la distribución, que no depende de la búsqueda.
 */
@Component({
  selector: 'app-oc-tecnicos',
  templateUrl: './oc-tecnicos.component.html',
  styleUrls: ['./oc-tecnicos.component.css'],
  standalone: false
})
export class OcTecnicosComponent implements OnInit, OnDestroy {
  estado: number | null = null;
  conRastreo: boolean = false;

  cargandoTabla: boolean = true;
  totalFiltrado: string = '';
  barraAvance: Tramo<REDABI_OCGrupoAvance>[] = [];
  barraActividad: Tramo<REDABI_OCNivelActividad>[] = [];
  filtroAvance: REDABI_OCGrupoAvance | null = null;
  filtroActividad: REDABI_OCNivelActividad | null = null;

  busqueda: string = '';
  filas: Fila[] = [];
  iTotal: number = 0;
  pagina: number = 1;
  tamPagina: number = 50;

  private distribucion: REDABI_OCTecnicosDistribucionDTO[] = [];
  private umbrales: Umbrales = new Umbrales([]);
  private busqueda$ = new Subject<string>();
  private destroy$ = new Subject<void>();
  private destroyTabla$ = new Subject<void>();

  constructor(
    private _ocService: OficinasCentralesService,
    private _utilidadServicio: UtilidadService
  ) { }

  ngOnInit(): void {
    const p = this._utilidadServicio.obtenerPermisoDePagina('REDABI_RastreoDocumental');
    this.conRastreo = !!(p && (p.bAcceso || p.bConsulta));
    this.busqueda$.pipe(debounceTime(400), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe(() => { this.pagina = 1; this.cargarTabla(); });
  }

  ngOnDestroy(): void {
    this.destroyTabla$.next();
    this.destroyTabla$.complete();
    this.destroy$.next();
    this.destroy$.complete();
  }

  alCambiarEstado(iCve: number | null): void {
    this.estado = iCve;
    this.pagina = 1;
    this.cargar();
  }

  alActualizar(): void { this.cargar(); }

  buscar(texto: string): void { this.busqueda$.next(texto.trim()); }

  elegirAvance(v: REDABI_OCGrupoAvance): void {
    this.filtroAvance = this.filtroAvance === v ? null : v;
    this.alFiltrar();
  }

  elegirActividad(v: REDABI_OCNivelActividad): void {
    this.filtroActividad = this.filtroActividad === v ? null : v;
    this.alFiltrar();
  }

  cambiarPagina(ev: PageEvent): void {
    this.pagina = ev.pageIndex + 1;
    this.tamPagina = ev.pageSize;
    this.cargarTabla();
  }

  private alFiltrar(): void {
    this.pagina = 1;
    this.armarBarras();
    this.cargarTabla();
  }

  private cargar(): void {
    forkJoin([this._ocService.TecnicosDistribucion(this.estado), this._ocService.Config()])
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: ([distribucion, config]) => {
          if (!this._utilidadServicio.hayErrorApi(config, 'Umbrales')) this.umbrales = new Umbrales(config.value);
          this.distribucion = this._utilidadServicio.hayErrorApi(distribucion, 'Distribución de técnicos') ? [] : (distribucion.value || []);
          this.armarBarras();
        },
        error: () => this._utilidadServicio.mostrarAlerta('No se pudo cargar la distribución de técnicos.', 'Error')
      });
    this.cargarTabla();
  }

  private cargarTabla(): void {
    this.destroyTabla$.next();
    this.cargandoTabla = true;
    this._ocService.Tecnicos(this.estado, this.pagina, this.tamPagina, this.busqueda.trim(), this.filtroAvance, this.filtroActividad)
      .pipe(takeUntil(this.destroyTabla$), takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          this.cargandoTabla = false;
          if (this._utilidadServicio.hayErrorApi(res, 'Técnicos')) { this.filas = []; this.iTotal = 0; return; }
          this.iTotal = res.value?.iTotal || 0;
          this.filas = (res.value?.filas || []).map((t: REDABI_OCTecnicoDTO) => this.armarFila(t));
        },
        error: () => {
          this.cargandoTabla = false;
          this._utilidadServicio.mostrarAlerta('No se pudo cargar la lista de técnicos.', 'Error');
        }
      });
  }

  // ==================== ARMADO ====================

  private armarBarras(): void {
    const d = this.distribucion;
    const suma = (f: (x: REDABI_OCTecnicosDistribucionDTO) => boolean) => d.filter(f).reduce((s, x) => s + x.iTecnicos, 0);
    this.barraAvance = AVANCE.map(a => {
      const n = suma(x => x.cGrupoAvance === a.valor && (!this.filtroActividad || x.cNivelActividad === this.filtroActividad));
      return { valor: a.valor, etiqueta: a.etiqueta, cuenta: numero(n), peso: n, nivel: a.nivel, activo: this.filtroAvance === a.valor };
    });
    const verde = this.umbrales.v('ActividadVerde'), ambar = this.umbrales.v('ActividadAmbar');
    const etiquetas: Record<REDABI_OCNivelActividad, string> = {
      Verde: `Activos (hasta ${verde} días)`, Ambar: `${verde + 1} a ${ambar} días`, Guinda: `Más de ${ambar} o sin actividad`
    };
    this.barraActividad = (Object.keys(ACTIVIDAD) as REDABI_OCNivelActividad[]).map(v => {
      const n = suma(x => x.cNivelActividad === v && (!this.filtroAvance || x.cGrupoAvance === this.filtroAvance));
      return { valor: v, etiqueta: etiquetas[v], cuenta: numero(n), peso: n, nivel: ACTIVIDAD[v], activo: this.filtroActividad === v };
    });
    this.totalFiltrado = numero(suma(x => (!this.filtroAvance || x.cGrupoAvance === this.filtroAvance)
      && (!this.filtroActividad || x.cNivelActividad === this.filtroActividad)));
  }

  private armarFila(t: REDABI_OCTecnicoDTO): Fila {
    const faltas = [
      { nombre: 'Titulares', n: t.iTitularesNoListos },
      { nombre: 'Padrón bajo la meta', n: t.iPadronBajoMeta },
      { nombre: 'Solo Anexo VII', n: t.iSoloFaltaAnexoVII },
      { nombre: 'Anexo V', n: t.iSinAnexoV }
    ].sort((a, b) => b.n - a.n);
    const d = t.iDiasSinActividad;
    return {
      iCveTecnico: t.iCveTecnico, iCveEntidadFederativa: t.iCveEntidadFederativa, cTecnico: t.cTecnico, cEstado: t.cEstado,
      comunidades: numero(t.iComunidades),
      listas: `${numero(t.iListas)} (${t.iPctListas} %)`, nListas: this.umbrales.listas(t.iPctListas),
      padron: `${numero(t.iPadronSader)} de ${numero(t.iProductores)}`,
      falta: t.iListas >= t.iComunidades ? 'Nada: todas listas' : faltas[0].n ? `${faltas[0].nombre} (${numero(faltas[0].n)})` : '—',
      actividad: d === null ? 'Sin actividad' : d === 0 ? 'Hoy' : d === 1 ? 'Ayer' : `Hace ${numero(d)} días`,
      nActividad: ACTIVIDAD[t.cNivelActividad] || 'guinda'
    };
  }

  colorTramo(t: Tramo<unknown>): string { return NIVELES[t.nivel].fondo; }
  textoTramo(t: Tramo<unknown>): string { return NIVELES[t.nivel].texto; }

  trackPorValor(_: number, t: Tramo<unknown>): unknown { return t.valor; }
  trackPorTecnico(_: number, f: Fila): string { return `${f.iCveTecnico}-${f.iCveEntidadFederativa}`; }
}
