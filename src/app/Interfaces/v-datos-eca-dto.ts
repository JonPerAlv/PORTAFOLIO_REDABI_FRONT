export interface VDatosECADTO {
     iCveECA?: number;

  cCveECA_SADER?: string;
  cCveECA_REDABI?: string;

  iCveEntidadFederativa?: number;
  cDescEntidadFederativa?: string;

  iCveMunicipio?: number;
  cDescMunicipio?: string;

  fLatitud?: number;
  fLongitud?: number;

  iCveEstatusOperacion?: number;

  iCveCategoriaCultivo?: number;
  cDescCategoriaCultivo?: string;

  iCveCultivoSistema?: number;
  cDescCultivoSistema?: string;

  iCveCicloProductivo?: number;
  cDescCicloProductivo?: string;

  iCveRegimenHidrico?: number;
  cDescRegimenHidrico?: string;

  cLocalidad?: string;

  fSuperficie?: number;
  fTerritorioFuncional?: number;

  bProductorInovador?: boolean;

  cNombreECA?: string;

  dFechaCreacion?: Date;
  dFechaBaja?: Date;
  cMotivoBaja?: string;

  cDetalleBioInsumos?: string;
  cDetalleGermoplasma?: string;

  iCveUsuarioRegistro?: number;
  dFechaRegistro?: Date;

  iCveUsuarioUltimaActualizacion?: number;
  dFechaUltimaActualizacion?: Date;

  bActivo?: boolean;
}

