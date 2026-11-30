export interface REDABISembrandoVidaProductorDTO {
  iCveProductor: number;
  cNombreCompleto: string;
  cCURP: string;
  bDeclaradoSi: boolean;
  dFechaDeclaracionSi: string | null;
  iCveCartaFirmada: number | null;
  cFileId: string | null;
  cNombreArchivo: string | null;
  dFechaCarta: string | null;
}

export interface REDABIDeclararSembrandoVidaDTO {
  iCveProductoresSembrandoVida: number[];
}

export interface REDABISembrandoVidaCartaListaDTO {
  iCveProductor: number;
  cCURP: string;
  cNombreProductor: string;
  iCveComunidad: number;
  cClaveComunidad: string;
  cNombreComunidad: string;
}

export interface REDABIDescargarCartasSembrandoVidaDTO {
  iCveProductores: number[];
  dFecha: string;
}
