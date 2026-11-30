import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import { ResponseApi } from 'src/app/Interfaces/response-api';

@Injectable({
  providedIn: 'root'
})
export class ProductorService {
  private urlApi: string = environment.endpoint + "Productor/";

  constructor(private http: HttpClient) { }

  lista(iCveTecnico?: number, iCveComunidad?: number, bActivo: boolean = true): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Lista?iCveTecnico=${iCveTecnico || ''}&iCveComunidad=${iCveComunidad || ''}&bActivo=${bActivo}`);
  }

  reincorporar(id: number, usuario: number, cMotivo: string): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}Reincorporar/${id}/${usuario}`, { cMotivo });
  }

  crear(modelo: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}Crear`, modelo);
  }

  editar(modelo: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}Editar`, modelo);
  }

  eliminar(id: number, usuarioBaja: number, cMotivo?: string): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(`${this.urlApi}Eliminar/${id}/${usuarioBaja}`, { params: cMotivo ? { cMotivo } : {} });
  }

  migrar(origen: number, destino: number, usuario: number, motivo: string): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}Migrar?origen=${origen}&destino=${destino}&usuario=${usuario}&motivo=${motivo}`, {});
  }

  esPeriodoValido(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}EsPeriodoValido`);
  }

  listaPeriodos(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}ListaPeriodos`);
  }

  gestionarPeriodo(modelo: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}GestionarPeriodo`, modelo);
  }

 

  listaParcelas(idProductor: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${environment.endpoint}Parcelas/ListaPorProductor/${idProductor}`);
  }

  guardarProductorPrograma(modelo: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${environment.endpoint}Catalogos/REDABI_ProductorPrograma_Guardar`, modelo);
  }

  eliminarProductorPrograma(iCveProductor: number, iCvePrograma: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(`${environment.endpoint}Catalogos/REDABI_ProductorPrograma_Eliminar/${iCveProductor}/${iCvePrograma}`);
  }

  obtenerProductorProgramas(iCveProductor: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${environment.endpoint}Catalogos/Leer_Lista_REDABI_ProductorPrograma/${iCveProductor}`);
  }

  crearParcela(modelo: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${environment.endpoint}Parcelas/Crear`, modelo);
  }

  obtenerSiguienteClaveMAIC(iCveComunidad: number, iCveEntidad: number, iCveMunicipio: number, cLocalidad: string): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${environment.endpoint}Parcelas/ObtenerSiguienteClaveMAIC/${iCveComunidad}/${iCveEntidad}/${iCveMunicipio}/${encodeURIComponent(cLocalidad)}`);
  }

  editarParcela(modelo: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${environment.endpoint}Parcelas/Editar`, modelo);
  }

  eliminarParcela(idParcela: number, usuarioBaja: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(`${environment.endpoint}Parcelas/Eliminar/${idParcela}/${usuarioBaja}`);
  }

  listaVariedades(iCveParcela: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${environment.endpoint}Parcelas/Variedades_Listar/${iCveParcela}`);
  }

  crearVariedad(modelo: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${environment.endpoint}Parcelas/Variedades_Crear`, modelo);
  }

  editarVariedad(modelo: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${environment.endpoint}Parcelas/Variedades_Editar`, modelo);
  }

  eliminarVariedad(id: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(`${environment.endpoint}Parcelas/Variedades_Eliminar/${id}`);
  }

  listaCultivosAsociados(iCveParcela: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${environment.endpoint}Parcelas/CultivosAsociados_Listar/${iCveParcela}`);
  }

  crearCultivoAsociado(modelo: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${environment.endpoint}Parcelas/CultivosAsociados_Crear`, modelo);
  }

  editarCultivoAsociado(modelo: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${environment.endpoint}Parcelas/CultivosAsociados_Editar`, modelo);
  }

  eliminarCultivoAsociado(id: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(`${environment.endpoint}Parcelas/CultivosAsociados_Eliminar/${id}`);
  }

  generarFolioAnexo(idProductor: number): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}GenerarFolioAnexo/${idProductor}`, {});
  }

  obtenerPorId(id: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}ObtenerPorId/${id}`);
  }

  marcarExpedienteCompleto(idProductor: number, bCompleto: boolean): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}MarcarExpedienteCompleto/${idProductor}/${bCompleto}`, {});
  }
}
