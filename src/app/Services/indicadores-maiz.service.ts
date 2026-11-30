import { Injectable } from '@angular/core';
import { HttpClient, HttpEvent, HttpParams } from '@angular/common/http';
import { Observable, shareReplay } from 'rxjs';
import { ResponseApi } from '../Interfaces/response-api';
import { IMInstrumentoDTO } from '../Interfaces/REDABI-IM-dto';
import { ConfigService } from './config.service';

@Injectable({
  providedIn: 'root'
})
export class IndicadoresMaizService {
  private get baseUrl(): string {
    return this.configService.endpoint + 'IndicadoresMaiz/';
  }

  private catalogos$: Observable<ResponseApi> | null = null;
  public tutorialFotoVistoEnSesion = false;

  constructor(private http: HttpClient, private configService: ConfigService) { }

  Catalogos(bSoloActivos: boolean = true): Observable<ResponseApi> {
    if (bSoloActivos && this.catalogos$) {
      return this.catalogos$;
    }
    const params = new HttpParams().set('bSoloActivos', String(bSoloActivos));
    const req$ = this.http.get<ResponseApi>(`${this.baseUrl}Catalogos`, { params });
    if (bSoloActivos) {
      this.catalogos$ = req$.pipe(shareReplay(1));
      return this.catalogos$;
    }
    return req$;
  }

  Modulos(iCveCiclo: number | null = null): Observable<ResponseApi> {
    let params = new HttpParams();
    if (iCveCiclo) params = params.set('iCveCiclo', iCveCiclo);
    return this.http.get<ResponseApi>(`${this.baseUrl}Modulos`, { params });
  }

  Instrumento(iCveParcela: number, iCveCiclo: number | null = null): Observable<ResponseApi> {
    let params = new HttpParams();
    if (iCveCiclo) params = params.set('iCveCiclo', iCveCiclo);
    return this.http.get<ResponseApi>(`${this.baseUrl}Instrumento/${iCveParcela}`, { params });
  }

  Guardar(iCveInstrumento: number, dto: IMInstrumentoDTO): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.baseUrl}Guardar/${iCveInstrumento}`, dto);
  }

  Finalizar(iCveInstrumento: number): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.baseUrl}Finalizar/${iCveInstrumento}`, {});
  }

  Reabrir(iCveInstrumento: number): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.baseUrl}Reabrir/${iCveInstrumento}`, {});
  }

  SubirFotoConProgreso(iCveInstrumento: number, file: File): Observable<HttpEvent<ResponseApi>> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.post<ResponseApi>(`${this.baseUrl}Foto/${iCveInstrumento}`, formData, {
      reportProgress: true,
      observe: 'events'
    });
  }

  DescargarFotoBlob(iCveInstrumento: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}Foto/${iCveInstrumento}`, { responseType: 'blob' });
  }
}
