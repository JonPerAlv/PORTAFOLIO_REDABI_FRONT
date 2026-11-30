export interface TecnicoCargaMasivaDTO {
    // Datos del Excel
    entidad: string;
    municipio: string;
    curp: string;
    primerApellido: string;
    segundoApellido: string;
    nombre: string;
    telefono: string;
    correoElectronico: string;
    
    // IDs resueltos
    iCveEntidadFederativa?: number;
    iCveMunicipio?: number;
    
    // Estado de validación
    esValido: boolean;
    errores: string[];
    advertencias: string[];
    
    // Flag para selección
    seleccionado: boolean;
    
    // Índice de fila (para referencia)
    numeroFila: number;
}

export interface ResultadoValidacionCargaMasivaDTO {
    registrosValidos: number;
    registrosInvalidos: number;
    registros: TecnicoCargaMasivaDTO[];
}

export interface CargaMasivaRequestDTO {
    registros: TecnicoCargaMasivaDTO[];
    iCveUsuarioRegistro: number;
}

export interface ResultadoCargaMasivaDTO {
    totalProcesados: number;
    exitosos: number;
    fallidos: number;
    detalles: ResultadoCargaDetalleDTO[];
}

export interface ResultadoCargaDetalleDTO {
    numeroFila: number;
    curp: string;
    nombre: string;
    exitoso: boolean;
    mensaje: string;
    iCveTecnico?: number;
}
