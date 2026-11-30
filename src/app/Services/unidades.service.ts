import { Injectable } from '@angular/core';

import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ResponseApi } from '../Interfaces/response-api';
import { CatEntidadFederativaDTO } from '../Interfaces/cat-entidad-federativa-dto';
import { environment } from 'src/environments/environment';
import { CatMunicipioDTO } from '../Interfaces/cat-municipio-dto';

import { shareReplay } from 'rxjs/operators';

const httpOption = {
  headers: new HttpHeaders({
    'Contend-Type': 'application/json',
  }),
};
@Injectable({
  providedIn: 'root',
})
export class UnidadesService {
  private urlApi: string = environment.endpoint + 'Unidades/';
  private cacheMap = new Map<string, Observable<ResponseApi>>();

  constructor(private http: HttpClient) {}

  private getCached(url: string): Observable<ResponseApi> {
    if (!this.cacheMap.has(url)) {
      this.cacheMap.set(url, this.http.get<ResponseApi>(url).pipe(shareReplay(1)));
    }
    return this.cacheMap.get(url)!;
  }

  limpiarCache(): void {
    this.cacheMap.clear();
  }

  Leer_CatEntidadFederativa(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_CatEntidadFederativa`);
  }

  Leer_CatEntidadFederativa_Todas(): Observable<ResponseApi> {
    return this.getCached(
      `${environment.endpoint}Catalogos/Leer_CatEntidadFederativa_Todas`
    );
  }

  Leer_CatMunicipios(iCveEntidadFederativa: number): Observable<ResponseApi> {
    return this.getCached(
      `${this.urlApi}Leer_CatMunicipios/${iCveEntidadFederativa}`
    );
  }

  Leer_CatCultivoPredominante(): Observable<ResponseApi> {
    return this.getCached(
      `${environment.endpoint}Catalogos/Leer_Lista_REDABI_CatCultivoPredominante`
    );
  }

  /* [METODOS_LEGADOS_INACTIVOS - Descomentar si se requiere]
  RegistroCatEntidadFederativa(request: CatEntidadFederativaDTO): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}RegistroCatEntidadFederativa`,
      request,
      httpOption
    );
  }

  Editar_CatEntidadFederativa(
    request: CatEntidadFederativaDTO
  ): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(
      `${this.urlApi}Editar_CatEntidadFederativa`,
      request,
      httpOption
    );
  }

  Registro_CatMunicipio(request: CatMunicipioDTO): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}Registro_CatMunicipio`,
      request,
      httpOption
    );
  }

  Editar_CatMunicipio(request: CatMunicipioDTO): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}Editar_CatMunicipio`,
      request,
      httpOption
    );
  }

  // ==================== UBICACIÓN ====================

  PRONAT_ObtenerEntidadXUbicacion(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}PRONAT_ObtenerEntidadXUbicacion`,
      item,
      httpOption
    );
  }
  */

  TransferirProductorComunidad(payload: { iCveProductor: number; iCveComunidadNueva: number; iCveUsuarioCambio: number; cMotivo: string }): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${environment.endpoint}Productor/TransferirProductorComunidad`,
      payload,
      httpOption
    );
  }
}
