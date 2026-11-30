export type RevisionEtapa = 'CZ' | 'ESTATAL' | 'SUB' | 'NACIONAL' | 'VALIDADO' | 'PAGADA';

export interface REDABIRevisionFilaDTO {
  iCveComunidad: number;
  cClaveComunidad?: string;
  cNombreComunidad?: string;
  cLocalidad?: string;
  iCveEntidadFederativa?: number;
  cEntidadFederativa?: string;
  iCveMunicipio?: number;
  cMunicipio?: string;
  iCveTecnico?: number;
  cNombreTecnico?: string;
  iCveExpedienteRevision?: number;
  cEtapa?: RevisionEtapa | null;
  cSituacion?: string;
  dFechaIngreso?: string;
  dFechaEtapa?: string;
  dFechaValidado?: string;
  iObservacionesAbiertas: number;
  dFechaUltimaObservacion?: string;
  // Sin el script 30 no vienen: la tarjeta los trata como cero.
  iObservacionesTotal?: number;
  iAperturasTotal?: number;
  iAperturasVigentes?: number;
  bCumpleRequisitos?: boolean | null;
  cFaltantes?: string | null;
  iPadron?: number | null;
  iMeta?: number | null;
  iCveRevisorAsignado?: number | null;
  cRevisorAsignado?: string | null;
}

export interface REDABIRevisionPestanaDTO {
  cPestana: string;
  iTotal: number;
}

/** Opción del filtro de revisor; iCveUsuario 0 es "Sin asignar". */
export interface REDABIRevisionRevisorDTO {
  iCveUsuario: number;
  cNombre: string;
  iTotal: number;
}

export interface REDABIRevisionListaDTO {
  filas: REDABIRevisionFilaDTO[];
  pestanas: REDABIRevisionPestanaDTO[];
  revisores?: REDABIRevisionRevisorDTO[];
  iTotalFilas: number;
}
