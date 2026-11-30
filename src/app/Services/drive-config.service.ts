import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import { ResponseApi } from '../Interfaces/response-api';

export interface ConfiguracionDrive {
  iCveConfiguracionDrive: number;
  cNombreUnidad: string;
  cDriveId?: string | null;
  cFolderIdProductor: string;
  cFolderIdComunidad: string;
  bActivo: boolean;
  dFechaRegistro: string;
  dFechaLlenado?: string | null;
  cObservaciones?: string | null;
}

export interface NuevaConfiguracionDrive {
  cNombreUnidad: string;
  cDriveId?: string | null;
  cFolderIdProductor: string;
  cFolderIdComunidad: string;
  cObservaciones?: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class DriveConfigService {
  private urlApi: string = environment.endpoint + 'Documentos/';
  private httpOptions = {
    headers: new HttpHeaders({
      'Content-Type': 'application/json'
    })
  };

  constructor(private http: HttpClient) { }

  listar(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}ListarConfiguracionesDrive`);
  }

  activarNueva(dto: NuevaConfiguracionDrive): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}ActivarNuevaConfiguracionDrive`, dto, this.httpOptions);
  }

  upsert(dto: ConfiguracionDrive): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}UpsertConfiguracionDrive`, dto, this.httpOptions);
  }
}
