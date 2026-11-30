import { REDABI_MaiztraFichaGiraDTO } from './REDABI-maiztra-ficha-gira-dto';

// Espejo de REDABI_MaiztraRespuestaDTO (POST Maiztra/Conversar). El historial lo guarda el
// back; el front solo reenvía cIdConversacion.
export interface REDABI_MaiztraRespuestaDTO {
  cIdConversacion: string;
  cRespuesta: string;
  iPreguntasRestantes: number;
  bVerificada: boolean;
  cCorte: string | null;
  ficha: REDABI_MaiztraFichaGiraDTO | null;
  saludo: REDABI_MaiztraSaludoDTO | null;   // del catálogo del back, nunca del modelo
}

export interface REDABI_MaiztraSaludoDTO {
  cTexto: string;
  cSignificado: string;
  cLengua: string;
}
