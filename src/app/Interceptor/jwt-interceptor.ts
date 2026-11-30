import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpRequest, HttpHandler, HttpEvent, HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { SecurityService } from '../Services/security.service';
import { Router } from '@angular/router';
import { UtilidadService } from '../Reutilizable/utilidad.service';

@Injectable()
export class JwtInterceptor implements HttpInterceptor {
  constructor(
    private securityService: SecurityService,
    private utilidadService: UtilidadService,
    private router: Router
  ) {}

  intercept(
    request: HttpRequest<unknown>,
    next: HttpHandler
  ): Observable<HttpEvent<unknown>> {
    // Lista de rutas a excluir
    const excludedUrls: string[] = [
      'assets/', // para assets y json locales
      '/login',
      'VerificarConexionAPI',
      'VerificarConexionBD',
      'IniciarSesion',
      'config.json'
    ];

    // Si la URL contiene alguna de las rutas excluidas, se omite el interceptor
    const shouldSkip = excludedUrls.some(url => request.url.includes(url));

    if (shouldSkip) {
      return next.handle(request);
    }

    const token: string | null = this.securityService.GetToken();

    let req = request;

    if (token) {
      req = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`,
        },
      });
    }

    return next.handle(req).pipe(
      tap((event: HttpEvent<any>) => {
        // Si la respuesta incluye un nuevo token, actualizarlo en todos los almacenes de sesión
        if (event instanceof HttpResponse) {
          const newToken = event.headers.get('X-New-Token');
          const tokenRenewed = event.headers.get('X-Token-Renewed');
          
          if (newToken && tokenRenewed === 'true') {
            this.updateToken(newToken);
          }
          
          const tokenExpired = event.headers.get('X-Token-Expired');
          if (tokenExpired === 'true') {
            console.warn('⚠️ Token expirado detectado por el servidor');
            this.handleLogout('Token expirado');
          }
        }
      }),
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401) {
          console.error('❌ Token inválido o expirado (401)');
          this.handleLogout('Sesión expirada');
        }
        return throwError(() => error);
      })
    );
  }

  /**
   * Actualiza el token en el storage de sesión y local canónicos de REDABI
   */
  private updateToken(newToken: string): void {
    if (!newToken) return;

    try {
      // 1. Actualizar en SecurityService (sessionStorage 'authData')
      this.securityService.SetAuthData(newToken);

      // 2. Actualizar en localStorage 'TOKEN_JWT'
      localStorage.setItem('TOKEN_JWT', JSON.stringify(newToken));

      // 3. Actualizar en localStorage 'usuario' si existe el objeto de sesión
      const usuarioStr = localStorage.getItem('usuario');
      if (usuarioStr) {
        const usuario = JSON.parse(usuarioStr);
        usuario.Token = newToken;
        usuario.token = newToken;
        localStorage.setItem('usuario', JSON.stringify(usuario));
      }

      console.log('🔄 Token JWT renovado automáticamente y persistido con éxito en REDABI');
    } catch (error) {
      console.error('❌ Error al actualizar token renovado:', error);
    }
  }

  /**
   * Maneja el cierre de sesión canónico
   */
  private handleLogout(reason: string): void {
    try {
      this.securityService.LogOff();
    } catch (e) {
      console.warn('Error en SecurityService.LogOff:', e);
    }

    try {
      this.utilidadService.cerrarSesion();
    } catch (e) {
      console.warn('Error en UtilidadService.cerrarSesion:', e);
      this.router.navigate(['/login']);
    }
  }
}
