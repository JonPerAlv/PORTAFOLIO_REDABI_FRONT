import { Injectable, inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router } from '@angular/router';
import { SecurityService } from '../Services/security.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { UsuarioService } from '../Services/usuario.service';
import { map, catchError, of } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AuthGuard implements CanActivate {
  constructor(
    private router: Router,
    private _SecurityService: SecurityService,
    private _UsuarioService: UsuarioService,
    private _UtilidadService: UtilidadService
  ) {}

  async canActivate(route?: ActivatedRouteSnapshot): Promise<boolean> {
    try {
      const usuario = await this._UtilidadService.obtenerSesionUsuarioStorage();
      const routeName = route.data['name'];
      const permisos =
        this._UtilidadService.obtenerSesionListaPermisosRolStorage();

      // Validación de token
      const token = await this._SecurityService.GetToken();
      
      if (
        !token ||
        !usuario ||
        !this._SecurityService.IsAuthorized ||
        !usuario ||
        !permisos
      ) {
        this.router.navigate(['/login']);
        return false;
      } else {
        if (!this.isValidRouteName(routeName)) {
          this.router.navigate(['/pages/MIG_SinPermiso']);
          return false;
        } else {
            if (
              ['MIG_SinPermiso', 'login', 'Inicio', 'MIG_TecnicoInicio', 'MIG_NCInicio', 'MIG_EEInicio', 'MIG_DatosUsuario', 'REDABI_DatosTecnico'].includes(routeName) ||
              this.hasAccess(routeName, permisos) ||
              // Administrador (solo rol 0) tiene acceso total a todos los módulos y catálogos
              Number(usuario.iCveRol) === 0
            ) {
            if (token) {
              return new Promise<boolean>((resolve) => {
                this._UsuarioService
                  .ValidarToken(token)
                  .pipe(
                    map((data) => {
                      if (data.value) {
                        resolve(true);
                      } else {
                        this.router.navigate(['/login']);
                        resolve(false);
                      }
                    }),
                    catchError((error) => {
                      this.router.navigate(['/login']);
                      return of(false);
                    })
                  )
                  .subscribe();
              });
            } else {
              this.router.navigate(['/login']);
              return false;
            }
          }
        }
      }

      this.router.navigate(['/pages/MIG_SinPermiso']);
      return false;
    } catch (error) {
      this.router.navigate(['/login']);
      return false;
    }
  }

  private isValidRouteName(routeName: string): boolean {
    const invalidValues = [
      '',
      'undefined',
      'null',
      'false',
      '0',
      'NaN',
      '[]',
      '{}',
      'XX',
    ];
    return !invalidValues.includes(routeName);
  }

  private hasAccess(routeName: string, permisos: any[]): boolean {
    // Filtrar permisos con rutas públicas que no deberían estar en la tabla
    const rutasPublicasInvalidas = ['login', 'sinServicio'];
    if (rutasPublicasInvalidas.includes(routeName)) {
      return false;
    }
    
    return permisos.some(
      (permiso) => 
        Boolean(permiso.bAcceso) && 
        (permiso.cRuta === routeName || 
         (permiso.cRuta && routeName && permiso.cRuta.endsWith(routeName)) ||
         (permiso.cRuta && routeName && routeName.endsWith(permiso.cRuta)))
    );
  }
}
