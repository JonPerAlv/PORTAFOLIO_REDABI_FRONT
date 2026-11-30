import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import { ResponseApi } from 'src/app/Interfaces/response-api';

@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  private urlApi: string = environment.endpoint + "Dashboard/";

  constructor(private http: HttpClient) { }

   obtenerConteosDashboardNC(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}ObtenerConteosDashboardNC`);
  }
  
  obtenerDashboardGeneral(iCveEntidadFederativa?: number): Observable<ResponseApi> {
    const params = iCveEntidadFederativa ? `?iCveEntidadFederativa=${iCveEntidadFederativa}` : '';
    return this.http.get<ResponseApi>(`${this.urlApi}ObtenerDashboardGeneral${params}`);
  }

  obtenerDashboardDetalle(iCveEntidadFederativa?: number): Observable<ResponseApi> {
    const params = iCveEntidadFederativa ? `?iCveEntidadFederativa=${iCveEntidadFederativa}` : '';
    return this.http.get<ResponseApi>(`${this.urlApi}ObtenerDashboardDetalle${params}`);
  }

  obtenerDashboardDetalleTecnicos(iCveEntidadFederativa: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}ObtenerDashboardDetalleTecnicos?iCveEntidadFederativa=${iCveEntidadFederativa}`);
  }

  obtenerConteosReportes(iCveEntidadFederativa?: number): Observable<ResponseApi> {
    const params = iCveEntidadFederativa ? `?iCveEntidadFederativa=${iCveEntidadFederativa}` : '';
    return this.http.get<ResponseApi>(`${this.urlApi}ObtenerConteosReportes${params}`);
  }

  // cReporte: TARJETAS, COMITES o MENOS10. value: una lista de filas por hoja del Excel.
  reporte(cReporte: string, iCveEntidadFederativa?: number): Observable<ResponseApi> {
    const params = iCveEntidadFederativa ? `?iCveEntidadFederativa=${iCveEntidadFederativa}` : '';
    return this.http.get<ResponseApi>(`${this.urlApi}Reporte/${cReporte}${params}`);
  }
}
