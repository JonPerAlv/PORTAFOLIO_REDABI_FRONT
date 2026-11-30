import { Component, OnDestroy } from '@angular/core';
import { forkJoin, of, Subject, takeUntil, catchError } from 'rxjs';
import { OficinasCentralesService } from 'src/app/Services/oficinas-centrales.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import {
  REDABI_OCEmbudoDTO, REDABI_OCEnCorreccionDTO, REDABI_OCResumenDTO, REDABI_OCRevisionEtapaDTO
} from 'src/app/Interfaces/REDABI-oficinas-centrales-dto';
import { Nivel, Umbrales, hora, numero, porcentaje, pctTexto } from '../oc-comun';

interface Escalon { nombre: string; valor: string; ancho: string; color: string; caida: string; esCuello: boolean; }
interface Cuello { comunidades: string; acciones: string; nombre: string; porComunidad: string; }
interface Tramo { ancho: string; color: string; }
interface Barra { iCve: number; cEstado: string; tramos: Tramo[]; peor: string; aria: string; }
interface Etapa { nombre: string; valor: string; nota: string; nivel: Nivel; chip: string; }
interface Correccion {
  expedientes: string; observaciones: string; tecnicos: string; diasMax: string; corregidas: string; horasProm: string;
  semaforo: { nivel: Nivel; texto: string }[];
}

// Bloque "rápido" para el cuello principal: acciones por comunidad (chat 1). Si se vuelve a mover,
// pasarlo a REDABI_OC_Config.
const ACCIONES_RAPIDO = 3;
const COLORES_ESCALON = ['#611323', '#741a2d', '#8c3346', '#a65366', '#a57f2c', '#1e5b4f', '#174a40'];
const COLORES_TRAMO = ['#3b0b15', '#8c3346', '#c07a87', '#e5c3c9', '#d9b56a', '#1e5b4f', '#174a40'];
const ETAPAS: Record<string, string> = { CZ: 'CZ', ESTATAL: 'N23 Estatal', SUB: 'Subgerencia', NACIONAL: 'N23 Nacional' };

/**
 * Cuellos de botella: embudo del alcance (el orden de los escalones viene de la API), el cuello principal
 * como "N comunidades quedan listas con X acciones", en qué paso está cada comunidad por estado (tocar una
 * barra cambia el estado) y Revisiones con "En corrección" en vivo.
 */
@Component({
  selector: 'app-oc-cuellos-botella',
  templateUrl: './oc-cuellos-botella.component.html',
  styleUrls: ['./oc-cuellos-botella.component.css'],
  standalone: false
})
export class OcCuellosBotellaComponent implements OnDestroy {
  estado: number | null = null;
  nombreAlcance: string = 'todo el país';
  cargando: boolean = true;

  escalones: Escalon[] = [];
  cuello: Cuello | null = null;
  segundo: string = '';
  leyenda: { nombre: string; color: string }[] = [];
  barras: Barra[] = [];
  etapas: Etapa[] = [];
  consulta: string = '';
  correccion: Correccion | null = null;

  private estados: REDABI_OCResumenDTO[] = [];
  private umbrales: Umbrales = new Umbrales([]);
  private destroy$ = new Subject<void>();
  private destroySel$ = new Subject<void>();

  constructor(
    private _ocService: OficinasCentralesService,
    private _utilidadServicio: UtilidadService
  ) { }

  ngOnDestroy(): void {
    this.destroySel$.next();
    this.destroySel$.complete();
    this.destroy$.next();
    this.destroy$.complete();
  }

  // El encabezado avisa la primera selección cuando ya sabe el alcance.
  alCambiarEstado(iCve: number | null): void {
    this.estado = iCve;
    this.cargar();
  }

  // Lista de estados para las barras; llega antes de la primera selección y tras cada "Actualizar".
  alCargarResumen(filas: REDABI_OCResumenDTO[]): void {
    this.estados = filas.filter(f => f.iCveEntidadFederativa !== 0);
    this.cargarBarras();
  }

  alActualizar(): void { this.cargar(); }

  elegirEstado(iCve: number): void {
    if (this.estados.length < 2 || iCve === this.estado) return;
    this.alCambiarEstado(iCve);
  }

  private cargar(): void {
    this.destroySel$.next();
    this.cargando = true;
    const sel = this.estado;
    this.nombreAlcance = sel ? (this.estados.find(e => e.iCveEntidadFederativa === sel)?.cEstado || '') : 'todo el país';
    forkJoin([
      this._ocService.Embudo(sel), this._ocService.RevisionesEtapas(sel),
      this._ocService.EnCorreccion(sel), this._ocService.Config()
    ])
      .pipe(takeUntil(this.destroySel$), takeUntil(this.destroy$))
      .subscribe({
        next: ([embudo, etapas, correccion, config]) => {
          this.cargando = false;
          if (!this._utilidadServicio.hayErrorApi(config, 'Umbrales')) this.umbrales = new Umbrales(config.value);
          if (!this._utilidadServicio.hayErrorApi(embudo, 'Embudo')) this.armarEmbudo(embudo.value || []);
          const fila = sel || 0;
          if (!this._utilidadServicio.hayErrorApi(etapas, 'Revisiones')) {
            this.armarEtapas((etapas.value as REDABI_OCRevisionEtapaDTO[] || []).filter(e => e.iCveEntidadFederativa === fila));
          }
          if (!this._utilidadServicio.hayErrorApi(correccion, 'En corrección')) {
            this.armarCorreccion((correccion.value as REDABI_OCEnCorreccionDTO[] || []).find(c => c.iCveEntidadFederativa === fila) || null);
          }
        },
        error: () => {
          this.cargando = false;
          this._utilidadServicio.mostrarAlerta('No se pudieron cargar los cuellos de botella.', 'Error');
        }
      });
  }

  // Una petición de embudo por estado; un estado que falle se queda sin barra.
  private cargarBarras(): void {
    if (!this.estados.length) { this.barras = []; return; }
    forkJoin(this.estados.map(e => this._ocService.Embudo(e.iCveEntidadFederativa).pipe(catchError(() => of(null)))))
      .pipe(takeUntil(this.destroy$))
      .subscribe(respuestas => {
        this.barras = [];
        respuestas.forEach((res, i) => {
          if (res?.status && res.value?.length) this.barras.push(this.armarBarra(this.estados[i], res.value));
        });
        this.leyenda = this.nombresTramo(respuestas.find(r => r?.status)?.value || [])
          .map((nombre, i) => ({ nombre, color: COLORES_TRAMO[i % COLORES_TRAMO.length] }));
      });
  }

  // ==================== ARMADO ====================

  private armarEmbudo(filas: REDABI_OCEmbudoDTO[]): void {
    const total = filas[0]?.iComunidades || 0;
    const candidatos = filas.filter(f => f.iSoloFaltaEste > 0)
      .map(f => ({ f, prom: f.iAcciones / f.iSoloFaltaEste }))
      .sort((a, b) => b.f.iSoloFaltaEste - a.f.iSoloFaltaEste || a.f.iAcciones - b.f.iAcciones);
    const rapidos = candidatos.filter(c => c.prom <= ACCIONES_RAPIDO);
    const elegido = rapidos[0] || candidatos[0] || null;
    const otro = candidatos.find(c => c !== elegido) || null;

    // "Anexo VII (listas)": la aclaración sirve en el embudo, no en la frase.
    const corto = (f: REDABI_OCEmbudoDTO) => f.cNombre.replace(/\s*\(.*\)\s*$/, '');
    const porComunidad = elegido ? Math.round(elegido.prom * 10) / 10 : 0;
    this.cuello = elegido ? {
      comunidades: numero(elegido.f.iSoloFaltaEste), acciones: numero(elegido.f.iAcciones), nombre: corto(elegido.f),
      porComunidad: `${porComunidad.toLocaleString('es-MX')} ${porComunidad === 1 ? 'acción' : 'acciones'}`
    } : null;
    this.segundo = otro
      ? `${corto(otro.f)}: ${numero(otro.f.iSoloFaltaEste)} comunidades con ${numero(otro.f.iAcciones)} acciones`
      : '';

    this.escalones = filas.map((f, i) => {
      const antes = i > 0 ? filas[i - 1].iComunidades : 0;
      const baja = antes - f.iComunidades;
      return {
        nombre: f.cNombre, valor: numero(f.iComunidades),
        ancho: `${porcentaje(f.iComunidades, total).toFixed(1)}%`,
        color: COLORES_ESCALON[i % COLORES_ESCALON.length],
        caida: i > 0 && baja > 0 ? `−${numero(baja)} (${pctTexto(porcentaje(baja, antes))})` : '',
        esCuello: !!elegido && f.cClave === elegido.f.cClave
      };
    });
  }

  // Tramos = comunidades que se detienen en cada escalón; el último, las que pasaron todos.
  private tramos(filas: REDABI_OCEmbudoDTO[]): number[] {
    return filas.slice(1).map((f, i) => filas[i].iComunidades - f.iComunidades)
      .concat(filas.length ? [filas[filas.length - 1].iComunidades] : []);
  }

  private nombresTramo(filas: REDABI_OCEmbudoDTO[]): string[] {
    return filas.slice(1).map((f, i) => f.cClave === 'EN_REVISION' ? `${filas[i].cNombre}, sin enviar` : `Se detienen en ${f.cNombre}`)
      .concat(filas.length ? [filas[filas.length - 1].cNombre] : []);
  }

  private armarBarra(e: REDABI_OCResumenDTO, filas: REDABI_OCEmbudoDTO[]): Barra {
    const t = this.tramos(filas), nombres = this.nombresTramo(filas), total = filas[0]?.iComunidades || 0;
    // Dónde más se atoran: solo entre los requisitos, no "sin enviar" ni el tramo final.
    let peor = -1;
    filas.slice(1).forEach((f, i) => {
      if (f.cClave !== 'EN_REVISION' && f.cClave !== 'VALIDADA' && (peor < 0 || t[i] > t[peor])) peor = i;
    });
    return {
      iCve: e.iCveEntidadFederativa, cEstado: e.cEstado,
      tramos: t.map((v, i) => ({ ancho: `${porcentaje(v, total).toFixed(2)}%`, color: COLORES_TRAMO[i % COLORES_TRAMO.length] })),
      peor: peor >= 0 ? `${filas[peor + 1].cNombre} (${pctTexto(porcentaje(t[peor], total))})` : '',
      aria: `${e.cEstado}: ` + t.map((v, i) => `${nombres[i]} ${numero(v)}`).join(', ')
    };
  }

  private armarEtapas(filas: REDABI_OCRevisionEtapaDTO[]): void {
    const rojo = this.umbrales.v('RevisionDiasRojo');
    this.consulta = filas[0] ? hora(filas[0].dConsulta) : '';
    this.etapas = filas.map(f => ({
      nombre: ETAPAS[f.cEtapa] || f.cEtapa,
      valor: numero(f.iExpedientes),
      nota: f.iExpedientes ? `${f.dDiasPromedio.toLocaleString('es-MX', { maximumFractionDigits: 1 })} días en promedio · máx. ${f.iDiasMax}` : '',
      nivel: f.iEnRojo > 0 ? 'guinda' : 'verde',
      chip: f.iEnRojo > 0 ? `${numero(f.iEnRojo)} con más de ${rojo} días` : `Ninguno con más de ${rojo} días`
    }));
  }

  private armarCorreccion(c: REDABI_OCEnCorreccionDTO | null): void {
    if (!c) { this.correccion = null; return; }
    const rojo = this.umbrales.v('RevisionDiasRojo');
    this.correccion = {
      expedientes: numero(c.iExpedientes), observaciones: numero(c.iObservaciones), tecnicos: numero(c.iTecnicos),
      diasMax: c.iDiasMax === null ? '' : `${numero(c.iDiasMax)} ${c.iDiasMax === 1 ? 'día' : 'días'}`,
      corregidas: numero(c.iCorregidas),
      horasProm: c.dHorasPromCorreccion === null ? '' : c.dHorasPromCorreccion.toLocaleString('es-MX', { maximumFractionDigits: 1 }),
      semaforo: [
        { nivel: 'verde', texto: `${numero(c.iEnVerde)} · menos de ${rojo} días` },
        { nivel: 'ambar', texto: `${numero(c.iEnAmbar)} · ${rojo} días` },
        { nivel: 'guinda', texto: `${numero(c.iEnRojo)} · más de ${rojo}` }
      ]
    };
  }

  trackPorIndice(i: number): number { return i; }
  trackPorCve(_: number, b: Barra): number { return b.iCve; }
}
