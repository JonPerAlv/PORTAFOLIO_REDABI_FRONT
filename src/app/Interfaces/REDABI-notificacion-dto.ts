export interface NotificacionDTO {
  iCveNotificacion: number;
  cModulo: string;
  cTipo: string;
  cTitulo: string;
  cMensaje?: string;
  iConteo: number;
  dFechaEvento: string;
  cRuta?: string;
  bRequiereAccion: boolean;
  bVista: boolean;
  cTextoBoton?: string;
}

export interface NotificacionListarRespuestaDTO {
  items: NotificacionDTO[];
  bHayMas: boolean;
}

export interface NotificacionContarRespuestaDTO {
  iNuevas: number;
}
