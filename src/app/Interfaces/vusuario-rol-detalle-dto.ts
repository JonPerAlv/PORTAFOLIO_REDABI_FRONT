export interface VUsuarioRolDetalleDTO {
  iCveUsuario?: number;
  iCveTecnico?: number;
  cUsuario?: string;
  cPassword?: string;
  cEmail?: string;
  iCveRol?: number;
  cDescRol?: string;
  iCveEntidadFederativa?: number;
  cDescEntidadFederativa?: string;
  cNombrePersona?: string;
  iCveEstatus?: number;
  dFechaRegistro?: Date | string;  // Accepts both Date object and ISO string
  dFechaUltimaActualizacion?: Date | string;  // Accepts both Date object and ISO string
}
