import { REDABI_MaiztraLenguaDTO } from './REDABI-maiztra-lengua-dto';

// Espejo de REDABI_MaiztraResumenDTO (GET Maiztra/Resumen). Totales del territorio pedido
// y su desglose un nivel abajo.
export interface REDABI_MaiztraResumenDTO {
  cNivelDesglose: 'Estado' | 'Municipio' | 'Comunidad';
  iProductores: number;
  iMujeres: number;
  iHombres: number;
  iHablantes: number;
  iComunidades: number; // solo comunidades activas
  iTecnicos: number;
  iMunicipios: number;  // con comunidades activas
  cCorte: string; // yyyy-MM-dd
  desglose: REDABI_MaiztraDesgloseDTO[];
  lenguas: REDABI_MaiztraLenguaDTO[];
}

export interface REDABI_MaiztraDesgloseDTO {
  iClave: number; // iCveEntidadFederativa, iCveMunicipio o iCveComunidad, según cNivelDesglose
  cNombre: string;
  iProductores: number;
  iMujeres: number;
  iHombres: number;
  iHablantes: number;
  iComunidades: number;
  iTecnicos: number;
}
