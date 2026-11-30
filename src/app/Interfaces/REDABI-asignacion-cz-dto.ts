export interface REDABIAsignacionCoordinadorDTO {
  iCveUsuario: number;
  cNombre?: string;
  cUsuario?: string;
  iTecnicos: number;
}

export interface REDABIAsignacionTecnicoDTO {
  iCveTecnico: number;
  cNombreTecnico?: string;
  cMunicipio?: string | null;
  iCveUsuario?: number | null;
  cNombreCZ?: string | null;
  iComunidadesEnRevision: number;
}

export interface REDABIAsignacionTecnicosDTO {
  coordinadores: REDABIAsignacionCoordinadorDTO[];
  tecnicos: REDABIAsignacionTecnicoDTO[];
}
