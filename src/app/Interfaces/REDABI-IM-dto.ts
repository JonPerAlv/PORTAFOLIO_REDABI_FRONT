export interface IMCicloDTO {
  iCveCiclo: number;
  cNombre: string;
  cTemporada: string;
  iAnio: number;
  bVigente: boolean;
  bActivo: boolean;
}

export interface IMCatalogoItemDTO {
  iCveCatalogo: number;
  cTipo: string;
  cDescripcion: string;
  iOrden: number;
  bPideCual: boolean;
  bActivo: boolean;
}

export interface IMEtapaCatalogoDTO {
  iCveEtapa: number;
  cClave: string;
  cNombre: string;
  cColorFondo: string;
  cColorTexto: string;
  bPideFuerza: boolean;
  cEtiquetaActividades: string;
  iOrden: number;
  bActivo: boolean;
}

export interface IMActividadCatalogoDTO {
  iCveActividad: number;
  iCveEtapa: number;
  cDescripcion: string;
  iOrden: number;
  bPideCual: boolean;
  bActivo: boolean;
}

export interface IMCatalogosDTO {
  ciclos: IMCicloDTO[];
  catalogos: IMCatalogoItemDTO[];
  etapas: IMEtapaCatalogoDTO[];
  actividades: IMActividadCatalogoDTO[];
}

export interface IMModuloDTO {
  iCveParcela: number;
  cNombrePredio: string;
  cClaveMAIC: string;
  iCveComunidad: number;
  cNombreComunidad: string;
  iCveEntidadFederativa: number;
  cEntidad: string;
  iCveMunicipio: number;
  cMunicipio: string;
  dSuperficie: number;
  iCveTecnico: number;
  cTecnico: string;
  iCveCiclo: number;
  cCiclo: string;
  bCicloVigente: boolean;
  iCveInstrumento?: number | null;
  bIniciado: boolean;
  bFinalizado: boolean;
  bPuedeCapturar: boolean;
  iSeccionesCompletas: number;
}

export interface IMInstrumentoEtapaDTO {
  iCveEtapa: number;
  dGastoHa: number | null;
  cOtraActividad?: string | null;
}

export interface IMInstrumentoFuerzaDTO {
  iCveEtapa: number;
  iCveFuerza: number;
}

export interface IMInstrumentoDTO {
  iCveInstrumento: number;
  iCveParcela: number;
  iCveCiclo: number;
  cCiclo: string;
  bCicloVigente: boolean;
  iCveTecnico: number;
  bFinalizado: boolean;
  dFechaFinalizado?: string | null;
  bPuedeEditar: boolean;

  // Ficha I
  cNombrePredio: string;
  cClaveMAIC: string;
  cNombreComunidad: string;
  cTecnico: string;
  cCurpTecnico: string;
  cEntidad: string;
  cMunicipio: string;
  cLocalidad: string;
  dLatitud?: number | null;
  dLongitud?: number | null;
  cRegimenPropiedad: string;
  dSuperficie: number;

  // Sección II
  dAltitud?: number | null;
  iCveTextura?: number | null;
  iCvePendiente?: number | null;

  // Sección III
  dFechaSiembra?: string | null;
  dFechaCosecha?: string | null;
  iCveSemilla?: number | null;
  iCveColor?: number | null;
  cColorOtro?: string | null;
  cVariedad?: string | null;
  iCveRegimenHidrico?: number | null;
  iCveSupSiniestrada?: number | null;
  cSiniestroOtro?: string | null;

  // Sección IV riego
  iCveMetodoRiego?: number | null;
  iCveFuenteAgua?: number | null;
  cFuenteOtra?: string | null;

  // Sección V
  dSuperficieCosechada?: number | null;
  dRendimientoKgHa?: number | null;

  // Sección VI
  iPctAutoconsumo?: number | null;
  iPctIntercambio?: number | null;
  iPctVenta?: number | null;
  dPrecioVentaKg?: number | null;
  dOtrosIngresos?: number | null;

  // Sección VII
  cFileIdFoto?: string | null;
  cNombreArchivoFoto?: string | null;
  dFechaFoto?: string | null;
  dFechaModificacion?: string | null;

  // Hijos
  etapas: IMInstrumentoEtapaDTO[];
  actividades: number[];
  fuerzas: IMInstrumentoFuerzaDTO[];
  siniestros: number[];
}

export interface IMFotoDTO {
  cFileIdFoto: string;
  cNombreArchivoFoto: string;
  dFechaFoto: string;
}
