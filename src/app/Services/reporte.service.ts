import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import { ResponseApi } from '../Interfaces/response-api';

@Injectable({
  providedIn: 'root'
})
export class ReporteService {

  private urlApi: string = environment.endpoint + "Reporte/";

  constructor(private http: HttpClient) { }

  lista(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Lista`);
  }

  listaCompartidos(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}ListaCompartidos`);
  }

  ejecutar(cSP: string, iCveEntidadFederativa?: number): Observable<ResponseApi> {
    let url = `${this.urlApi}Ejecutar?cSP=${cSP}`;
    if (iCveEntidadFederativa !== undefined && iCveEntidadFederativa !== null) {
      url += `&iCveEntidadFederativa=${iCveEntidadFederativa}`;
    }
    return this.http.get<ResponseApi>(url);
  }

  exportarCSV(cSP: string, iCveEntidadFederativa?: number): Observable<Blob> {
    let url = `${this.urlApi}ExportarCSV?cSP=${cSP}`;
    if (iCveEntidadFederativa !== undefined && iCveEntidadFederativa !== null) {
      url += `&iCveEntidadFederativa=${iCveEntidadFederativa}`;
    }
    return this.http.get(url, { responseType: 'blob' });
  }

  exportarAvanceDocumentalProductorCSV(cSP: string, datos: string): Observable<Blob> {
    let url = `${this.urlApi}ExportarCSV?cSP=${cSP}&${datos}`;
    return this.http.get(url, { responseType: 'blob' });
  }
}
