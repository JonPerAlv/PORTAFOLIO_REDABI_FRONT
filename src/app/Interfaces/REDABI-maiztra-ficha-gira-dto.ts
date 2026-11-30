import { REDABI_MaiztraLenguaDTO } from './REDABI-maiztra-lengua-dto';

// Espejo de REDABI_MaiztraFichaGiraDTO (GET Maiztra/FichaGira). Solo conteos.
export interface REDABI_MaiztraFichaGiraDTO {
  cLugar: string;
  cEstado: string;
  iRadioKm: number;
  iComunidades: number;
  iProductores: number;
  iMujeres: number;
  iHablantes: number;
  iTecnicos: number;
  cCorte: string; // yyyy-MM-dd
  lenguas: REDABI_MaiztraLenguaDTO[];
  municipios: REDABI_MaiztraMunicipioDTO[];
  // Mapa: centro (la localidad pedida) y comunidades. Nulos/vacíos con el SP anterior.
  dLatitud?: number | null;
  dLongitud?: number | null;
  puntos?: REDABI_MaiztraPuntoDTO[];
}

// Lo demás llega nulo o en 0 con el SP del 2026-10-19, que solo devolvía coordenadas.
export interface REDABI_MaiztraPuntoDTO {
  dLatitud: number;
  dLongitud: number;
  iCveComunidad?: number;
  cNombreComunidad?: string | null;
  cMunicipio?: string | null;
  cLocalidad?: string | null;
  iProductores?: number;
  iMujeres?: number;
  iHablantes?: number;
  dDistanciaKm?: number;
  cTecnico?: string | null;
  cTelefonoTecnico?: string | null;
}

export interface REDABI_MaiztraMunicipioDTO {
  cMunicipio: string;
  iComunidades: number;
}
