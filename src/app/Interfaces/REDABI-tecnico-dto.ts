export interface REDABITecnicoDTO {
  iCveTecnico?: number;
  iCveEntidadFederativa?: number;
  iCveMunicipio?: number;
  iCveTecnicoCargo?: number;
  iCvePerfilAcademico?: number;
  cPrimerApellido?: string;
  cSegundoApellido?: string;
  cNombre?: string;
  cCURP?: string;
  cTelefono?: string;
  cEmail?: string;
  dFechaIngreso?: Date | string;
  iCveEstatusOperacion?: number;
  iCveUsuarioRegistro?: number;
  dFechaRegistro?: Date | string;
  iCveUsuarioUltimaActualizacion?: number;
  dFechaUltimaActualizacion?: Date | string;
}

