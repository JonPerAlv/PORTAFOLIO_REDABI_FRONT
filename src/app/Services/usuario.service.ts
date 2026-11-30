import { Injectable } from '@angular/core';

import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ResponseApi } from '../Interfaces/response-api';
import { MIGUsuariosLoginDTO } from '../Interfaces/migusuarios-login-dto';
import { MIGUsuariosAccesoDTO } from '../Interfaces/migusuarios-acceso-dto';
import { environment } from 'src/environments/environment';
import { CambioPasswordDTO } from '../Interfaces/mig-cambio-password.interface';
import { MIGUsuariosDTO } from '../Interfaces/migusuarios-dto';
import { REDABILeerListaUsuariosDTO } from '../Interfaces/REDABI-leer-lista-usuarios-dto';

import { ConfigService } from './config.service';

const httpOption = {
  headers: new HttpHeaders({
    'Content-Type': 'application/json',
  }),
};
@Injectable({
  providedIn: 'root',
})
export class UsuarioService {

  private get urlApi(): string {
    return this.configService.endpoint + 'Usuario/';
  }
  private httpOptions = {
    headers: new HttpHeaders({
      'Content-Type': 'application/json'
    })
  };
  constructor(private http: HttpClient, private configService: ConfigService) {}

  detalle(iCveUsuario: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}Detalle/${iCveUsuario}`,
      httpOption
    );
  }

  iniciarSesion(request: MIGUsuariosLoginDTO): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}IniciarSesion`,
      request,
      httpOption
    );
  }

  LeerPermisos(iCveUsuario: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}LeerPermisos/${iCveUsuario}`
    );
  }

  LeerRolPermisos(iCveRol: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}LeerRolPermisos/${iCveRol}`
    );
  }

  renewToken(request: MIGUsuariosAccesoDTO): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}RenewToken`,
      request,
      httpOption
    );
  }

  RestartUsuariosPass(): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(
      `${this.urlApi}RestartUsuariosPass`,
      {},
      httpOption
    );
  }

  ValidarToken(token: string): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}ValidarToken?token=${token}`)
  }

  cambiarPassword(item: CambioPasswordDTO): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(
      `${this.urlApi}cambiarPassword`,
      item,
      this.httpOptions
    );
  }

  MIG_Usuario_EditarEmail(updateData: MIGUsuariosDTO) {
    return this.http.post<ResponseApi>(
      `${this.urlApi}MIG_Usuario_EditarEmail`,
      updateData,
      this.httpOptions
    );
  }

  EditarUsuario(updateData: MIGUsuariosDTO) {
    return this.http.post<ResponseApi>(
      `${this.urlApi}Editar`,
      updateData,
      this.httpOptions
    );
  }

  REDABI_LeerListaUsuarios(iCveEntidadFederativa: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}REDABI_LeerListaUsuarios/${iCveEntidadFederativa}`
    );
  }


  REDABI_RestaurarPassword(usuario: REDABILeerListaUsuariosDTO) {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_RestaurarPassword`,
      usuario,
      this.httpOptions
    );
  }

    REDABI_RestaurarUsuarioEstatus(usuario: REDABILeerListaUsuariosDTO) {
    return this.http.post<ResponseApi>(
      `${this.urlApi}REDABI_RestaurarUsuarioEstatus`,
      usuario,
      this.httpOptions
    );
  }

  ValidarBloqueo(cUsuario: string): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}ValidarBloqueo/${cUsuario}`);
  }

  RegistrarIntentoFallido(req: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}RegistrarIntentoFallido`, req);
  }

  RegistrarLoginExitoso(req: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}RegistrarLoginExitoso`, req);
  }

  Verificar2FAHabilitado(iCveUsuario: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(`${this.urlApi}Verificar2FAHabilitado/${iCveUsuario}`);
  }

  Configurar2FA(config: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}Configurar2FA`, config);
  }

  GenerarTokenVerificacion(req: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}GenerarTokenVerificacion`, req);
  }

  ValidarTokenVerificacion(req: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}ValidarTokenVerificacion`, req);
  }

  IntentoVerificacionFallido(iCveUsuario: number): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(`${this.urlApi}IntentoVerificacionFallido/${iCveUsuario}`, {});
  }
}

