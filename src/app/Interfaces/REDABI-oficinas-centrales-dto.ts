// Espejo de REDABI.DTO/REDABI_OficinasCentralesDTO.cs (OficinasCentrales/*): un archivo, como en el back.
// Las fechas llegan como texto del servidor SQL, sin zona.

export type REDABI_OCGrupoAvance = 'SinListas' | 'MenosMitad' | 'MitadOMas' | 'Todas';
export type REDABI_OCNivelActividad = 'Verde' | 'Ambar' | 'Guinda';
export type REDABI_OCResultadoActualizar = 'Actualizado' | 'Tope' | 'EnCurso';

// iCveEntidadFederativa = 0 es la fila nacional (solo con alcance nacional).
export interface REDABI_OCResumenDTO {
  iCveEntidadFederativa: number;
  cEstado: string;
  dCorte: string;
  dCalculo: string;
  iMeta: number;
  iComunidades: number;
  iProductores: number;
  iPadronSader: number;
  iListas: number;
  iProductoresEnListas: number;
  iSoloFaltaAnexoVII: number;
  iSinAnexoVII: number;
  iTitularesNoListos: number;
  iPadronBajoMeta: number;
  iSinAnexoV: number;
  iMenosDe10: number;
  iMunicipios: number;
  iTecnicos: number;
  iTecnicosSinListas: number;
  iEnRevision: number;
  iRitmo7: number | null;
  dDiaAntes: string | null;
  iDiasParaTerminar: number | null; // 0 = ya llegó a la meta; null = sin avance
}

export interface REDABI_OCTendenciaDTO {
  dDia: string;
  iComunidades: number;
  iProductores: number;
  iPadronSader: number;
  iListas: number;
  bAproximado: boolean;
}

export interface REDABI_OCEmbudoDTO {
  iOrden: number;
  cClave: string; // cadena de tabla, no lista cerrada
  cNombre: string;
  iComunidades: number;   // cumplen este y los anteriores
  iCumplenEste: number;
  iSoloFaltaEste: number;
  iAcciones: number;      // para completar las iSoloFaltaEste
}

export interface REDABI_OCTecnicosDTO {
  iTotal: number;
  filas: REDABI_OCTecnicoDTO[];
}

export interface REDABI_OCTecnicoDTO {
  iCveTecnico: number;
  cTecnico: string;
  iCveEntidadFederativa: number;
  cEstado: string;
  iComunidades: number;
  iProductores: number;
  iPadronSader: number;
  iListas: number;
  iPctListas: number;
  iSoloFaltaAnexoVII: number;
  iTitularesNoListos: number;
  iPadronBajoMeta: number;
  iSinAnexoV: number;
  dUltimaActividad: string | null;
  iDiasSinActividad: number | null;
  cGrupoAvance: REDABI_OCGrupoAvance;
  cNivelActividad: REDABI_OCNivelActividad;
}

export interface REDABI_OCTecnicosDistribucionDTO {
  cGrupoAvance: REDABI_OCGrupoAvance;
  cNivelActividad: REDABI_OCNivelActividad;
  iTecnicos: number;
}

export interface REDABI_OCRevisionEtapaDTO {
  iCveEntidadFederativa: number;
  cEtapa: string; // CZ, ESTATAL, SUB, NACIONAL, después las demás
  iExpedientes: number;
  dDiasPromedio: number;
  iDiasMax: number;
  iEnRojo: number;
  dConsulta: string;
}

export interface REDABI_OCEnCorreccionDTO {
  iCveEntidadFederativa: number;
  iExpedientes: number;
  iObservaciones: number;
  iTecnicos: number;
  iEnVerde: number;
  iEnAmbar: number;
  iEnRojo: number;
  iDiasMax: number | null;
  iCorregidas: number;
  dHorasPromCorreccion: number | null;
  dConsulta: string;
}

export interface REDABI_OCConfigDTO {
  cClave: string;
  iCveEntidadFederativa: number | null;
  dValor: number;
  cDescripcion: string;
}

export interface REDABI_OCActualizarDTO {
  cResultado: REDABI_OCResultadoActualizar;
  cMensaje: string;
  dCorte: string;
  dCalculo: string | null;
  iComunidades: number | null;
  dDisponible: string | null;
}
