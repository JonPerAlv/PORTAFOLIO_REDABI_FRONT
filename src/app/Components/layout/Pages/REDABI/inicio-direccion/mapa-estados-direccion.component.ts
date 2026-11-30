import { Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subject, takeUntil } from 'rxjs';
import { MaiztraService } from 'src/app/Services/maiztra.service';
import { REDABI_MaiztraResumenDTO, REDABI_MaiztraDesgloseDTO } from 'src/app/Interfaces/REDABI-maiztra-resumen-dto';
import mapaEstadosJson from 'src/assets/data/mapa-estados-redmaiz.json';

// assets/data/mapa-estados-redmaiz.json: los 32 estados ya proyectados a un lienzo de 800×500.
// Solo los 8 con productores al 2026-10-15 traen clave y se pueden elegir; un estado nuevo
// en el programa saldría en el ranking pero gris en el mapa hasta regenerar el archivo.
interface MapaEstados {
  viewBox: string;
  fondo: string[];
  estados: { iCveEntidadFederativa: number; cNombre: string; d: string }[];
  etiquetas: { iCveEntidadFederativa: number; x: number; y: number; cTexto: string }[];
}

interface Trazo {
  iCve: number;
  cNombre: string;
  d: string;
  relleno: string;
  borde: string;
  grosor: number;
}

interface Etiqueta {
  x: number;
  y: number;
  cTexto: string;
  color: string;
}

interface FilaRanking {
  iCve: number;
  cNombre: string;
  iProductores: number;
  ancho: string;
}

interface Kpi {
  etiqueta: string;
  valor: string;
  nota: string;
}

/**
 * Mapa de los estados del programa con su panel: ranking nacional, y al elegir un estado
 * sus cifras, lenguas y municipios (filtrables por texto). El municipio usa la fila del
 * desglose del estado, sin otra llamada.
 *
 * Con `colores` (Oficinas Centrales) es solo el mapa: pinta cada estado con el relleno y letrero
 * que le pasan, marca `elegido` y avisa el clic por `estadoElegido`, sin panel ni Maíztra.
 */
@Component({
  selector: 'app-mapa-estados-direccion',
  templateUrl: './mapa-estados-direccion.component.html',
  styleUrls: ['./mapa-estados-direccion.component.css'],
  standalone: false
})
export class MapaEstadosDireccionComponent implements OnInit, OnChanges, OnDestroy {
  @Input() nacional: REDABI_MaiztraResumenDTO;
  @Input() colores: Record<number, [string, string]> | null = null;
  @Input() elegido: number | null = null;
  @Output() estadoElegido = new EventEmitter<number>();

  mapa: MapaEstados | null = null;
  trazos: Trazo[] = [];
  etiquetas: Etiqueta[] = [];
  ranking: FilaRanking[] = [];

  estadoSel: FilaRanking | null = null;
  estado: REDABI_MaiztraResumenDTO | null = null;
  cargandoEstado: boolean = false;
  errorEstado: boolean = false;
  municipioSel: REDABI_MaiztraDesgloseDTO | null = null;
  filtroMunicipio: string = '';
  municipiosVisibles: REDABI_MaiztraDesgloseDTO[] = [];

  titulo: string = '';
  subtitulo: string = '';
  kpis: Kpi[] = [];
  pctMujeres: string = '';
  pctHombres: string = '';
  anchoMujeres: string = '0%';
  lenguasEstado: { cLengua: string; iHablantes: number }[] = [];

  private destroy$ = new Subject<void>();

  constructor(
    private http: HttpClient,
    private _maiztraService: MaiztraService
  ) { }

  ngOnInit(): void {
    if (mapaEstadosJson) {
      this.mapa = (mapaEstadosJson as unknown) as MapaEstados;
      this.pintar();
    } else {
      this.http.get<MapaEstados>('assets/data/mapa-estados-redmaiz.json')
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: m => { this.mapa = m; this.pintar(); },
          error: (err) => console.warn('No se pudo cargar mapa-estados-redmaiz.json', err)
        });
    }
  }

  ngOnChanges(): void {
    if (!this.nacional) { this.pintar(); return; }
    const max = this.nacional.desglose[0]?.iProductores || 1;
    this.ranking = this.nacional.desglose.map(d => ({
      iCve: d.iClave, cNombre: d.cNombre, iProductores: d.iProductores,
      ancho: `${Math.max(1, d.iProductores * 100 / max).toFixed(1)}%`
    }));
    this.pintar();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ==================== SELECCIÓN ====================

  elegirEstado(iCve: number): void {
    if (this.colores) {
      if (this.colores[iCve]) this.estadoElegido.emit(iCve);
      return;
    }
    const fila = this.ranking.find(r => r.iCve === iCve);
    if (!fila) return;
    this.estadoSel = fila;
    this.estado = null;
    this.municipioSel = null;
    this.filtroMunicipio = '';
    this.errorEstado = false;
    this.cargandoEstado = true;
    this.pintar();
    this._maiztraService.Resumen(iCve)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          this.cargandoEstado = false;
          if (!res?.status) { this.errorEstado = true; return; }
          this.estado = res.value;
          this.filtrarMunicipios();
          this.armarPanel();
        },
        error: () => { this.cargandoEstado = false; this.errorEstado = true; }
      });
  }

  cerrar(): void {
    this.estadoSel = null;
    this.estado = null;
    this.municipioSel = null;
    this.pintar();
  }

  elegirMunicipio(m: REDABI_MaiztraDesgloseDTO | null): void {
    this.municipioSel = this.municipioSel?.iClave === m?.iClave ? null : m;
    this.armarPanel();
  }

  filtrarMunicipios(): void {
    const lista = this.estado?.desglose || [];
    const t = this.normalizar(this.filtroMunicipio);
    // Sin filtro, los 8 con más productores; al escribir, todos los que coincidan.
    this.municipiosVisibles = t ? lista.filter(m => this.normalizar(m.cNombre).includes(t)) : lista.slice(0, 8);
  }

  teclaEstado(ev: KeyboardEvent, iCve: number): void {
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); this.elegirEstado(iCve); }
  }

  trackPorCve(_: number, x: { iCve: number }): number { return x.iCve; }
  trackPorClave(_: number, m: REDABI_MaiztraDesgloseDTO): number { return m.iClave; }
  trackPorIndice(i: number): number { return i; }

  // ==================== CÁLCULO ====================

  private pintar(): void {
    if (!this.mapa) return;
    const productores = new Map(this.ranking.map(r => [r.iCve, r.iProductores]));
    const sel = this.colores ? this.elegido : this.estadoSel?.iCve;
    this.trazos = this.mapa.estados.map(e => {
      const [relleno] = this.color(e.iCveEntidadFederativa, productores);
      const elegido = e.iCveEntidadFederativa === sel;
      // Con semáforo el elegido conserva su color (es el dato) y se marca solo con el contorno.
      if (this.colores) {
        return {
          iCve: e.iCveEntidadFederativa, cNombre: e.cNombre, d: e.d,
          relleno, borde: elegido ? '#212121' : '#ffffff', grosor: elegido ? 3 : 1
        };
      }
      return {
        iCve: e.iCveEntidadFederativa, cNombre: e.cNombre, d: e.d,
        relleno: elegido ? '#edd899' : relleno, borde: elegido ? '#611323' : '#ffffff', grosor: elegido ? 2.5 : 1
      };
    });
    this.etiquetas = this.mapa.etiquetas.map(t => ({
      x: t.x, y: t.y, cTexto: t.cTexto,
      color: t.iCveEntidadFederativa === sel && !this.colores ? '#3b0b15' : this.color(t.iCveEntidadFederativa, productores)[1]
    }));
  }

  // Sin dato en `colores`, el estado queda del color del fondo.
  private color(iCve: number, productores: Map<number, number>): [string, string] {
    if (this.colores) return this.colores[iCve] || ['#ebe4d8', '#5f5a52'];
    return this.tono(productores.get(iCve) || 0);
  }

  private tono(p: number): [string, string] {
    if (p > 100000) return ['#611323', '#ffffff'];
    if (p > 50000) return ['#8c3346', '#ffffff'];
    if (p > 5000) return ['#c07a87', '#2a0810'];
    return ['#e5c3c9', '#2a0810'];
  }

  private armarPanel(): void {
    const e = this.estado;
    if (!e || !this.estadoSel) return;
    const m = this.municipioSel;
    const prod = m ? m.iProductores : e.iProductores;
    const muj = m ? m.iMujeres : e.iMujeres;
    const hom = m ? m.iHombres : e.iHombres;
    const len = m ? m.iHablantes : e.iHablantes;
    const com = m ? m.iComunidades : e.iComunidades;
    const tec = m ? m.iTecnicos : e.iTecnicos;

    this.titulo = m ? this.nombrePropio(m.cNombre) : this.estadoSel.cNombre;
    this.subtitulo = m
      ? `Municipio de ${this.estadoSel.cNombre}`
      : `${this.numero(e.iMunicipios)} municipios · ${this.numero(e.iComunidades)} comunidades`;
    this.kpis = [
      { etiqueta: 'Productores', valor: this.numero(prod),
        nota: m ? `${this.pct(prod, e.iProductores)} del estado` : `${this.pct(prod, this.nacional.iProductores)} del país` },
      { etiqueta: 'Mujeres', valor: this.numero(muj), nota: this.pct(muj, prod) },
      { etiqueta: 'Hablan lengua', valor: this.numero(len), nota: this.pct(len, prod) },
      { etiqueta: 'Comunidades', valor: this.numero(com), nota: com ? `${(prod / com).toFixed(1)} prod. por comunidad` : '' },
      { etiqueta: 'Técnicos', valor: this.numero(tec), nota: tec ? `${Math.round(prod / tec)} prod. por técnico` : '' },
      m ? { etiqueta: 'Hombres', valor: this.numero(hom), nota: this.pct(hom, prod) }
        : { etiqueta: 'Municipios', valor: this.numero(e.iMunicipios), nota: 'con productores' }
    ];
    this.pctMujeres = this.pct(muj, prod);
    this.pctHombres = this.pct(hom, prod);
    this.anchoMujeres = prod ? `${(muj * 100 / prod).toFixed(1)}%` : '0%';
    this.lenguasEstado = m ? [] : e.lenguas.slice(0, 3);
  }

  // ==================== FORMATO ====================

  numero(n: number): string { return (n ?? 0).toLocaleString('es-MX'); }

  private pct(parte: number, total: number): string {
    if (!total) return '0 %';
    return `${(parte * 100 / total).toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
  }

  // Los municipios vienen en mayúsculas del catálogo.
  nombrePropio(texto: string): string {
    const menores = ['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'en'];
    return (texto || '').toLowerCase().split(' ').map((p, i) =>
      i > 0 && menores.includes(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)
    ).join(' ');
  }

  private normalizar(texto: string): string {
    return (texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }
}
