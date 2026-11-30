import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, shareReplay } from 'rxjs';
import { ResponseApi } from '../Interfaces/response-api';

import { ConfigService } from './config.service';

// Oficinas Centrales (rol 23) y Admin. El alcance lo fuerza el back: un usuario con estado recibe solo el
// suyo aunque se mande otro. iCveEntidadFederativa null = todo el país.
@Injectable({
  providedIn: 'root'
})
export class OficinasCentralesService {
  private get baseUrl(): string {
    return this.configService.endpoint + 'OficinasCentrales/';
  }

  // Umbrales y metas solo cambian por script: una petición por sesión.
  private config$: Observable<ResponseApi> | null = null;

  constructor(private http: HttpClient, private configService: ConfigService) { }

  private alcance(iCveEntidadFederativa: number | null): HttpParams {
    return iCveEntidadFederativa ? new HttpParams().set('iCveEntidadFederativa', iCveEntidadFederativa) : new HttpParams();
  }

  // ==================== CORTE DIARIO ====================

  // value: REDABI_OCResumenDTO[]
  Resumen(iCveEntidadFederativa: number | null = null): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.baseUrl}Resumen`, { params: this.alcance(iCveEntidadFederativa) });
  }

  // value: REDABI_OCTendenciaDTO[]
  Tendencia(iCveEntidadFederativa: number | null = null, iDias: number = 7): Observable<ResponseApi> {
    const params = this.alcance(iCveEntidadFederativa).set('iDias', iDias);
    return this.http.get<ResponseApi>(`${this.baseUrl}Tendencia`, { params });
  }

  // value: REDABI_OCEmbudoDTO[]
  Embudo(iCveEntidadFederativa: number | null = null): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.baseUrl}Embudo`, { params: this.alcance(iCveEntidadFederativa) });
  }

  // value: REDABI_OCTecnicosDTO
  Tecnicos(iCveEntidadFederativa: number | null, iPagina: number, iTamPagina: number, cBusqueda: string,
           cGrupoAvance: string | null, cNivelActividad: string | null): Observable<ResponseApi> {
    let params = this.alcance(iCveEntidadFederativa).set('iPagina', iPagina).set('iTamPagina', iTamPagina);
    if (cBusqueda) params = params.set('cBusqueda', cBusqueda);
    if (cGrupoAvance) params = params.set('cGrupoAvance', cGrupoAvance);
    if (cNivelActividad) params = params.set('cNivelActividad', cNivelActividad);
    return this.http.get<ResponseApi>(`${this.baseUrl}Tecnicos`, { params });
  }

  // value: REDABI_OCTecnicosDistribucionDTO[]
  TecnicosDistribucion(iCveEntidadFederativa: number | null = null): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.baseUrl}TecnicosDistribucion`, { params: this.alcance(iCveEntidadFederativa) });
  }

  // ==================== REVISIONES EN VIVO ====================

  // value: REDABI_OCRevisionEtapaDTO[]
  RevisionesEtapas(iCveEntidadFederativa: number | null = null): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.baseUrl}RevisionesEtapas`, { params: this.alcance(iCveEntidadFederativa) });
  }

  // value: REDABI_OCEnCorreccionDTO[]
  EnCorreccion(iCveEntidadFederativa: number | null = null): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.baseUrl}EnCorreccion`, { params: this.alcance(iCveEntidadFederativa) });
  }

  // ==================== CONFIGURACIÓN ====================

  // value: REDABI_OCConfigDTO[]
  Config(): Observable<ResponseApi> {
    if (!this.config$) {
      this.config$ = this.http.get<ResponseApi>(`${this.baseUrl}Config`).pipe(shareReplay(1));
    }
    return this.config$;
  }

  // ==================== ACTUALIZAR ====================

  // value: REDABI_OCActualizarDTO. Espera el cálculo (~20 s un estado, ~90 s el país); el tope de
  // 20 minutos llega como status:true con cResultado 'Tope'.
  Actualizar(iCveEntidadFederativa: number | null = null): Observable<ResponseApi> {
    const ruta = iCveEntidadFederativa ? `Actualizar/${iCveEntidadFederativa}` : 'Actualizar';
    return this.http.post<ResponseApi>(`${this.baseUrl}${ruta}`, {});
  }
}
