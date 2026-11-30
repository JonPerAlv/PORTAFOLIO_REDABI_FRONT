import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { UsuarioService } from 'src/app/Services/usuario.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { MIGUsuariosLoginDTO } from 'src/app/Interfaces/migusuarios-login-dto';
import { MIGService } from 'src/app/Services/mig.service';
import { SecurityService } from 'src/app/Services/security.service';

@Component({
    selector: 'app-login',
    templateUrl: './login.component.html',
    styleUrls: ['./login.component.css'],
    standalone: false
})
export class LoginComponent implements OnInit {
  formularioLogin!: FormGroup;
  ocultarPassword = true;
  mostrarLoading = false;
  requiere2FA = false;
  codigo2FA = '';
  usuarioLoginData: any = null;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private usuarioServicio: UsuarioService,
    private _UtilidadService: UtilidadService,
    private migService: MIGService,
    private _SecurityService: SecurityService,
  ) {
this.formularioLogin = this.fb.group({
      cUsuario: ['', Validators.required],
      cPassword: ['', Validators.required],
    });
  }

  async ngOnInit(): Promise<void> {
await this.verificarConexion();

    const usuario = this._UtilidadService.obtenerSesionUsuarioStorage();
// No redirigir automáticamente - dejar que el usuario navegue manualmente
    // o que el routing lo maneje correctamente
    /*
    if (this._SecurityService.IsAuthorized && usuario) {
const token = this._SecurityService.GetToken();
      if (token) {
        this.usuarioServicio.ValidarToken(token).subscribe({
          next: (res) => {
            if (res.status && res.value) {
this.router.navigate(['/pages/Inicio']);
            } else {
              console.warn('⚠️ Token detectado pero inválido, limpiando sesión');
              this._SecurityService.LogOff();
              this._UtilidadService.eliminarSesionUsuario();
            }
          },
          error: () => {
            this._SecurityService.LogOff();
            this._UtilidadService.eliminarSesionUsuario();
          }
        });
      }
    }
    */
  }

  async verificarConexion(): Promise<void> {
try {
const apiConexion = await this.migService.verificarConexionAPI().toPromise();
if (apiConexion?.status) {
const bdConexion = await this.migService.verificarConexionBD().toPromise();
if (!bdConexion?.status || bdConexion?.value !== 1) {
          console.warn('⚠️ BD no disponible, redirigiendo a sinServicio');
          this.router.navigate(['sinServicio']);
        } else {
}
      } else {
        console.warn('⚠️ API no disponible, redirigiendo a sinServicio');
        this.router.navigate(['sinServicio']);
      }
    } catch (error) {
      console.error('❌ Error en verificar conexión:', error);
      this.router.navigate(['sinServicio']);
    }
}

  async iniciarSesion(): Promise<void> {
    if (this.mostrarLoading || this.formularioLogin.invalid) {
      return;
    }
    this.mostrarLoading = true;
  
    const request: MIGUsuariosLoginDTO = {
      cUsuario: this.formularioLogin.value.cUsuario,
      cPassword: this.formularioLogin.value.cPassword,
    };
try {
await this._UtilidadService.eliminarSesionUsuario();
await this._UtilidadService.eliminarSesionListaPermisosRol();
this._SecurityService.LogOff();
this.usuarioServicio.iniciarSesion(request).subscribe({
        next: async (data) => {
          if (data.status && data.value) {
            
            
            if (!data.value.token) {
              console.error('❌ No se recibió token en la respuesta');
              this._UtilidadService.mostrarAlerta('No se recibió un token válido', 'Error!');
              this.mostrarLoading = false;
              return;
            }
            this.usuarioServicio.Verificar2FAHabilitado(data.value.iCveUsuario).subscribe({
              next: async (res2fa) => {
                const config2FA = res2fa.value;
                if (config2FA && config2FA.bHabilitado) {
                  this.requiere2FA = true;
                  this.usuarioLoginData = data.value;
                  this.GenerarToken2FA();
                  this.mostrarLoading = false;
                } else {
                  await this.completarLogin(data.value);
                }
              },
              error: async (err2fa) => {
                console.error('❌ Error al verificar 2FA:', err2fa);
                this._UtilidadService.mostrarAlerta('No fue posible validar la configuración de seguridad (2FA). Intente de nuevo.', 'Error de seguridad');
                this.mostrarLoading = false;
              }
            });
            
          } else {
            console.warn('⚠️ Login fallido - Respuesta del servidor:', data);
            // Solo registrar intento fallido si NO es un error de bloqueo
            if (!data.msg?.includes('bloqueado')) {
              this.usuarioServicio.RegistrarIntentoFallido({ cUsuario: this.formularioLogin.value.cUsuario, cIP: '127.0.0.1' }).subscribe({
                next: (resIntento) => {
                  let mensajeFinal = data.msg;
                  if (resIntento.status && resIntento.value) {
                    const intentos = resIntento.value.iCantidadIntentos;
                    if (intentos >= 5) {
                      mensajeFinal = "Usuario bloqueado temporalmente por demasiados intentos fallidos. Intente de nuevo en 5 minutos.";
                    } else {
                      mensajeFinal = `${data.msg} (Intento ${intentos} de 5)`;
                    }
                  }
                  this._UtilidadService.mostrarAlerta(mensajeFinal, 'Error!');
                },
                error: () => {
                  this._UtilidadService.mostrarAlerta(data.msg, 'Error!');
                }
              });
            } else {
              this._UtilidadService.mostrarAlerta(data.msg, 'Error!');
            }
            this.mostrarLoading = false;
          }
        },
        error: (error) => {
          console.error('❌ ERROR en la petición de login:', error);
              this._UtilidadService.mostrarAlerta('Error de conexión con el servidor', 'Error de RED');
          this.mostrarLoading = false;
        }
      });
    } catch (error) {
      console.error('❌ EXCEPCIÓN en iniciarSesion:', error);
      this.mostrarLoading = false;
    }
}

  async completarLogin(userData: any) {
 
    
    await this._UtilidadService.guardarSesionUsuario(userData);
    
    // 🔍 DEBUG: Verificar datos después de guardar
    const datosGuardados = this._UtilidadService.obtenerSesionUsuarioStorage();
  
    
    await this._SecurityService.SetAuthData(userData.token);
this.usuarioServicio.LeerRolPermisos(userData.iCveRol).subscribe({
      next: async (data2) => {
if (data2.status && data2.value) {
await this._UtilidadService.guardarSesionPermisosRol(data2.value);
this.router.navigate(['pages']);
} else {
          console.warn('⚠️ No hay registros de Rol:', data2);
          this._UtilidadService.mostrarAlerta('No hay registros de Rol asignados', 'Error!');
        }
        this.mostrarLoading = false;
      },
      error: (errorRol) => {
        console.error('❌ Error al leer Permisos de Rol:', errorRol);
          this._UtilidadService.mostrarAlerta('Error al leer Permisos de Rol', 'Error!');
        this.mostrarLoading = false;
      }
    });
this.usuarioServicio.RegistrarLoginExitoso({ cUsuario: userData.cUsuario, cIP: '127.0.0.1', iCveUsuario: userData.iCveUsuario }).subscribe({
      next: () => {},
      error: (err) => console.error('⚠️ Error al registrar login exitoso:', err)
    });
}

  async verificar2FA() {
    if (this.mostrarLoading || !this.codigo2FA || this.codigo2FA.length < 5) {
      console.warn('⚠️ Código 2FA inválido o petición en proceso');
      return;
    }
    this.mostrarLoading = true;
this.usuarioServicio.ValidarTokenVerificacion({ iCveUsuario: this.usuarioLoginData.iCveUsuario, cToken: this.codigo2FA }).subscribe({
      next: async (res) => {
if (res.status && res.value) {
await this.completarLogin(this.usuarioLoginData);
        } else {
          console.warn('⚠️ Token 2FA inválido o expirado');
          this.usuarioServicio.IntentoVerificacionFallido(this.usuarioLoginData.iCveUsuario).subscribe();
          this._UtilidadService.mostrarAlerta('Código 2FA incorrecto o expirado.', 'Error 2FA');
          this.mostrarLoading = false;
        }
      },
      error: (err2fa) => {
        console.error('❌ Error en ValidarTokenVerificacion:', err2fa);
          this.mostrarLoading = false;
      }
    });
}

  GenerarToken2FA() {
    this.usuarioServicio.GenerarTokenVerificacion({ iCveUsuario: this.usuarioLoginData.iCveUsuario, cIP: '127.0.0.1' }).subscribe({
      next: (_resToken) => {
        this._UtilidadService.mostrarAlerta('Se envió el código a su correo. Si no lo ve en su bandeja de entrada, revise su carpeta de Spam.', 'Verificación 2FA');
      },
      error: (errToken) => {
        console.error('❌ Error al generar token 2FA:', errToken);
        this._UtilidadService.mostrarAlerta('No se pudo enviar el código de verificación. Intente de nuevo.', 'Error');
      }
    });
  }

  reenviarCodigo() {
    if (!this.usuarioLoginData) return;
    this.mostrarLoading = true;
    this.usuarioServicio.GenerarTokenVerificacion({ iCveUsuario: this.usuarioLoginData.iCveUsuario, cIP: '127.0.0.1' }).subscribe({
      next: (_resToken) => {
        this._UtilidadService.mostrarAlerta('Se reenvió el código de verificación. Recuerde revisar también su carpeta de Spam.', 'Código Reenviado');
        this.mostrarLoading = false;
      },
      error: (errToken) => {
        console.error('❌ Error al reenviar token 2FA:', errToken);
        this._UtilidadService.mostrarAlerta('No se pudo reenviar el código. Intente de nuevo.', 'Error');
        this.mostrarLoading = false;
      }
    });
  }

  onError(error: string) {
    
  }
}



