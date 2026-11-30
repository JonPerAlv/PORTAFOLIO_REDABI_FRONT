import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import { ResponseApi } from '../Interfaces/response-api';
import { CambioPasswordDTO } from '../Interfaces/mig-cambio-password.interface';
import { CatPerfilAcademicoDTO } from '../Interfaces/cat-perfil-academico-dto';

@Injectable({
  providedIn: 'root',
})
export class MIGService {
  private urlApi: string = environment.endpoint + 'MIG/';
  private httpOptions = {
    headers: new HttpHeaders({
      'Content-Type': 'application/json'
    })
  };
  currentVersion: string;
  constructor(private http: HttpClient) {}

  verificarConexionAPI(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}VerificarConexionAPI`);
  }

  verificarConexionBD(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}VerificarConexionBD`);
  }

  Leer_Cat_PerfilAcademico(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${environment.endpoint}Catalogos/Leer_Cat_PerfilAcademico`);
  }

  /* [METODOS_LEGADOS_INACTIVOS - Descomentar si se requiere]
  Editar_Cat_PerfilAcademico(item: CatPerfilAcademicoDTO): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(
      `${this.urlApi}Editar_Cat_PerfilAcademico`,
      item,
      this.httpOptions
    );
  }

  RegistroCat_PerfilAcademico(item: CatPerfilAcademicoDTO): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}RegistroCat_PerfilAcademico`,
      item,
      this.httpOptions
    );
  }
  */

public initVersionCheck() {
    this.http.get<{ version: string }>('assets/version.json').subscribe(versionObj => {
      const newVersion = versionObj.version;
      this.currentVersion = localStorage.getItem('appVersion') || '';

      if (this.currentVersion && this.currentVersion !== newVersion) {
        if (confirm('¡Nueva versión disponible! ¿Deseas recargar la página?')) {
          localStorage.setItem('appVersion', newVersion);
          window.location.reload();
        }
      } else {
        localStorage.setItem('appVersion', newVersion);
      }
    });
  }



}
