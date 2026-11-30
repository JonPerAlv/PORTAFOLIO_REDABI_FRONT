import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import { ResponseApi } from 'src/app/Interfaces/response-api';
import { REDABIDeclararSembrandoVidaDTO, REDABIDescargarCartasSembrandoVidaDTO } from 'src/app/Interfaces/REDABI-sembrando-vida-dto';

import { shareReplay } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class ComunidadesService {
  private urlApi: string = environment.endpoint + 'Comunidades/';
  private cacheMap = new Map<string, Observable<ResponseApi>>();

  constructor(private http: HttpClient) { }

  private getCached(url: string): Observable<ResponseApi> {
    if (!this.cacheMap.has(url)) {
      this.cacheMap.set(url, this.http.get<ResponseApi>(url).pipe(shareReplay(1)));
    }
    return this.cacheMap.get(url)!;
  }

  limpiarCache(): void {
    this.cacheMap.clear();
  }

  lista(iCveTecnico?: number, bActivo: boolean = true): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Lista?iCveTecnico=${iCveTecnico || ''}&bActivo=${bActivo}`);
  }

  detalle(id: number, forceRefresh: boolean = false): Observable<ResponseApi> {
    const url = `${this.urlApi}Detalle/${id}`;
    if (forceRefresh) {
      this.cacheMap.delete(url);
    }
    return this.getCached(url);
  }

  obtenerParcelasProductoresComunidad(id: number): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}ParcelasProductoresComunidad/${id}`);
  }

  crear(modelo: any): Observable<ResponseApi> {
    this.limpiarCache();
    return this.http.post<ResponseApi>(`${this.urlApi}Crear`, modelo);
  }

  editar(modelo: any): Observable<ResponseApi> {
    this.limpiarCache();
    return this.http.put<ResponseApi>(`${this.urlApi}Editar`, modelo);
  }

  eliminar(id: number, usuarioBaja: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(`${this.urlApi}Eliminar/${id}/${usuarioBaja}`);
  }

  reactivar(id: number): Observable<ResponseApi> {
    this.limpiarCache();
    return this.http.put<ResponseApi>(`${this.urlApi}Reactivar/${id}`, {});
  }

  transferirComunidad(request: { iCveComunidad: number; iCveTecnicoDestino: number; iCveUsuarioCambio: number; cMotivo: string }): Observable<ResponseApi> {
    this.limpiarCache();
    return this.http.post<ResponseApi>(`${this.urlApi}TransferirComunidad`, request);
  }

  caracteristicas(id: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Caracteristicas/${id}`);
  }

  listaModulos(iCveComunidad: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${environment.endpoint}ModulosInnovacion/ListaPorComunidad/${iCveComunidad}`);
  }

  crearModulo(modelo: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${environment.endpoint}ModulosInnovacion/Crear`, modelo);
  }

  editarModulo(modelo: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${environment.endpoint}ModulosInnovacion/Editar`, modelo);
  }

  eliminarModulo(id: number, usuarioBaja: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(`${environment.endpoint}ModulosInnovacion/Eliminar/${id}/${usuarioBaja}`);
  }

  validarCoordenadas(lat: number, lon: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}ValidarCoordenadas/${lat}/${lon}`);
  }

  obtenerSiguienteClave(entidad: number, municipio: number, localidad: string): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}ObtenerSiguienteClave/${entidad}/${municipio}/${localidad}`);
  }

  marcarExpedienteCompleto(iCveComunidad: number, bCompleto: boolean): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}MarcarExpedienteCompleto/${iCveComunidad}/${bCompleto}`, {});
  }

  generarActaComite(idComunidad: number): Observable<Blob> {
    return this.http.get(`${this.urlApi}GenerarActaComite/${idComunidad}`, { responseType: 'blob' });
  }

  generarActaComitePdf(idComunidad: number): Observable<Blob> {
    return this.http.get(`${this.urlApi}GenerarActaComitePdf/${idComunidad}`, { responseType: 'blob' });
  }

  generarValidacionTerritorialParcelaAnexoIII(iCveParcela: number): Observable<Blob> {
    return this.http.get(`${this.urlApi}GenerarValidacionTerritorialParcelaAnexoIII/${iCveParcela}`, { responseType: 'blob' });
  }

  generarValidacionTerritorialParcelaAnexoIIIPdf(iCveParcela: number): Observable<Blob> {
    return this.http.get(`${this.urlApi}GenerarValidacionTerritorialParcelaAnexoIIIPdf/${iCveParcela}`, { responseType: 'blob' });
  }

  generarConvenioConcertacionAnexoVII(idComunidad: number): Observable<Blob> {
    return this.http.get(`${this.urlApi}GenerarConvenioConcertacionAnexoVII/${idComunidad}`, { responseType: 'blob' });
  }

  generarConvenioConcertacionAnexoVIIPdf(idComunidad: number): Observable<Blob> {
    return this.http.get(`${this.urlApi}GenerarConvenioConcertacionAnexoVIIPdf/${idComunidad}`, { responseType: 'blob' });
  }

  obtenerDatosAnexoVII(idComunidad: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}ObtenerDatosAnexoVII/${idComunidad}`);
  }

  guardarAnexoVII(request: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}GuardarAnexoVII`, request);
  }

  validarElegibilidadTarjeta(idComunidad: number): Observable<ResponseApi> {
    const timestamp = Date.now();
    return this.http.get<ResponseApi>(`${this.urlApi}ValidarElegibilidadTarjeta/${idComunidad}?_t=${timestamp}`);
  }

  guardarDatosComiteTitular(request: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}GuardarDatosComiteTitular`, request);
  }

  // ==================== SEMBRANDO VIDA ====================
  // value: REDABISembrandoVidaProductorDTO[]
  sembrandoVida(idComunidad: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}SembrandoVida/${idComunidad}`);
  }

  // value: boolean
  declararSi(iCveProductor: number): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}SembrandoVida/DeclararSi/${iCveProductor}`, {});
  }

  // request: REDABIDeclararSembrandoVidaDTO
  declararSembrandoVida(idComunidad: number, request: REDABIDeclararSembrandoVidaDTO): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}DeclararSembrandoVida/${idComunidad}`, request);
  }

  // value: REDABISembrandoVidaCartaListaDTO[]
  cartasSembrandoVidaLista(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}SembrandoVida/CartasLista`);
  }

  // Cartas Sembrando Vida (descarga masiva de cartas en documento Word por técnico)
  descargarCartasSembrandoVida(request: REDABIDescargarCartasSembrandoVidaDTO): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}DescargarCartasSembrandoVida`, request);
  }
}
