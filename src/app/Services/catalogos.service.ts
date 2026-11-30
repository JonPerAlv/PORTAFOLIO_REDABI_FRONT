import { HttpHeaders, HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { shareReplay } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import { REDABICatRegimenHidricoDTO } from '../Interfaces/REDABI-cat-regimen-hidrico-dto';
import { ResponseApi } from '../Interfaces/response-api';

@Injectable({
  providedIn: 'root'
})
export class CatalogosService {
  private urlApi: string = environment.endpoint + 'Catalogos/';
  private httpOptions = {
    headers: new HttpHeaders({
      'Content-Type': 'application/json'
    })
  };

  private cacheMap = new Map<string, Observable<ResponseApi>>();

  constructor(private http: HttpClient) { }

  /**
   * Método auxilar para obtener un catálogo con caché memorizada (shareReplay)
   * Evita disparar peticiones HTTP duplicadas para CUALQUIER catálogo.
   */
  private getCached(url: string): Observable<ResponseApi> {
    if (!this.cacheMap.has(url)) {
      const obs$ = this.http.get<ResponseApi>(url).pipe(shareReplay(1));
      this.cacheMap.set(url, obs$);
    }
    return this.cacheMap.get(url)!;
  }

  /**
   * Limpia la caché de un catálogo específico o de todos si se modifica desde el panel de administración
   */
  limpiarCacheCatálogos(url?: string): void {
    if (url) {
      this.cacheMap.delete(url);
    } else {
      this.cacheMap.clear();
    }
  }

  Leer_Lista_Errores(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_Errores`);
  }

  /* [METODOS_LEGADOS_INACTIVOS - Descomentar si se requiere]
  // CatRegimenHidrico Endpoints
  REDABI_Editar_CatRegimenHidrico(item: REDABICatRegimenHidricoDTO): Observable<ResponseApi> {
    this.limpiarCacheCatálogos();
    return this.http.put<ResponseApi>(
      `${this.urlApi}REDABI_Editar_CatRegimenHidrico`,
      item,
      this.httpOptions
    );
  }

  REDABI_Registro_CatRegimenHidrico(item: REDABICatRegimenHidricoDTO): Observable<ResponseApi> {
    this.limpiarCacheCatálogos();
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_Registro_CatRegimenHidrico`,
      item,
      this.httpOptions
    );
  }
  */

  Leer_Lista_REDABI_CatRegimenHidrico(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatRegimenHidrico`);
  }

  Leer_Lista_REDABI_CatClima(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatClima`);
  }

  Leer_Lista_REDABI_CatSistemaProductivo(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatSistemaProductivo`);
  }

  Leer_Lista_REDABI_CatTextura(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatTextura`);
  }

  Leer_Lista_REDABI_CatPendientes(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatPendiente`);
  }

  Leer_Lista_REDABI_CatPhs(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatPh`);
  }

  Leer_Lista_REDABI_CatCes(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatCe`);
  }

  Leer_Lista_REDABI_CatOrps(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatOrp`);
  }

  Leer_Lista_REDABI_CatMateriasOrganicas(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatMateriaOrganica`);
  }

  Leer_Lista_REDABI_CatTipoComercializacion(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatTipoComercializacion`);
  }

  Leer_Lista_REDABI_CatSemillas(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatSemilla`);
  }

  Leer_Lista_REDABI_CatEtapa(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatEtapa`);
  }

  Leer_Lista_REDABI_CatPractica(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatPractica`);
  }

  Leer_Lista_REDABI_CatTipoManejo(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatTipoManejo`);
  }

  Leer_Lista_REDABI_CatInsumo(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatInsumo`);
  }

  Leer_Lista_REDABI_CatCicloAgricola(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatCicloAgricola`);
  }

  Leer_Lista_REDABI_CatColorSemilla(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatColorSemilla`);
  }

  Leer_Lista_REDABI_CatRegimenHidricoInst(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatRegimenHidricoInst`);
  }

  Leer_Lista_REDABI_CatRazaCultivo(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatRazaCultivo`);
  }

  Leer_Lista_REDABI_CatTipoSiniestro(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatTipoSiniestro`);
  }

  Leer_Lista_REDABI_CatPorcentajeSiniestro(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatPorcentajeSiniestro`);
  }

  Leer_Lista_REDABI_CatDestinoProduccion(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatDestinoProduccion`);
  }

  Leer_Lista_REDABI_CatMeses(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatMeses`);
  }

  Leer_Lista_REDABI_CatUnidad(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatUnidad`);
  }

  Leer_Lista_REDABI_CatLimiteRendimientoEntidad(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_CatLimiteRendimientoEntidad`);
  }

  Leer_Catalogos_Instrumento_Leche(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Catalogos_Instrumento_Leche`);
  }

  Leer_Catalogos_Instrumento_Frijol(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Catalogos_Instrumento_Frijol`);
  }

  Leer_Lista_REDABI_LaboresMaiz(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_LaboresMaiz`);
  }

  Leer_Lista_REDABI_LaboresFrijol(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Lista_REDABI_LaboresFrijol`);
  }

  Leer_Catalogos_Instrumento_Miel(): Observable<ResponseApi> {
    return this.getCached(`${this.urlApi}Leer_Catalogos_Instrumento_Miel`);
  }

  // Métodos adicionales de catálogos
  Leer_Lista_REDABI_CatCargoTecnico(bActivo?: boolean): Observable<ResponseApi> {
    const params = bActivo !== undefined ? `?bActivo=${bActivo}` : '';
    return this.http.get<ResponseApi>(
      `${this.urlApi}Leer_Lista_REDABI_CatCargoTecnico${params}`
    );
  }

  Leer_Lista_REDABI_CatCategoriaCultivo(bActivo?: boolean): Observable<ResponseApi> {
    const params = bActivo !== undefined ? `?bActivo=${bActivo}` : '';
    return this.http.get<ResponseApi>(
      `${this.urlApi}Leer_Lista_REDABI_CatCategoriaCultivo${params}`
    );
  }

  /* [METODO_LEGADO_INACTIVO - Descomentar si se requiere]
  Leer_Lista_REDABI_CatCicloAsignacion(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}Leer_Lista_REDABI_CatCicloAsignacion`
    );
  }
  */

  Leer_Lista_REDABI_CatCicloProductivo(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}Leer_Lista_REDABI_CatCicloProductivo`
    );
  }

  Leer_Lista_REDABI_CatCultivoSistema(iCveCategoriaCultivo: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}Leer_Lista_REDABI_CatCultivoSistema/${iCveCategoriaCultivo}`
    );
  }

  Leer_Lista_REDABI_CatCultivoSistemaCompleto(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}Leer_Lista_REDABI_CatCultivoSistemaCompleto`
    );
  }

  Leer_Lista_REDABI_CatEstatusOperacion(bActivo?: boolean): Observable<ResponseApi> {
    const params = bActivo !== undefined ? `?bActivo=${bActivo}` : '';
    return this.http.get<ResponseApi>(
      `${this.urlApi}Leer_Lista_REDABI_CatEstatusOperacion${params}`
    );
  }

  Leer_Lista_REDABI_CatEstatusOperacionCompleto(): Observable<ResponseApi> {
    return this.Leer_Lista_REDABI_CatEstatusOperacion();
  }

  /* [METODOS_LEGADOS_INACTIVOS - Descomentar si se requiere]
  Leer_Lista_REDABI_CatProgramaPertenencia(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}Leer_Lista_REDABI_CatProgramaPertenencia`
    );
  }

  Leer_Lista_REDABI_CatRegion(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}Leer_Lista_REDABI_CatRegion`
    );
  }

  REDABI_Registro_CatRegion(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_Registro_CatRegion`,
      item,
      this.httpOptions
    );
  }

  REDABI_Editar_CatRegion(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(
      `${this.urlApi}REDABI_Editar_CatRegion`,
      item,
      this.httpOptions
    );
  }
  */

  Leer_Lista_REDABI_CatRegionEntidad(iCveEntidadFederativa: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}Leer_Lista_REDABI_CatRegionEntidad/${iCveEntidadFederativa}`
    );
  }

  Leer_Lista_REDABI_CatLenguaIndigena(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}Leer_Lista_REDABI_CatLenguaIndigena`
    );
  }

  // ========================================
  // CRUD COMPLETO PARA NUEVOS CATÁLOGOS
  // ========================================
  
  /* [METODOS_LEGADOS_INACTIVOS - Descomentar si se requiere]
  // Régimen Agrario
  Leer_Lista_REDABI_CatRegimenAgrario(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}Leer_Lista_REDABI_CatRegimenAgrario`
    );
  }

  REDABI_Registro_CatRegimenAgrario(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_Registro_CatRegimenAgrario`,
      item,
      this.httpOptions
    );
  }

  REDABI_Editar_CatRegimenAgrario(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(
      `${this.urlApi}REDABI_Editar_CatRegimenAgrario`,
      item,
      this.httpOptions
    );
  }

  REDABI_Eliminar_CatRegimenAgrario(id: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(
      `${this.urlApi}REDABI_Eliminar_CatRegimenAgrario/${id}`
    );
  }
  */

  // Grupo Indígena
  Leer_Lista_REDABI_CatGrupoIndigena(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}Leer_Lista_REDABI_CatGrupoIndigena`
    );
  }

  // CatCargoTecnico
  REDABI_CatCargoTecnico_Upsert(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_CatCargoTecnico_Upsert`,
      item,
      this.httpOptions
    );
  }


  // CatPerfilAcademico
  Leer_Cat_PerfilAcademico(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}Leer_Cat_PerfilAcademico`
    );
  }

  REDABI_CatPerfilAcademico_Upsert(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_CatPerfilAcademico_Upsert`,
      item,
      this.httpOptions
    );
  }

  // CatEstatusAcademico
  Leer_Lista_REDABI_CatEstatusAcademico(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}Leer_Lista_REDABI_CatEstatusAcademico`
    );
  }

  REDABI_CatEstatusAcademico_Upsert(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_CatEstatusAcademico_Upsert`,
      item,
      this.httpOptions
    );
  }

  REDABI_Registro_CatEstatusAcademico(item: any): Observable<ResponseApi> {
    return this.REDABI_CatEstatusAcademico_Upsert(item);
  }

  REDABI_Editar_CatEstatusAcademico(item: any): Observable<ResponseApi> {
    return this.REDABI_CatEstatusAcademico_Upsert(item);
  }

  // CatGradoAcademico
  Leer_Lista_REDABI_CatGradoAcademico(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}Leer_Lista_REDABI_CatGradoAcademico`
    );
  }

  REDABI_CatGradoAcademico_Upsert(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_CatGradoAcademico_Upsert`,
      item,
      this.httpOptions
    );
  }

  REDABI_Registro_CatGradoAcademico(item: any): Observable<ResponseApi> {
    return this.REDABI_CatGradoAcademico_Upsert(item);
  }

  REDABI_Editar_CatGradoAcademico(item: any): Observable<ResponseApi> {
    return this.REDABI_CatGradoAcademico_Upsert(item);
  }

  // CatCategoriaCultivo
  REDABI_CatCategoriaCultivo_Upsert(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_CatCategoriaCultivo_Upsert`,
      item,
      this.httpOptions
    );
  }

  REDABI_Registro_CatCategoriaCultivo(item: any): Observable<ResponseApi> {
    return this.REDABI_CatCategoriaCultivo_Upsert(item);
  }

  REDABI_Editar_CatCategoriaCultivo(item: any): Observable<ResponseApi> {
    return this.REDABI_CatCategoriaCultivo_Upsert(item);
  }

  /* [METODOS_LEGADOS_INACTIVOS - Descomentar si se requiere]
  // CatCicloAsignacion
  REDABI_Registro_CatCicloAsignacion(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_Registro_CatCicloAsignacion`,
      item,
      this.httpOptions
    );
  }

  REDABI_Editar_CatCicloAsignacion(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(
      `${this.urlApi}REDABI_Editar_CatCicloAsignacion`,
      item,
      this.httpOptions
    );
  }

  // CatCicloProductivo
  REDABI_Registro_CatCicloProductivo(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_Registro_CatCicloProductivo`,
      item,
      this.httpOptions
    );
  }

  REDABI_Editar_CatCicloProductivo(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(
      `${this.urlApi}REDABI_Editar_CatCicloProductivo`,
      item,
      this.httpOptions
    );
  }
  */

  // CatCultivoSistema
  REDABI_CatCultivoSistema_Upsert(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_CatCultivoSistema_Upsert`,
      item,
      this.httpOptions
    );
  }

  REDABI_Registro_CatCultivoSistema(item: any): Observable<ResponseApi> {
    return this.REDABI_CatCultivoSistema_Upsert(item);
  }

  REDABI_Editar_CatCultivoSistema(item: any): Observable<ResponseApi> {
    return this.REDABI_CatCultivoSistema_Upsert(item);
  }

  /* [METODOS_LEGADOS_INACTIVOS - Descomentar si se requiere]
  // CatEstatusOperacion
  REDABI_Registro_CatEstatusOperacion(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_Registro_CatEstatusOperacion`,
      item,
      this.httpOptions
    );
  }

  REDABI_Editar_CatEstatusOperacion(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(
      `${this.urlApi}REDABI_Editar_CatEstatusOperacion`,
      item,
      this.httpOptions
    );
  }

  // CatProgramaPertenencia
  REDABI_Registro_CatProgramaPertenencia(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_Registro_CatProgramaPertenencia`,
      item,
      this.httpOptions
    );
  }

  REDABI_Editar_CatProgramaPertenencia(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(
      `${this.urlApi}REDABI_Editar_CatProgramaPertenencia`,
      item,
      this.httpOptions
    );
  }
  */

  // CatRazaMaiz
  REDABI_CatRazaMaiz_Upsert(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_CatRazaMaiz_Upsert`,
      item,
      this.httpOptions
    );
  }

  // CatSexo
  REDABI_CatSexo_Upsert(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_CatSexo_Upsert`,
      item,
      this.httpOptions
    );
  }

  /* [METODOS_LEGADOS_INACTIVOS - Descomentar si se requiere]
  // Faltantes: registros y ediciones para varios catálogos
  // CatCe
  REDABI_Registro_CatCe(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}REDABI_Registro_CatCe`, item, this.httpOptions);
  }

  REDABI_Editar_CatCe(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}REDABI_Editar_CatCe`, item, this.httpOptions);
  }

  // CatClima
  REDABI_Registro_CatClima(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}REDABI_Registro_CatClima`, item, this.httpOptions);
  }

  REDABI_Editar_CatClima(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}REDABI_Editar_CatClima`, item, this.httpOptions);
  }
  */

  // CatGrupoIndigena
  REDABI_CatGrupoIndigena_Upsert(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_CatGrupoIndigena_Upsert`,
      item,
      this.httpOptions
    );
  }

  REDABI_Registro_CatGrupoIndigena(item: any): Observable<ResponseApi> {
    return this.REDABI_CatGrupoIndigena_Upsert(item);
  }

  REDABI_Editar_CatGrupoIndigena(item: any): Observable<ResponseApi> {
    return this.REDABI_CatGrupoIndigena_Upsert(item);
  }

  /* [METODOS_LEGADOS_INACTIVOS - Descomentar si se requiere]
  // CatJornal
  REDABI_Registro_CatJornal(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}REDABI_Registro_CatJornal`, item, this.httpOptions);
  }

  REDABI_Editar_CatJornal(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}REDABI_Editar_CatJornal`, item, this.httpOptions);
  }
  */

  // CatLenguaIndigena
  REDABI_CatLenguaIndigena_Upsert(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_CatLenguaIndigena_Upsert`,
      item,
      this.httpOptions
    );
  }

  REDABI_Registro_CatLenguaIndigena(item: any): Observable<ResponseApi> {
    return this.REDABI_CatLenguaIndigena_Upsert(item);
  }

  REDABI_Editar_CatLenguaIndigena(item: any): Observable<ResponseApi> {
    return this.REDABI_CatLenguaIndigena_Upsert(item);
  }

  /* [METODOS_LEGADOS_INACTIVOS - Descomentar si se requiere]
  // CatMateriaOrganica
  REDABI_Registro_CatMateriaOrganica(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}REDABI_Registro_CatMateriaOrganica`, item, this.httpOptions);
  }

  REDABI_Editar_CatMateriaOrganica(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}REDABI_Editar_CatMateriaOrganica`, item, this.httpOptions);
  }

  // CatOrp
  REDABI_Registro_CatOrp(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}REDABI_Registro_CatOrp`, item, this.httpOptions);
  }

  REDABI_Editar_CatOrp(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}REDABI_Editar_CatOrp`, item, this.httpOptions);
  }

  // CatPendiente
  REDABI_Registro_CatPendiente(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}REDABI_Registro_CatPendiente`, item, this.httpOptions);
  }

  REDABI_Editar_CatPendiente(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}REDABI_Editar_CatPendiente`, item, this.httpOptions);
  }

  // CatPh
  REDABI_Registro_CatPh(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}REDABI_Registro_CatPh`, item, this.httpOptions);
  }

  REDABI_Editar_CatPh(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}REDABI_Editar_CatPh`, item, this.httpOptions);
  }



  // CatRegionEntidad
  REDABI_Registro_CatRegionEntidad(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}REDABI_Registro_CatRegionEntidad`, item, this.httpOptions);
  }

  REDABI_Editar_CatRegionEntidad(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}REDABI_Editar_CatRegionEntidad`, item, this.httpOptions);
  }

  // CatSistemaProductivo
  REDABI_Registro_CatSistemaProductivo(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}REDABI_Registro_CatSistemaProductivo`, item, this.httpOptions);
  }

  REDABI_Editar_CatSistemaProductivo(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}REDABI_Editar_CatSistemaProductivo`, item, this.httpOptions);
  }

  // CatSubSuelo
  REDABI_Registro_CatSubSuelo(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}REDABI_Registro_CatSubSuelo`, item, this.httpOptions);
  }

  REDABI_Editar_CatSubSuelo(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}REDABI_Editar_CatSubSuelo`, item, this.httpOptions);
  }

  // CatSuelo
  REDABI_Registro_CatSuelo(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}REDABI_Registro_CatSuelo`, item, this.httpOptions);
  }

  REDABI_Editar_CatSuelo(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}REDABI_Editar_CatSuelo`, item, this.httpOptions);
  }

  // CatTextura (registro ya existe? agregamos registro por si falta)
  REDABI_Registro_CatTextura(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}REDABI_Registro_CatTextura`, item, this.httpOptions);
  }

  REDABI_Editar_CatTextura(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(`${this.urlApi}REDABI_Editar_CatTextura`, item, this.httpOptions);
  }



  REDABI_Registro_CatTipoComercializacion(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_Registro_CatTipoComercializacion`,
      item,
      this.httpOptions
    );
  }

  REDABI_Editar_CatTipoComercializacion(item: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(
      `${this.urlApi}REDABI_Editar_CatTipoComercializacion`,
      item,
      this.httpOptions
    );
  }

  REDABI_Eliminar_CatTipoComercializacion(id: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(
      `${this.urlApi}REDABI_Eliminar_CatTipoComercializacion/${id}`
    );
  }


  REDABI_Eliminar_CatGrupoIndigena(id: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(
      `${this.urlApi}REDABI_Eliminar_CatGrupoIndigena/${id}`
    );
  }

  REDABI_Eliminar_CatLenguaIndigena(id: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(
      `${this.urlApi}REDABI_Eliminar_CatLenguaIndigena/${id}`
    );
  }
  */

  // --- NUEVOS CATÁLOGOS TÉCNICOS ---
  Leer_Lista_REDABI_CatPuesto(bActivo?: boolean): Observable<ResponseApi> {
    const params = bActivo !== undefined ? `?bActivo=${bActivo}` : '';
    return this.http.get<ResponseApi>(`${this.urlApi}Leer_Lista_REDABI_CatPuesto${params}`);
  }

  REDABI_CatPuesto_Upsert(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}REDABI_CatPuesto_Upsert`, item, this.httpOptions);
  }

  Leer_Lista_REDABI_CatUniversidad(iCveEntidadFederativa?: number, bActivo?: boolean): Observable<ResponseApi> {
    let queryParams = [];
    if (iCveEntidadFederativa !== undefined && iCveEntidadFederativa !== null) queryParams.push(`iCveEntidadFederativa=${iCveEntidadFederativa}`);
    if (bActivo !== undefined && bActivo !== null) queryParams.push(`bActivo=${bActivo}`);
    const query = queryParams.length > 0 ? `?${queryParams.join('&')}` : '';
    return this.http.get<ResponseApi>(`${this.urlApi}Leer_Lista_REDABI_CatUniversidad${query}`);
  }

  REDABI_CatUniversidad_Upsert(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}REDABI_CatUniversidad_Upsert`, item, this.httpOptions);
  }

  Seed_REDABI_CatUniversidad(): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}Seed_REDABI_CatUniversidad`, {}, this.httpOptions);
  }

  Leer_Lista_REDABI_CatHabitoCrecimiento(bActivo?: boolean): Observable<ResponseApi> {
    const params = bActivo !== undefined ? `?bActivo=${bActivo}` : '';
    return this.http.get<ResponseApi>(`${this.urlApi}Leer_Lista_REDABI_CatHabitoCrecimiento${params}`);
  }

  Leer_Lista_REDABI_CatTipoSuelo(bActivo?: boolean): Observable<ResponseApi> {
    const params = bActivo !== undefined ? `?bActivo=${bActivo}` : '';
    return this.http.get<ResponseApi>(`${this.urlApi}Leer_Lista_REDABI_CatTipoSuelo${params}`);
  }

  Leer_Lista_REDABI_CatTopoforma(bActivo?: boolean): Observable<ResponseApi> {
    const params = bActivo !== undefined ? `?bActivo=${bActivo}` : '';
    return this.http.get<ResponseApi>(`${this.urlApi}Leer_Lista_REDABI_CatTopoforma${params}`);
  }

  Leer_Lista_REDABI_CatPosesion(bActivo?: boolean): Observable<ResponseApi> {
    const params = bActivo !== undefined ? `?bActivo=${bActivo}` : '';
    return this.http.get<ResponseApi>(`${this.urlApi}Leer_Lista_REDABI_CatPosesion${params}`);
  }

  Leer_Lista_REDABI_CatInstrumentoAcreditaPosesion(bActivo?: boolean): Observable<ResponseApi> {
    const params = bActivo !== undefined ? `?bActivo=${bActivo}` : '';
    return this.http.get<ResponseApi>(`${this.urlApi}Leer_Lista_REDABI_CatInstrumentoAcreditaPosesion${params}`);
  }

  Leer_Lista_REDABI_CatEstadosTerreno(bActivo?: boolean): Observable<ResponseApi> {
    const params = bActivo !== undefined ? `?bActivo=${bActivo}` : '';
    return this.http.get<ResponseApi>(`${this.urlApi}Leer_Lista_REDABI_CatEstadoTerreno${params}`);
  }

  Leer_Lista_REDABI_CatTipoCultivo(bActivo?: boolean): Observable<ResponseApi> {
    const params = bActivo !== undefined ? `?bActivo=${bActivo}` : '';
    return this.http.get<ResponseApi>(`${this.urlApi}Leer_Lista_REDABI_CatTipoCultivo${params}`);
  }

  GetLocalidades(iCveEntidad: number, iCveMunicipio: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Localidades/${iCveEntidad}/${iCveMunicipio}`);
  }

  GetCatColorCalabaza(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}CatColorCalabaza`);
  }

  GetCatRazaCalabaza(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}CatRazaCalabaza`);
  }

  GetCatOtrosCultivos(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}CatOtrosCultivos`);
  }

  GetCatPersonasDependen(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}CatPersonasDependen`);
  }

  GetCatMesesProduccion(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}CatMesesProduccion`);
  }

  Leer_Lista_REDABI_CatRazaMaiz(bActivo?: boolean): Observable<ResponseApi> {
    const params = bActivo !== undefined ? `?bActivo=${bActivo}` : '';
    return this.http.get<ResponseApi>(`${this.urlApi}Leer_Lista_REDABI_CatRazaMaiz${params}`);
  }

  getGenericCatalog(endpointName: string): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}${endpointName}`);
  }

  upsertGenericCatalog(endpointName: string, payload: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}${endpointName}`, payload, this.httpOptions);
  }

  deleteGenericCatalog(endpointName: string, id: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(`${this.urlApi}${endpointName}/${id}`);
  }

  // Configuraciones Dinámicas del Sistema
  Leer_ConfiguracionSistema(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Leer_ConfiguracionSistema`);
  }

  Leer_ConfiguracionSistema_PorClave(cClave: string): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Leer_ConfiguracionSistema_PorClave/${cClave}`);
  }

  Guardar_ConfiguracionSistema(item: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}Guardar_ConfiguracionSistema`, item, this.httpOptions);
  }
}


