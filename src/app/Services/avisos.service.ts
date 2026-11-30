import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import { ResponseApi } from '../Interfaces/response-api';

export interface AvisoDTO {
  iCveAviso: number;
  cTitulo: string;
  cContenido: string;
  cTipo: string; // VIGENTE, INFORMATIVO, PROGRAMADO
  dFechaRegistro?: string;
  iCveUsuario?: number;
  dFechaVigencia?: string | null;
  bActivo: boolean;
  bRequiereConfirmacion?: boolean;
  bConfirmadoPorMi?: boolean;
  dFechaConfirmacionPorMi?: string | null;
  iTotalConfirmaciones?: number;
}

export interface AvisoConfirmacionDTO {
  iCveAvisoConfirmacion: number;
  iCveAviso: number;
  iCveUsuario: number;
  cNombreCompleto?: string;
  cUsuario?: string;
  cDescRol?: string;
  dFechaConfirmacion: string;
}

@Injectable({
  providedIn: 'root'
})
export class AvisosService {
  private urlApi: string = environment.endpoint + 'Avisos/';
  private httpOptions = {
    headers: new HttpHeaders({
      'Content-Type': 'application/json'
    })
  };

  constructor(private http: HttpClient) { }

  listar(soloActivos: boolean = true): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Listar?soloActivos=${soloActivos}`);
  }

  obtener(id: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Obtener/${id}`);
  }

  upsert(aviso: AvisoDTO): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}Upsert`, aviso, this.httpOptions);
  }

  eliminar(id: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(`${this.urlApi}Eliminar/${id}`);
  }

  confirmarLectura(id: number, iRespuesta?: number): Observable<ResponseApi> {
    const body = (iRespuesta !== undefined && iRespuesta !== null) ? { iRespuesta } : {};
    return this.http.post<ResponseApi>(`${this.urlApi}ConfirmarLectura/${id}`, body, this.httpOptions);
  }

  consultarConfirmaciones(id: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}ConsultarConfirmaciones/${id}`);
  }
}
