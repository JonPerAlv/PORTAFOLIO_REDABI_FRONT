import { REDABI_OCConfigDTO, REDABI_OCResumenDTO } from 'src/app/Interfaces/REDABI-oficinas-centrales-dto';

// Lo que comparten Inicio, Cuellos de botella y Técnicos de Oficinas Centrales: semáforo y formato.

export type Nivel = 'verde' | 'ambar' | 'guinda';

export interface NivelVista {
  palabra: string;
  icono: string;
  fondo: string;
  texto: string;
  mapa: string;      // relleno del estado en el mapa
  mapaTexto: string; // letrero sobre ese relleno
}

// Colores institucionales: verde #1e5b4f, dorado, guinda #9b2247.
export const NIVELES: Record<Nivel, NivelVista> = {
  verde: { palabra: 'En meta', icono: 'check_circle', fondo: '#e3eeeb', texto: '#1e5b4f', mapa: '#1e5b4f', mapaTexto: '#ffffff' },
  ambar: { palabra: 'Vigilar', icono: 'warning', fondo: '#f7eedb', texto: '#7c5d1e', mapa: '#cfb579', mapaTexto: '#2a1f08' },
  guinda: { palabra: 'Crítico', icono: 'error', fondo: '#f8e4e7', texto: '#9b2247', mapa: '#9b2247', mapaTexto: '#ffffff' }
};

const PESO: Record<Nivel, number> = { verde: 1, ambar: 2, guinda: 3 };

export function pesoNivel(n: Nivel): number { return PESO[n]; }

/**
 * Umbrales de REDABI_OC_Config (se cambian por script, no aquí). Cada indicador compara como lo dice
 * la descripción de su clave: listas y padrón "desde", técnicos sin listas "por debajo"/"hasta",
 * días para la meta "hasta".
 */
export class Umbrales {
  private valores: Record<string, number> = {};
  private metas: Record<number, number> = {};

  constructor(config: REDABI_OCConfigDTO[]) {
    for (const c of config || []) {
      if (c.cClave === 'MetaComunidades' && c.iCveEntidadFederativa) this.metas[c.iCveEntidadFederativa] = c.dValor;
      else if (c.iCveEntidadFederativa === null) this.valores[c.cClave] = c.dValor;
    }
  }

  v(clave: string): number { return this.valores[clave] ?? 0; }

  listas(pct: number): Nivel {
    return pct >= this.v('ListasVerde') ? 'verde' : pct >= this.v('ListasAmbar') ? 'ambar' : 'guinda';
  }

  padron(pct: number): Nivel {
    return pct >= this.v('PadronVerde') ? 'verde' : pct >= this.v('PadronAmbar') ? 'ambar' : 'guinda';
  }

  tecSinListas(pct: number): Nivel {
    return pct < this.v('TecSinListasVerde') ? 'verde' : pct <= this.v('TecSinListasAmbar') ? 'ambar' : 'guinda';
  }

  diasTerminar(dias: number | null): Nivel {
    if (dias === null) return 'guinda';
    return dias <= this.v('DiasTerminarVerde') ? 'verde' : dias <= this.v('DiasTerminarAmbar') ? 'ambar' : 'guinda';
  }
}

// ==================== CIFRAS DE UNA FILA DEL RESUMEN ====================

/** Porcentajes del semáforo. Listas contra la meta (C.M. proyectadas); sin meta, contra las registradas. */
export function pctListas(r: REDABI_OCResumenDTO): number { return porcentaje(r.iListas, r.iMeta || r.iComunidades); }
export function pctPadron(r: REDABI_OCResumenDTO): number { return porcentaje(r.iPadronSader, r.iProductores); }
export function pctTecSinListas(r: REDABI_OCResumenDTO): number { return porcentaje(r.iTecnicosSinListas, r.iTecnicos); }

// ==================== FORMATO ====================

export function porcentaje(parte: number, total: number): number { return total ? parte * 100 / total : 0; }

export function numero(n: number | null | undefined): string { return (n ?? 0).toLocaleString('es-MX'); }

// Un decimal truncado: redondeado, 49.7 % se leía "50 %" junto a un chip ámbar del umbral de 50.
export function pctTexto(p: number): string {
  return `${(Math.floor(p * 10) / 10).toLocaleString('es-MX', { maximumFractionDigits: 1 })} %`;
}

// Las fechas vienen del servidor SQL sin zona; el navegador las lee como hora local, que es la misma.
export function hora(fecha: string | null): string {
  return fecha ? new Date(fecha).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
}

export function textoCorte(dCalculo: string | null): string {
  if (!dCalculo) return '';
  const d = new Date(dCalculo);
  return `Cifras del ${d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })}, ${hora(dCalculo)} h`;
}

