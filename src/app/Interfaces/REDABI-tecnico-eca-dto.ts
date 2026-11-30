export interface REDABITecnicoECADTO {
  iCveRegistro?: number;
  iCveTecnico?: number;
  iCveECA?: number;
  bActivo?: boolean;
  iCveUsuarioRegistro?: number;
  dFechaRegistro?: Date | string;  // Accepts both Date object and ISO string
  iCveUsuarioUltimaActualizacion?: number;
  dFechaUltimaActualizacion?: Date | string;  // Accepts both Date object and ISO string
}

