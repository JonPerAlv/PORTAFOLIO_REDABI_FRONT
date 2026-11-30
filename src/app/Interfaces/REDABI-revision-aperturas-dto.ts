import { RevisionEtapa } from './REDABI-revision-lista-dto';

/** Espejo de REDABI_RevisionAperturasDTO (GET Revision/Aperturas/{iCveComunidad}). */
export type AperturaBloque = 'COMUNIDAD' | 'TITULARES';

export interface REDABIRevisionAperturaEncabezadoDTO {
  cEtapa?: RevisionEtapa | null;
  bPuedeAbrir: boolean;
  bPuedeTerminar: boolean;
  bSoloMarca: boolean;
}

export interface REDABIRevisionAperturaBloqueDTO {
  cBloque: AperturaBloque;
  cTitulo?: string;
  cDescripcion?: string;
  bBloqueado: boolean;
  iCveAperturaVigente?: number | null;
  dFechaVence?: string | null;
}

export interface REDABIRevisionAperturaPiezaDTO {
  cBloque: AperturaBloque;
  cPuesto: 'COMUNIDAD' | 'DESIGNACION' | 'PRESIDENTE' | 'TESORERO';
  cObjeto: 'COMUNIDAD_DATOS' | 'COMUNIDAD_TITULARES' | 'COMUNIDAD_DOC' | 'PRODUCTOR_DATOS' | 'PRODUCTOR_DOC';
  iCveObjeto: number;
  iCveTipoDocumento?: number | null;
  cPieza?: string;
  cProductor?: string | null;
  cCURP?: string | null;
}

export interface REDABIRevisionAperturaHistorialDTO {
  iCveApertura: number;
  cBloque: AperturaBloque;
  cEtapa?: RevisionEtapa | null;
  cMotivo: string;
  cNombreAbre?: string;
  cRolAbre?: string;
  dFechaApertura: string;
  dFechaVence: string;
  bVigente: boolean;
  dFechaCierre?: string | null;
  cMotivoCierre?: 'VENCIDA' | 'CERRADA' | 'TERMINADA' | null;
  cNombreCierra?: string | null;
  bCambio?: boolean | null;
}

export interface REDABIRevisionAperturaRenglonDTO {
  iCveApertura: number;
  cPuesto: string;
  iOrden: number;
  cPieza?: string;
  cValorAlAbrir?: string | null;
  cValorAlCerrar?: string | null;
  bCambio?: boolean | null;
}

export interface REDABIRevisionAperturasDTO {
  encabezado: REDABIRevisionAperturaEncabezadoDTO | null;
  bloques: REDABIRevisionAperturaBloqueDTO[];
  piezas: REDABIRevisionAperturaPiezaDTO[];
  historial: REDABIRevisionAperturaHistorialDTO[];
  renglones: REDABIRevisionAperturaRenglonDTO[];
}
