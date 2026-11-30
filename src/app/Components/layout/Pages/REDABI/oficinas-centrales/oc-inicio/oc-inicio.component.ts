import { Component, OnDestroy, OnInit } from '@angular/core';
import { forkJoin, Subject, takeUntil } from 'rxjs';
import { OficinasCentralesService } from 'src/app/Services/oficinas-centrales.service';
import { NotificacionesService } from 'src/app/Services/notificaciones.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import {
  REDABI_OCResumenDTO, REDABI_OCRevisionEtapaDTO, REDABI_OCTendenciaDTO
} from 'src/app/Interfaces/REDABI-oficinas-centrales-dto';
import {
  Nivel, NIVELES, Umbrales, numero, pctListas, pctPadron, pctTecSinListas, pctTexto, pesoNivel, porcentaje, textoCorte
} from '../oc-comun';

type Indicador = 'listas' | 'padron';

interface Kpi { etiqueta: string; valor: string; nota: string; }
interface Atajo { ruta: string; icono: string; etiqueta: string; }
interface Dato { etiqueta: string; valor: string; }
interface FilaEstado {
  iCve: number; cEstado: string; com: string; meta: string; pctMeta: string; listas: string;
  pctListas: string; nListas: Nivel; pctPadron: string; nPadron: Nivel;
  tecSin: string; tec: string; pctTecSin: string; nTecSin: Nivel; enRevision: string;
  dPctListas: number; // para ordenar de más rezagado a más avanzado
}
interface FilaFicha { etiqueta: string; valor: string; nota: string; nivel: Nivel | null; }
interface Bloque { titulo: string; filas: FilaFicha[]; }
interface Rango { nivel: Nivel; texto: string; }

const DIAS_SERIE = 30;

/**
 * Inicio de Oficinas Centrales: bienvenida, cinco cifras del alcance, avance por estado, mapa con
 * semáforo y la ficha del estado que se toque (empieza en el país). Todo sale del corte diario; las
 * revisiones son en vivo. Un usuario con estado ve solo el suyo: la tabla tiene una fila y la ficha
 * no ofrece volver al país.
 */
@Component({
  selector: 'app-oc-inicio',
  templateUrl: './oc-inicio.component.html',
  styleUrls: ['./oc-inicio.component.css'],
  standalone: false
})
export class OcInicioComponent implements OnInit, OnDestroy {
  saludo: string = '';
  nombre: string = '';
  sesion: Dato[] = [];
  atajos: Atajo[] = [];

  cargando: boolean = true;
  error: boolean = false;

  kpis: Kpi[] = [];
  filas: FilaEstado[] = [];
  textoUmbrales: string = '';
  leyenda: Nivel[] = ['verde', 'ambar', 'guinda'];

  indicador: Indicador = 'listas';
  colores: Record<number, [string, string]> = {};
  rangos: Rango[] = [];

  fijo: boolean = false;
  sel: number | null = null;   // estado de la ficha; null = todo el país
  nombreSel: string = '';
  fichaTitulo: string = '';
  fichaCorte: string = '';
  bloques: Bloque[] = [];
  ritmo: string = '';
  nRitmo: Nivel | null = null;
  textoDias: string = '';
  revisiones: string = '';
  linea: string = '';
  area: string = '';
  ariaSerie: string = '';

  readonly descargas = [
    { icono: 'map', titulo: 'Resumen por estado', nota: 'Una hoja por estado, como la ficha' },
    { icono: 'engineering', titulo: 'Avance por técnico', nota: 'Comunidades, listas y qué falta' },
    { icono: 'groups', titulo: 'Detalle por comunidad', nota: 'Requisitos y titulares' },
    { icono: 'badge', titulo: 'Padrón SADER', nota: 'Productores que cumplen el padrón' }
  ];

  private resumen: REDABI_OCResumenDTO[] = [];
  private etapas: REDABI_OCRevisionEtapaDTO[] = [];
  private umbrales: Umbrales = new Umbrales([]);
  private destroy$ = new Subject<void>();
  private destroyFicha$ = new Subject<void>();

  constructor(
    private _ocService: OficinasCentralesService,
    private _notificacionesService: NotificacionesService,
    private _utilidadServicio: UtilidadService
  ) { }

  ngOnInit(): void {
    const usuario = this._utilidadServicio.obtenerSesionUsuarioStorage();
    this.ponerNombre(usuario);
    if (!usuario?.cNombrePersona && usuario?.iCveUsuario) {
      this._utilidadServicio.detalleUsuario(usuario.iCveUsuario)
        .pipe(takeUntil(this.destroy$))
        .subscribe((res: any) => { if (res?.status && res.value?.cNombrePersona) this.ponerNombre(res.value); });
    }
    const h = new Date().getHours();
    this.saludo = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
    this.atajos = [
      { ruta: 'REDABI_OCCuellosBotella', icono: 'filter_alt', etiqueta: 'Cuellos de botella' },
      { ruta: 'REDABI_OCTecnicos', icono: 'engineering', etiqueta: 'Técnicos' },
      { ruta: 'REDABI_RastreoDocumental', icono: 'find_in_page', etiqueta: 'Rastreo Documental' },
      { ruta: 'REDABI_Revisiones', icono: 'fact_check', etiqueta: 'Revisiones' }
    ].filter(a => {
      const p = this._utilidadServicio.obtenerPermisoDePagina(a.ruta);
      return p && (p.bAcceso || p.bConsulta);
    });
    this.cargar();
  }

  ngOnDestroy(): void {
    this.destroyFicha$.next();
    this.destroyFicha$.complete();
    this.destroy$.next();
    this.destroy$.complete();
  }

  // Misma fuente que la barra superior, en tipo título.
  private ponerNombre(usuario: any): void {
    let completo: string = usuario?.cNombrePersona || usuario?.cNombreCompleto
      || `${usuario?.cNombre || ''} ${usuario?.cPrimerApellido || ''} ${usuario?.cSegundoApellido || ''}`.trim();
    if (!completo || completo.includes('@')) completo = usuario?.cUsuario?.includes('@') ? '' : (usuario?.cUsuario || '');
    this.nombre = completo.toLocaleLowerCase('es-MX').replace(/(^|\s)\S/g, c => c.toLocaleUpperCase('es-MX'));
  }

  cargar(): void {
    this.cargando = true;
    this.error = false;
    forkJoin([this._ocService.Resumen(), this._ocService.Config(), this._ocService.RevisionesEtapas()])
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: ([resumen, config, etapas]) => {
          this.cargando = false;
          if (this._utilidadServicio.hayErrorApi(resumen, 'Resumen')
            || this._utilidadServicio.hayErrorApi(config, 'Umbrales')) { this.error = true; return; }
          this.resumen = resumen.value || [];
          this.umbrales = new Umbrales(config.value);
          this.etapas = this._utilidadServicio.hayErrorApi(etapas, 'Revisiones') ? [] : (etapas.value || []);
          this.armar();
        },
        error: () => { this.cargando = false; this.error = true; }
      });
  }

  abrirAvisos(): void { this._notificacionesService.abrirCampana$.next(); }

  elegirIndicador(i: Indicador): void {
    this.indicador = i;
    this.pintarMapa();
  }

  elegirEstado(iCve: number | null): void {
    if (this.fijo) return;
    this.sel = iCve;
    this.armarFicha();
  }

  // ==================== ARMADO ====================

  private get principal(): REDABI_OCResumenDTO | undefined {
    return this.resumen.find(r => r.iCveEntidadFederativa === 0) || this.resumen[0];
  }

  private get estados(): REDABI_OCResumenDTO[] {
    return this.resumen.filter(r => r.iCveEntidadFederativa !== 0);
  }

  private armar(): void {
    const p = this.principal;
    if (!p) { this.error = true; return; }
    const estados = this.estados;
    this.fijo = !this.resumen.some(r => r.iCveEntidadFederativa === 0);
    if (this.fijo) this.sel = estados[0]?.iCveEntidadFederativa ?? null;
    else if (this.sel !== null && !estados.some(e => e.iCveEntidadFederativa === this.sel)) this.sel = null;

    this.sesion = [
      { etiqueta: 'COBERTURA DE LA SESIÓN', valor: this.fijo ? p.cEstado : `Nacional — ${estados.length} estados del programa` },
      { etiqueta: 'ROL INSTITUCIONAL', valor: 'Oficinas Centrales' },
      { etiqueta: 'CIFRAS', valor: textoCorte(p.dCalculo) }
    ];

    this.kpis = [
      { etiqueta: 'Comunidades registradas', valor: numero(p.iComunidades),
        nota: p.iMeta ? `${pctTexto(porcentaje(p.iComunidades, p.iMeta))} de la meta (${numero(p.iMeta)})` : '' },
      { etiqueta: 'Productores activos', valor: numero(p.iProductores), nota: 'en comunidades activas' },
      { etiqueta: 'Padrón SADER', valor: numero(p.iPadronSader), nota: `${pctTexto(pctPadron(p))} de los activos` },
      { etiqueta: 'Comunidades listas para tarjeta', valor: numero(p.iListas),
        nota: `${pctTexto(pctListas(p))} de la meta` + (p.iRitmo7 !== null ? ` · +${numero(p.iRitmo7)} en 7 días` : '') },
      { etiqueta: 'Productores en comunidades listas', valor: numero(p.iProductoresEnListas),
        nota: `${pctTexto(porcentaje(p.iProductoresEnListas, p.iProductores))} de los activos` }
    ];

    const u = this.umbrales;
    this.filas = estados.map(e => {
      const pl = pctListas(e), pp = pctPadron(e), pt = pctTecSinListas(e);
      return {
        iCve: e.iCveEntidadFederativa, cEstado: e.cEstado, com: numero(e.iComunidades), meta: numero(e.iMeta),
        pctMeta: e.iMeta ? pctTexto(porcentaje(e.iComunidades, e.iMeta)) : '—', listas: numero(e.iListas),
        pctListas: pctTexto(pl), nListas: u.listas(pl), pctPadron: pctTexto(pp), nPadron: u.padron(pp),
        tecSin: numero(e.iTecnicosSinListas), tec: numero(e.iTecnicos), pctTecSin: pctTexto(pt), nTecSin: u.tecSinListas(pt),
        enRevision: numero(e.iEnRevision), dPctListas: pl
      };
    }).sort((a, b) => this.peor(b) - this.peor(a) || a.dPctListas - b.dPctListas);

    this.textoUmbrales = `Umbrales: listas ${u.v('ListasVerde')} % / ${u.v('ListasAmbar')} % de la meta, `
      + `padrón ${u.v('PadronVerde')} % / ${u.v('PadronAmbar')} %, técnicos sin listas ${u.v('TecSinListasVerde')} % / ${u.v('TecSinListasAmbar')} %.`;

    this.pintarMapa();
    this.armarFicha();
  }

  private peor(f: FilaEstado): number {
    return Math.max(pesoNivel(f.nListas), pesoNivel(f.nPadron), pesoNivel(f.nTecSin));
  }

  private pintarMapa(): void {
    const u = this.umbrales;
    const listas = this.indicador === 'listas';
    this.colores = {};
    for (const e of this.estados) {
      const n = listas ? u.listas(pctListas(e)) : u.padron(pctPadron(e));
      this.colores[e.iCveEntidadFederativa] = [NIVELES[n].mapa, NIVELES[n].mapaTexto];
    }
    const verde = u.v(listas ? 'ListasVerde' : 'PadronVerde'), ambar = u.v(listas ? 'ListasAmbar' : 'PadronAmbar');
    this.rangos = [
      { nivel: 'verde', texto: `${verde} % o más` },
      { nivel: 'ambar', texto: `${ambar} a ${verde - 1} %` },
      { nivel: 'guinda', texto: `Menos de ${ambar} %` }
    ];
  }

  private armarFicha(): void {
    const f = this.resumen.find(r => r.iCveEntidadFederativa === (this.sel ?? 0)) || this.principal;
    if (!f) return;
    const u = this.umbrales;
    const nacional = f.iCveEntidadFederativa === 0;
    this.nombreSel = nacional ? 'todo el país' : f.cEstado;
    this.fichaTitulo = `${nacional ? 'Nacional' : f.cEstado} · Resumen de lo registrado en REDMAÍZ`;
    this.fichaCorte = textoCorte(f.dCalculo);
    const conVII = f.iListas + f.iSoloFaltaAnexoVII;
    const pl = pctListas(f), pp = pctPadron(f), pt = pctTecSinListas(f);
    this.bloques = [
      { titulo: 'Avance', filas: [
        { etiqueta: 'Comunidades milperas registradas', valor: numero(f.iComunidades), nivel: null,
          nota: f.iMeta ? `${pctTexto(porcentaje(f.iComunidades, f.iMeta))} de la meta (${numero(f.iMeta)})` : '' },
        { etiqueta: 'Productores activos', valor: numero(f.iProductores), nota: '', nivel: null },
        { etiqueta: 'Productores en padrón SADER', valor: numero(f.iPadronSader), nota: `${pctTexto(pp)} de los activos`, nivel: u.padron(pp) },
        { etiqueta: 'Comunidades listas para trámite de tarjeta', valor: numero(f.iListas), nota: `${pctTexto(pl)} de la meta`, nivel: u.listas(pl) },
        { etiqueta: 'Productores en comunidades listas', valor: numero(f.iProductoresEnListas), nota: '', nivel: null }
      ] },
      { titulo: 'Qué falta en las comunidades no listas', filas: [
        { etiqueta: 'Solo les falta el Anexo VII', valor: numero(f.iSoloFaltaAnexoVII), nivel: null,
          nota: `con él, ${numero(conVII)} listas (${pctTexto(porcentaje(conVII, f.iMeta || f.iComunidades))} de la meta)` },
        { etiqueta: 'Comunidades sin Anexo VII', valor: numero(f.iSinAnexoVII), nota: '', nivel: null },
        { etiqueta: 'Presidente o tesorero titular no listo', valor: numero(f.iTitularesNoListos), nota: '', nivel: null },
        { etiqueta: 'Padrón por debajo de la meta', valor: numero(f.iPadronBajoMeta), nota: '', nivel: null },
        { etiqueta: 'Sin Anexo V', valor: numero(f.iSinAnexoV), nota: '', nivel: null }
      ] },
      { titulo: 'Cobertura', filas: [
        { etiqueta: 'Municipios con comunidades', valor: numero(f.iMunicipios), nota: '', nivel: null },
        { etiqueta: 'Técnicos con comunidades', valor: numero(f.iTecnicos), nota: '', nivel: null },
        { etiqueta: 'Técnicos sin ninguna comunidad lista', valor: numero(f.iTecnicosSinListas), nota: `${pctTexto(pt)} de los técnicos`, nivel: u.tecSinListas(pt) },
        { etiqueta: 'Comunidades con menos de 10 productores', valor: numero(f.iMenosDe10), nota: '', nivel: null }
      ] }
    ];

    const pendientes = Math.max(0, f.iMeta - f.iListas);
    if (f.iRitmo7 === null) {
      this.ritmo = 'Todavía no hay una semana de cortes para medir el ritmo.';
      this.textoDias = '';
      this.nRitmo = null;
    } else {
      const porDia = (f.iRitmo7 / 7).toLocaleString('es-MX', { maximumFractionDigits: 1 });
      this.ritmo = `+${numero(f.iRitmo7)} comunidades listas en 7 días (${porDia} por día).`;
      this.textoDias = f.iDiasParaTerminar === 0 ? 'Ya llegó a la meta.'
        : f.iDiasParaTerminar === null ? `Sin avance en la semana: faltan ${numero(pendientes)} para la meta.`
        : `Al ritmo actual, las ${numero(pendientes)} que faltan para la meta tardarían ${numero(f.iDiasParaTerminar)} días.`;
      this.nRitmo = u.diasTerminar(f.iDiasParaTerminar);
    }

    const etapa = (c: string) => this.etapas.find(e => e.iCveEntidadFederativa === f.iCveEntidadFederativa && e.cEtapa === c)?.iExpedientes || 0;
    this.revisiones = `${numero(etapa('CZ'))} en CZ · ${numero(etapa('ESTATAL'))} en N23 Estatal`;

    this.cargarSerie(nacional ? null : f.iCveEntidadFederativa);
  }

  private cargarSerie(iCve: number | null): void {
    this.destroyFicha$.next();
    this.linea = '';
    this._ocService.Tendencia(iCve, DIAS_SERIE)
      .pipe(takeUntil(this.destroyFicha$), takeUntil(this.destroy$))
      .subscribe(res => {
        if (!res?.status) return;
        this.dibujarSerie(res.value || []);
      });
  }

  // Línea de comunidades listas en un lienzo de 300×56.
  private dibujarSerie(serie: REDABI_OCTendenciaDTO[]): void {
    if (serie.length < 2) return;
    const v = serie.map(s => s.iListas);
    const min = Math.min(...v), max = Math.max(...v), rango = max - min || 1;
    const puntos = v.map((y, i) => `${(i * 300 / (v.length - 1)).toFixed(1)} ${(54 - (y - min) * 50 / rango).toFixed(1)}`);
    this.linea = 'M' + puntos.join('L');
    this.area = this.linea + 'L300 56L0 56Z';
    const fecha = (d: string) => new Date(d).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' });
    this.ariaSerie = `Comunidades listas del ${fecha(serie[0].dDia)} al ${fecha(serie[serie.length - 1].dDia)}: `
      + `de ${numero(v[0])} a ${numero(v[v.length - 1])}` + (serie.some(s => s.bAproximado) ? ' (los primeros días son aproximados)' : '');
  }

  trackPorIndice(i: number): number { return i; }
  trackPorCve(_: number, f: FilaEstado): number { return f.iCve; }
  trackPorRuta(_: number, a: Atajo): string { return a.ruta; }
}
