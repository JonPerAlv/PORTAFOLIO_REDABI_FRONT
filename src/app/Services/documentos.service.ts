import { Injectable } from '@angular/core';
import { HttpClient, HttpEvent } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ConfigService } from './config.service';
import { ResponseApi } from '../Interfaces/response-api';

export interface CartaSembrandoVidaDetalle {
  iCveCartaFirmada: number;
  cFileId: string;
  cNombreArchivo: string;
  dFechaRegistro: string;
  cUsuarioRegistro: string;
}

export interface CartaSembrandoVidaRespuesta {
  bEnLista: boolean;
  carta: CartaSembrandoVidaDetalle | null;
}

export interface REDABISembrandoVidaDocumentoSuspensionDTO {
  iCveDocumentoSuspension: number;
  iCveProductor: number;
  iTipoDocumento: number;
  cNombreArchivo: string;
  dFechaRegistro: string;
  cUsuarioRegistro: string;
}

@Injectable({
  providedIn: 'root'
})
export class DocumentosService {
  private urlApi: string = '';

  constructor(private http: HttpClient, private configService: ConfigService) {
    this.urlApi = this.configService.endpoint + 'Documentos/';
  }

  CartaSembrandoVida(iCveProductor: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}CartaSembrandoVida/${iCveProductor}`);
  }

  SubirCartaSembrandoVida(formData: FormData): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}SubirCartaSembrandoVida`, formData);
  }

  EliminarCartaSembrandoVida(iCveCartaFirmada: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(`${this.urlApi}EliminarCartaSembrandoVida/${iCveCartaFirmada}`);
  }

  SuspensionSembrandoVida(iCveComunidad: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}SuspensionSembrandoVida/${iCveComunidad}`);
  }

  SubirSuspensionSembrandoVida(formData: FormData): Observable<HttpEvent<ResponseApi>> {
    return this.http.post<ResponseApi>(`${this.urlApi}SubirSuspensionSembrandoVida`, formData, { reportProgress: true, observe: 'events' });
  }

  EliminarSuspensionSembrandoVida(iCveDocumentoSuspension: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(`${this.urlApi}EliminarSuspensionSembrandoVida/${iCveDocumentoSuspension}`);
  }

  DescargarSuspensionSembrandoVida(iCveDocumentoSuspension: number): Observable<Blob> {
    return this.http.get(`${this.urlApi}DescargarSuspensionSembrandoVida/${iCveDocumentoSuspension}`, { responseType: 'blob' });
  }
}
