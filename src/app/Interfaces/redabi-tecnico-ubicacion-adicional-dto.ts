export interface REDABITecnicoUbicacionAdicionalDTO {
    iCveTecnicoUbicacion: number;
    iCveTecnico: number;
    iCveEntidadFederativa: number;
    cDescEntidadFederativa?: string;
    iCveMunicipio: number;
    cDescMunicipio?: string;
    cLocalidad?: string;
    cNombreComunidadMilpera?: string;
    iNumeroProductores?: number;
    iCveUsuario?: number;
    bActivo: boolean;
}
