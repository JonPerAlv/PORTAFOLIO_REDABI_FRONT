export interface REDABILeerListaUsuariosDTO {
    iCveUsuario?: number;
    iCveTecnico?: number;
    cPrimerApellido?: string;
    cSegundoApellido?: string;
    cNombre?: string;
    cCURP?: string;

    iCveEntidadFederativa?: number;

    cDescEntidadFederativa?: string;
    iCveRol?: number;
    cDescRol?: string;
    cUsuario?: string;
    cEmail?: string;
    iCveEstatus?: number;
    dFechaUltimaActualizacion?: Date;
}

