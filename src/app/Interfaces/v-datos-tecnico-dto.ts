export interface VDatosTecnicoDTO {

    iCveTecnico?: number;
    iCveEntidadFederativa?: number;
    cDescEntidadFederativa?: string;
    iCveMunicipio?: number;
    cDescMunicipio?: string;
    cLocalidad?: string;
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
    cDescLenguaIndigena?: string;
    iCveGrupoIndigena?: number;
    cDescGrupoIndigena?: string;
    iCveEntidadFederativa_Part?: number;
    cDescEntidadFederativa_Part?: string;
    iCveMunicipio_Part?: number;
    cDescMunicipio_Part?: string;

    // --- NUEVOS CAMPOS ---
    iCvePuesto?: number;
    cDescPuesto?: string;
    iCveUniversidad?: number;
    cDescUniversidad?: string;
    iCveEntidadFederativa_Univ?: number;
    bHablaLenguaIndigena?: boolean;
    cVarianteLengua?: string;
    iCveEntidadFederativa_Nacimiento?: number;
    cDescEntidadFederativa_Nacimiento?: string;
    iCveGradoAcademico?: number;
    cDescGradoAcademico?: string;
    iCveEstatusAcademico?: number;
    cDescEstatusAcademico?: string;
    cSedeLaboral?: string;
}
