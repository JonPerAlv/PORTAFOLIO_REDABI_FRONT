import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import { ResponseApi } from '../Interfaces/response-api';

import { ConfigService } from './config.service';

@Injectable({
  providedIn: 'root'
})
export class TecnicosService {
  private get baseUrl(): string {
    return this.configService.endpoint + 'Tecnicos/';
  }

  constructor(private http: HttpClient, private configService: ConfigService) { }

  // ==================== CRUD BÁSICO ====================

  Leer_V_DatosTecnico(iCveTecnico: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.baseUrl}Leer_V_DatosTecnico/${iCveTecnico}`);
  }

  REDABI_Leer_Lista_V_DatosTecnico(filtros: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.baseUrl}REDABI_Leer_Lista_V_DatosTecnico`, filtros);
  }

  REDABI_Leer_Lista_V_DatosTecnico_Conteos(filtros: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.baseUrl}REDABI_Leer_Lista_V_DatosTecnico_Conteos`, filtros);
  }

  REDABI_ADD_V_DatosTecnico(tecnico: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.baseUrl}REDABI_ADD_V_DatosTecnico`, tecnico);
  }

  REDABI_Editar_V_DatosTecnico(tecnico: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.baseUrl}REDABI_Editar_V_DatosTecnico`, tecnico);
  }

  /* [METODO_LEGADO_INACTIVO - Descomentar si se requiere]
  REDABI_ADD_List_DatosTecnico(tecnicos: any[]): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.baseUrl}REDABI_ADD_List_DatosTecnico`, tecnicos);
  }
  */

  // ==================== VALIDACIÓN Y ESTATUS ====================

  REDABI_ValidarTecnico(tecnico: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.baseUrl}REDABI_ValidarTecnico`, tecnico);
  }

  REDABI_Actualizar_EstatusTecnico(tecnico: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.baseUrl}REDABI_Actualizar_EstatusTecnico`, tecnico);
  }

  REDABI_DarDeBajaTecnico(tecnico: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.baseUrl}REDABI_DarDeBajaTecnico`, tecnico);
  }

  REDABI_ReincorporarTecnico(tecnico: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.baseUrl}REDABI_ReincorporarTecnico`, tecnico);
  }

  /* [METODOS_LEGADOS_INACTIVOS - Descomentar si se requiere]
  // ==================== PRODUCTORES ====================

  REDABI_ConteoProductoresXTecnico(tecnico: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.baseUrl}REDABI_ConteoProductoresXTecnico`, tecnico);
  }

  REDABI_LeerProductoresXTecnico(tecnico: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.baseUrl}REDABI_LeerProductoresXTecnico`, tecnico);
  }

  REDABI_LeerProductoresXTecnicoXAsignacion(tecnico: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.baseUrl}REDABI_LeerProductoresXTecnicoXAsignacion`, tecnico);
  }

  // ==================== REASIGNACIONES ====================

  REDABI_ReasignarProductores(cambio: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.baseUrl}REDABI_ReasignarProductores`, cambio);
  }

  REDABI_ReasignarTodoTecnico(cambio: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.baseUrl}REDABI_ReasignarTodoTecnico`, cambio);
  }

  // ==================== DASHBOARD ====================

  REDABI_Tecnico_DASH_Asignacion(iCveTecnico: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.baseUrl}REDABI_Tecnico_DASH_Asignacion/${iCveTecnico}`);
  }

  REDABI_Tecnico_DASH_Overview(iCveTecnico: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.baseUrl}REDABI_Tecnico_DASH_Overview/${iCveTecnico}`);
  }

  // ==================== MAPEO Y UBICACIÓN ====================

  REDABI_VisorDireccionTecnico(tecnico: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.baseUrl}REDABI_VisorDireccionTecnico`, tecnico);
  }

  REDABI_MapeoPredioProductoresXTecnico(tecnico: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.baseUrl}REDABI_MapeoPredioProductoresXTecnico`, tecnico);
  }
  */

  // ==================== ENTIDADES/MUNICIPIOS SECUNDARIOS ====================

  REDABI_InsertTecnicoEntidadMunicipioSecundario(data: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.baseUrl}REDABI_InsertTecnicoEntidadMunicipioSecundario`, data);
  }

  REDABI_GetTecnicoEntidadesMunicipiosSecundarios(iCveTecnico: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.baseUrl}REDABI_GetTecnicoEntidadesMunicipiosSecundarios/${iCveTecnico}`);
  }

  REDABI_UpdateTecnicoEntidadMunicipioSecundario(data: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.baseUrl}REDABI_UpdateTecnicoEntidadMunicipioSecundario`, data);
  }

  REDABI_DeleteTecnicoEntidadMunicipioSecundario(data: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.baseUrl}REDABI_DeleteTecnicoEntidadMunicipioSecundario`, data);
  }

  REDABI_Leer_Lista_UbicacionesAdicionales(iCveTecnico: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.baseUrl}REDABI_Leer_Lista_UbicacionesAdicionales/${iCveTecnico}`);
  }

  REDABI_Upsert_UbicacionAdicional(data: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.baseUrl}REDABI_Upsert_UbicacionAdicional`, data);
  }

  REDABI_Eliminar_UbicacionAdicional(iCveTecnicoUbicacion: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(`${this.baseUrl}REDABI_Eliminar_UbicacionAdicional/${iCveTecnicoUbicacion}`);
  }

  // ==================== ECAS ====================
  
  REDABI_ReasignarEcas(cambio: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.baseUrl.replace('Tecnicos/', 'ECAS/')}REDABI_ReasignarEcas`, cambio);
  }

  // ==================== CATÁLOGOS NUEVOS ====================
  
  REDABI_Leer_Lista_CatSexo(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.baseUrl}REDABI_Leer_Lista_CatSexo`);
  }

  REDABI_Leer_Lista_CatGradoAcademico(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.baseUrl}REDABI_Leer_Lista_CatGradoAcademico`);
  }

  REDABI_Leer_Lista_CatEstatusAcademico(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.baseUrl}REDABI_Leer_Lista_CatEstatusAcademico`);
  }

  REDABI_EnviarCorreoInscripcion(iCveTecnicos: number[]): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.baseUrl}REDABI_EnviarCorreoInscripcion`, iCveTecnicos);
  }
}

