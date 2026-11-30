/** Espejo de REDABI_RevisionBandejaDTO (GET Revision/Bandeja). */
export interface REDABIRevisionBandejaFilaDTO {
  iCveComunidad: number;
  cClaveComunidad: string | null;
  cNombreComunidad: string | null;
  iCveEntidadFederativa: number | null;
  cEntidadFederativa: string | null;
  cMunicipio: string | null;
  cNombreTecnico: string | null;
  iCveExpedienteRevision: number;
  cEstatus: string | null;
  dFechaLlegada: string | null;
  bLlegoHoy: boolean;
  iCveRevisorAsignado: number | null;
  cRevisorAsignado: string | null;
  dFechaAsignacion: string | null;
  bRevisorInactivo: boolean;
}

export interface REDABIRevisionBandejaRevisorDTO {
  iCveUsuario: number;
  cNombre: string | null;
  iPendientes: number;
}

export interface REDABIRevisionBandejaDTO {
  comunidades: REDABIRevisionBandejaFilaDTO[];
  revisores: REDABIRevisionBandejaRevisorDTO[];
}

export interface REDABIRevisionAsignarResultadoDTO {
  iAsignadas: number;
  iReasignadas: number;
  iSinCambio: number;
}

/** Espejo de REDABI_RevisionSeguimientoDTO (GET Revision/Seguimiento). */
export interface REDABIRevisionSeguimientoDTO {
  iCveUsuario: number;
  cRevisor: string | null;
  bActivo: boolean;
  iPendientes: number;
  iAvanzaron: number;
  iObservadas: number;
}

/** Espejo de REDABI_RevisionCorteDTO (GET/PUT Revision/Corte). Corte de hoy de la etapa del jefe. */
export interface REDABIRevisionCorteDTO {
  dDia: string;
  cHora: string;
  bPersonalizado: boolean;
  bCerrado: boolean;
  cModifico: string | null;
  dFechaModificacion: string | null;
}
