import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ResponseApi } from '../Interfaces/response-api';

import { ConfigService } from './config.service';

// La Maíztra: solo la usa la bienvenida de NC Admin. El back rechaza cualquier otro rol
// con msg = 'SIN_PERMISO'.
@Injectable({
  providedIn: 'root'
})
export class MaiztraService {
  private get baseUrl(): string {
    return this.configService.endpoint + 'Maiztra/';
  }

  constructor(private http: HttpClient, private configService: ConfigService) { }

  // ==================== CONSULTAS ====================

  // value: REDABI_MaiztraFichaGiraDTO
  FichaGira(iCveEntidadFederativa: number, iCveMunicipio: number, cCveLocalidad: string, iRadioKm: number = 10): Observable<ResponseApi> {
    const params = new HttpParams()
      .set('iCveEntidadFederativa', iCveEntidadFederativa)
      .set('iCveMunicipio', iCveMunicipio)
      .set('cCveLocalidad', cCveLocalidad)
      .set('iRadioKm', iRadioKm);
    return this.http.get<ResponseApi>(`${this.baseUrl}FichaGira`, { params });
  }

  // value: REDABI_MaiztraResumenDTO. Sin entidad = nacional; municipio requiere entidad.
  Resumen(iCveEntidadFederativa: number | null = null, iCveMunicipio: number | null = null): Observable<ResponseApi> {
    let params = new HttpParams();
    if (iCveEntidadFederativa) params = params.set('iCveEntidadFederativa', iCveEntidadFederativa);
    if (iCveMunicipio) params = params.set('iCveMunicipio', iCveMunicipio);
    return this.http.get<ResponseApi>(`${this.baseUrl}Resumen`, { params });
  }

  // value: REDABI_MaiztraTerritorioDTO[]. Sin entidad = estados; con entidad = municipios;
  // con entidad y municipio = localidades. Solo lugares con productores.
  Territorios(iCveEntidadFederativa: number | null = null, iCveMunicipio: number | null = null): Observable<ResponseApi> {
    let params = new HttpParams();
    if (iCveEntidadFederativa) params = params.set('iCveEntidadFederativa', iCveEntidadFederativa);
    if (iCveMunicipio) params = params.set('iCveMunicipio', iCveMunicipio);
    return this.http.get<ResponseApi>(`${this.baseUrl}Territorios`, { params });
  }

  // ==================== CONVERSACIÓN ====================

  // value: REDABI_MaiztraRespuestaDTO. Sin cIdConversacion abre una nueva; el back corta a
  // las 5 preguntas con msg = 'LIMITE_CONVERSACION'.
  Conversar(cIdConversacion: string | null, cPregunta: string): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.baseUrl}Conversar`, { cIdConversacion, cPregunta });
  }
}
