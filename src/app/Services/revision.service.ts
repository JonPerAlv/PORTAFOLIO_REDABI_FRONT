import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import { ResponseApi } from '../Interfaces/response-api';

export interface NotificacionItem {
  cCategoria: string;
  iCveComunidad: number;
  cNombreComunidad: string;
  iTotalObservaciones: number;
  dFechaReciente?: string;
  cRolEmisor?: string;
  cResumenObservacion?: string;
}

export interface NotificacionesCampana {
  total: number;
  paraCorregir: NotificacionItem[];
  teRegresaron: NotificacionItem[];
  expedientesEnBandeja: number;
}

export interface EdicionRevisionItem {
  cObjeto: string;
  iCveObjeto: number;
  iCveTipoDocumento: number | null;
  bPermitido: boolean;
  cEtapa: string | null;
}

/** Qué está bloqueado de una comunidad en revisión (Revision/EdicionPermitida). Lo que no viene
 *  en la lista nunca se bloquea; sin revisión activa cEtapa es null y todo se permite. */
export class EdicionRevision {
  readonly cEtapa: string | null;
  private readonly permitido = new Map<string, boolean>();

  constructor(lista: EdicionRevisionItem[] = []) {
    this.cEtapa = lista.find(x => !!x.cEtapa)?.cEtapa || null;
    lista.forEach(x => this.permitido.set(EdicionRevision.clave(x.cObjeto, x.iCveObjeto, x.iCveTipoDocumento), x.bPermitido));
  }

  get enRevision(): boolean { return !!this.cEtapa; }

  puede(cObjeto: string, iCveObjeto: number, iCveTipoDocumento: number | null = null): boolean {
    return this.permitido.get(EdicionRevision.clave(cObjeto, iCveObjeto, iCveTipoDocumento)) !== false;
  }

  private static clave(cObjeto: string, id: number, tipo: number | null): string {
    return `${cObjeto}|${Number(id)}|${tipo ?? ''}`;
  }
}

export const NOMBRE_ETAPA_REVISION: { [etapa: string]: string } = {
  CZ: 'Coordinador de Zona', ESTATAL: 'N23 Estatal', SUB: 'Subgerencia Territorial',
  NACIONAL: 'N23 Nacional', VALIDADO: 'Avanza', PAGADA: 'Pagada'
};

export interface FiltrosListaRevision {
  cPestana?: string | null;
  iCveEntidadFederativa?: number | null;
  iCveMunicipio?: number | null;
  iCveTecnico?: number | null;
  iCveZona?: number | null;
  iCveRevisor?: number | null;
  cBusqueda?: string | null;
  iPagina?: number;
  iTamPagina?: number;
}

export interface RenglonRevision {
  iCveComunidad: number;
  cObjeto: string;
  iCveObjeto: number;
  iCveTipoDocumento?: number | null;
}

@Injectable({
  providedIn: 'root'
})
export class RevisionService {
  private urlApi: string = environment.endpoint + 'Revision/';
  private urlAsignacion: string = environment.endpoint + 'Asignacion/';

  constructor(private http: HttpClient) {}

  // ==================== PRIMERA REVISIÓN ====================

  Lista(filtros: FiltrosListaRevision): Observable<ResponseApi> {
    let params = new HttpParams();
    Object.entries(filtros).forEach(([clave, valor]) => {
      if (valor !== null && valor !== undefined && valor !== '') {
        params = params.set(clave, String(valor));
      }
    });
    return this.http.get<ResponseApi>(`${this.urlApi}Lista`, { params });
  }

  Detalle(iCveComunidad: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Detalle/${iCveComunidad}`);
  }

  EdicionPermitida(iCveComunidad: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}EdicionPermitida/${iCveComunidad}`);
  }

  Reporte(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Reporte`);
  }

  GuardarPersonasProductoras(iCveComunidad: number, iPersonasProductoras: number): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}PersonasProductoras`, { iCveComunidad, iPersonasProductoras });
  }

  /** dFechaFin opcional (inclusive); igual a dFecha o ausente = un solo día. */
  DescargarReporteAvanzaDia(dFecha: string, dFechaFin?: string): Observable<Blob> {
    return this.http.get(`${this.urlApi}ReporteAvanzaDia`, {
      params: dFechaFin && dFechaFin !== dFecha ? { dFecha, dFechaFin } : { dFecha },
      responseType: 'blob'
    });
  }

  /** dFechaFin opcional (inclusive); igual a dFecha o ausente = un solo día. */
  DescargarReporteNoAvanzaDia(dFecha: string, dFechaFin?: string): Observable<Blob> {
    return this.http.get(`${this.urlApi}ReporteNoAvanzaDia`, {
      params: dFechaFin && dFechaFin !== dFecha ? { dFecha, dFechaFin } : { dFecha },
      responseType: 'blob'
    });
  }

  Renglon(renglon: RenglonRevision, bSinObservacion: boolean): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}Renglon`, { ...renglon, bSinObservacion });
  }

  Observacion(renglon: RenglonRevision, cObservacion: string): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}Observacion`, { ...renglon, cObservacion });
  }

  Dictaminar(iCveObservacion: number, bAtendida: boolean, cObservacion?: string): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}Dictaminar/${iCveObservacion}`, { bAtendida, cObservacion });
  }

  /** Bitácora de qué hizo el usuario con un PDF. Usuario y rol salen del token. */
  ConsultaDocumento(consulta: {
    cAccion: 'VISOR' | 'PESTANA' | 'DESCARGA' | 'ZIP_REVISION';
    iCveComunidad: number | null;
    cObjeto?: string | null; iCveObjeto?: number | null; iCveTipoDocumento?: number | null;
    iCveDocumento?: number | null; cGoogleDriveFileId?: string | null; iSegundos?: number | null;
  }): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}ConsultaDocumento`, consulta);
  }

  Aprobar(iCveComunidad: number): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}Aprobar/${iCveComunidad}`, {});
  }

  MandarCorreccion(iCveComunidad: number): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}MandarCorreccion/${iCveComunidad}`, {});
  }

  QuitarObservacion(iCveObservacion: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(`${this.urlApi}Observacion/${iCveObservacion}`);
  }

  EnviarCorreccion(iCveComunidad: number): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}EnviarCorreccion/${iCveComunidad}`, {});
  }

  Enviar(iCveComunidad: number): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}Enviar/${iCveComunidad}`, {});
  }

  Retirar(iCveComunidad: number): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}Retirar/${iCveComunidad}`, {});
  }

  // ==================== ASIGNACIÓN DEL JEFE ====================

  /** status:false (50070) = el usuario no es jefe de su etapa. */
  Bandeja(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Bandeja`);
  }

  AsignarLote(iCveUsuarioDestino: number, comunidades: number[]): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}AsignarLote`, { iCveUsuarioDestino, comunidades });
  }

  /** dFecha en formato yyyy-MM-dd. */
  Seguimiento(dFecha: string): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Seguimiento`, { params: { dFecha } });
  }

  Corte(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Corte`);
  }

  /** cHora 'HH:mm'; null = cerrar el corte ahora. */
  GuardarCorte(cHora: string | null): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}Corte`, { cHora });
  }

  notificaciones(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Notificaciones`);
  }

  Filtros(iCveEntidadFederativa: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Filtros`, { params: { iCveEntidadFederativa } });
  }

  // ==================== APERTURAS PARA EDICIÓN ====================

  Aperturas(iCveComunidad: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Aperturas/${iCveComunidad}`);
  }

  /** cBloque: 'COMUNIDAD' | 'TITULARES'. */
  AbrirApertura(iCveComunidad: number, cBloque: string, iDias: number, cMotivo: string): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}Apertura`, { iCveComunidad, cBloque, iDias, cMotivo });
  }

  CerrarApertura(iCveApertura: number): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}Apertura/Cerrar/${iCveApertura}`, {});
  }

  // ==================== ASIGNACIÓN DE TÉCNICOS AL CZ ====================

  TecnicosCZ(iCveEntidadFederativa: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlAsignacion}TecnicosCZ`, { params: { iCveEntidadFederativa } });
  }

  GuardarTecnicosCZ(iCveUsuario: number, iCveEntidadFederativa: number, tecnicos: number[]): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlAsignacion}TecnicosCZ/${iCveUsuario}`, { iCveEntidadFederativa, tecnicos });
  }
}
