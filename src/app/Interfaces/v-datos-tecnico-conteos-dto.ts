
export interface VDatosTecnicoConteosDTO  {
 iCveTecnico?: number;
    iCveEntidadFederativa?: number;
    cDescEntidadFederativa?: string;
    iCveMunicipio?: number;
    cDescMunicipio?: string;
    iCveTecnicoCargo?: number;
    cDescCargoTecnico?: string;
    iCvePerfilAcademico?: number;
    cDescPerfilAcademico?: string;
    cPrimerApellido?: string;
    cSegundoApellido?: string;
    cNombre?: string;
    cCURP?: string;
    cTelefono?: string;
    cEmail?: string;
    dFechaIngreso?: Date;
    iCveEstatusOperacion?: number;
    cDescEstatusOperacion?: string;
    iCveUsuarioRegistro?: number;
    dFechaRegistro?: Date;
    iCveUsuarioUltimaActualizacion?: number;
    dFechaUltimaActualizacion?: Date;
    iCveLenguaIndigena?: number;
    iCveGrupoIndigena?: number;
    iCveConteoECA?: number;
    iCveConteoProductores?: number;
    iCveConteoInstrumentos?: number;
    bValidado?: boolean;
    cUsuario?:string;

}
