import { RevisionEtapa } from './REDABI-revision-lista-dto';

export type RevisionObjeto = 'COMUNIDAD_DOC' | 'PRODUCTOR_DOC' | 'PRODUCTOR_DATOS';
/** BORR: observado en borrador; solo lo ve el revisor hasta que lo manda a corrección. */
export type RevisionEstadoRenglon = 'PEND' | 'OK' | 'OBS' | 'CORR' | 'ESPERA' | 'BORR';

export interface REDABIRevisionEncabezadoDTO {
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
  iRegistrados?: number;
  iCveExpedienteRevision?: number | null;
  cEtapa?: RevisionEtapa | null;
  dFechaIngreso?: string;
  dFechaEtapa?: string;
  dFechaValidado?: string;
  cTipoPerfil: 'REVISOR' | 'TECNICO' | 'CONSULTA';
  cEtapaUsuario?: RevisionEtapa | null;
  cEtapaVista?: RevisionEtapa | null;
  bPuedeRevisar: boolean;
  bPuedeAprobar: boolean;
  /** Todo lo obligatorio dictaminado y al menos una observación obligatoria en borrador. */
  bPuedeMandar?: boolean;
  cFaltaParaAprobar?: string | null;
  bPuedeRetirar: boolean;
  iCorregidasSinEnviar: number;
  iObligatoriasSinCorregir: number;
  bCumpleRequisitos?: boolean | null;
  cFaltantes?: string | null;
  iPadron?: number | null;
  iCveRevisorAsignado?: number | null;
  cRevisorAsignado?: string | null;
  bPuedeLiberar?: boolean;
  iPersonasProductoras?: number | null;
  mMontoCalculado?: number | null;
  bPuedeEditarPersonas?: boolean;
  bTieneCapturaPropia?: boolean;
}

export interface REDABIRevisionRenglonDTO {
  cGrupo: 'COMUNIDAD' | 'PRESIDENTE' | 'TESORERO' | 'OPCIONAL';
  cObjeto: RevisionObjeto;
  iCveObjeto: number;
  iCveTipoDocumento?: number | null;
  iCveDocumento?: number | null;
  cGoogleDriveFileId?: string | null;
  cNombreArchivo?: string | null;
  dFechaDocumento?: string | null;
  cValor?: string | null;
  bObligatorio: boolean;
  cRenglon?: string;
  cProductor?: string | null;
  cCURP?: string | null;
  iCveObservacion?: number | null;
  cEstatusObservacion?: string | null;
  cObservacionAbierta?: string | null;
  cEstado: RevisionEstadoRenglon;
}

export interface REDABIRevisionObservacionDTO {
  iCveObservacion: number;
  iCveObservacionOrigen?: number | null;
  cEtapa?: RevisionEtapa;
  iCveRol: number;
  cDescRol?: string;
  cNombreObserva?: string;
  dFechaObservacion: string;
  cObjeto: RevisionObjeto;
  iCveObjeto: number;
  iCveTipoDocumento?: number | null;
  bObligatorio: boolean;
  cObservacion: string;
  cEstatus: 'BORRADOR' | 'ABIERTA' | 'CORREGIDA' | 'ATENDIDA' | 'NO_ATENDIDA';
  cValorObservado?: string | null;
  iCveDocumentoObservado?: number | null;
  iCveDocumentoCorreccion?: number | null;
  dFechaCorreccion?: string | null;
  cNombreDictamen?: string | null;
  dFechaDictamen?: string | null;
  cRenglon?: string;
  cProductor?: string | null;
  bCorregido: boolean;
}

export interface REDABIRevisionAprobacionDTO {
  cEtapa: RevisionEtapa;
  iCveRol: number;
  iCveUsuario: number;
  cNombreUsuario?: string;
  dFecha: string;
}

export interface REDABIRevisionRevisadoDTO {
  cEtapa: RevisionEtapa;
  iCveUsuario: number;
  cNombreUsuario?: string;
  cObjeto: RevisionObjeto;
  iCveObjeto: number;
  iCveTipoDocumento?: number | null;
  iCveDocumento?: number | null;
  dFecha: string;
}

export interface REDABIRevisionDetalleDTO {
  encabezado: REDABIRevisionEncabezadoDTO;
  renglones: REDABIRevisionRenglonDTO[];
  observaciones: REDABIRevisionObservacionDTO[];
  aprobaciones: REDABIRevisionAprobacionDTO[];
  revisados: REDABIRevisionRevisadoDTO[];
}
