import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { ConfigService } from './config.service';
import { ResponseApi } from '../Interfaces/response-api';

@Injectable({
  providedIn: 'root'
})
export class NotificacionesService {
  private urlApi: string = '';

  // La campana vive en el layout; las páginas leen su número y piden abrirla por aquí.
  cantidadCampana$ = new BehaviorSubject<number>(0);
  abrirCampana$ = new Subject<void>();

  constructor(private http: HttpClient, private configService: ConfigService) {
    this.urlApi = this.configService.endpoint + 'Notificaciones/';
  }

  Contar(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Contar`);
  }

  Listar(iPagina: number = 1): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Listar?iPagina=${iPagina}`);
  }

  MarcarVistas(): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}MarcarVistas`, {});
  }

  Responder(iCveNotificacion: number, iRespuesta: number): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}Responder/${iCveNotificacion}`, { iRespuesta });
  }
}
