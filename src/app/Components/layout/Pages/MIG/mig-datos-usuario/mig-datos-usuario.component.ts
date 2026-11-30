import { Component, OnInit, ViewEncapsulation } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { VUsuarioRolDetalleDTO } from 'src/app/Interfaces/vusuario-rol-detalle-dto';
import { UsuarioService } from 'src/app/Services/usuario.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { CambioPasswordDTO } from 'src/app/Interfaces/mig-cambio-password.interface';
import Swal from 'sweetalert2';
import { DatePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { MIGUsuariosDTO } from 'src/app/Interfaces/migusuarios-dto';

@Component({
    selector: 'app-mig-datos-usuario',
    templateUrl: './mig-datos-usuario.component.html',
    styleUrls: ['./mig-datos-usuario.component.css'],
    providers: [DatePipe],
    standalone: false,
    encapsulation: ViewEncapsulation.None
})
export class MIGDatosUsuarioComponent implements OnInit {
  usuario: VUsuarioRolDetalleDTO | null = null;
  emailForm: FormGroup;
  nombreForm: FormGroup;
  passwordForm: FormGroup;
  isEditingEmail = false;
  isEditingNombre = false;
  isLoading = false;

  showCurrentPassword = false;
  showNewPassword = false;
  showConfirmPassword = false;

  // 2FA
  config2FAEnabled = false;
  isSaving2FA = false;

  constructor(
    private fb: FormBuilder,
    private usuarioService: UsuarioService,
    private _UtilidadService: UtilidadService,
    private datePipe: DatePipe
  ) { 
    // Inicialización de formularios
    this.emailForm = this.fb.group({
      email: ['', [Validators.required, Validators.email, Validators.pattern(/.*@.*\..*/)]]
    });

    this.nombreForm = this.fb.group({
      nombrePersona: ['', Validators.required]
    });

    this.passwordForm = this.fb.group({
      cPasswordActual: ['', Validators.required],
      cPasswordNuevo: ['', [Validators.required, Validators.minLength(8)]],
      cPasswordConfirmacion: ['', Validators.required]
    }, { validator: this.passwordMatchValidator });
  }

  async ngOnInit(): Promise<void> {
    await this.loadUsuario();
  }

  private obtenerIdUsuario(): number | null {
    if (this.usuario?.iCveUsuario !== undefined && this.usuario?.iCveUsuario !== null) {
      return Number(this.usuario.iCveUsuario);
    }
    const usuarioSesion = this._UtilidadService.obtenerSesionUsuarioStorage();
    if (usuarioSesion?.iCveUsuario !== undefined && usuarioSesion?.iCveUsuario !== null) {
      return Number(usuarioSesion.iCveUsuario);
    }
    if (usuarioSesion?.idUsuario !== undefined && usuarioSesion?.idUsuario !== null) {
      return Number(usuarioSesion.idUsuario);
    }
    return null;
  }

  async loadUsuario(): Promise<void> {
    try {
      const usuarioUS = this._UtilidadService.obtenerSesionUsuarioStorage();
      if (!usuarioUS) return;

      const idUser = this.obtenerIdUsuario();
      if (idUser !== null) {
        try {
          const response = await firstValueFrom(this.usuarioService.detalle(idUser));
          if (response && response.value) {
            this.usuario = response.value;
            this.emailForm.patchValue({
              email: response.value.cEmail || ''
            });
            this.nombreForm.patchValue({ nombrePersona: response.value.cNombrePersona || '' });
          }
        } catch (e) {
          console.warn('No se pudo obtener detalle del usuario de la API, usando datos de sesión.', e);
        }
      }

      if (!this.usuario) {
        this.usuario = usuarioUS;
      }
      if (this.usuario && idUser !== null) {
        this.usuario.iCveUsuario = (this.usuario.iCveUsuario !== undefined && this.usuario.iCveUsuario !== null) ? this.usuario.iCveUsuario : idUser;
        this.usuario.cDescEntidadFederativa = this.usuario.cDescEntidadFederativa || usuarioUS?.cDescEntidadFederativa;
        this.usuario.cUsuario = this.usuario.cUsuario || usuarioUS?.cUsuario;
      }

      await this.cargarConfiguracion2FA();
    } catch (error) {
      console.error('Error al cargar usuario:', error);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo cargar la información del usuario',
        confirmButtonColor: '#3085d6'
      });
    }
  }

  passwordMatchValidator(form: FormGroup) {
    const password = form.get('cPasswordNuevo')?.value;
    const confirmPassword = form.get('cPasswordConfirmacion')?.value;
    return password === confirmPassword ? null : { mismatch: true };
  }

  toggleEmailEdit(): void {
    this.isEditingEmail = !this.isEditingEmail;
    if (!this.isEditingEmail) {
      this.emailForm.reset({ email: this.usuario?.cEmail || '' });
    }
  }

  toggleNombreEdit(): void {
    this.isEditingNombre = !this.isEditingNombre;
    if (!this.isEditingNombre) {
      this.nombreForm.reset({ nombrePersona: this.usuario?.cNombrePersona || '' });
    }
  }

  async onSubmitNombre(): Promise<void> {
    if (this.nombreForm.invalid || !this.usuario) {
      await Swal.fire({ icon: 'error', title: 'Error', text: 'Por favor ingrese un nombre válido', confirmButtonColor: '#3085d6' });
      return;
    }

    this.isLoading = true;
    try {
      const updateData: MIGUsuariosDTO = {
        iCveUsuario: this.usuario.iCveUsuario,
        cNombrePersona: this.nombreForm.value.nombrePersona
      };

      const response = await firstValueFrom(this.usuarioService.EditarUsuario(updateData));

      if (response.status) {
        if (this.usuario) {
          this.usuario.cNombrePersona = this.nombreForm.value.nombrePersona;
          this._UtilidadService.guardarSesionUsuario(this.usuario);
        }
        
        this.isEditingNombre = false;
        await Swal.fire({ icon: 'success', title: 'Éxito', text: 'Nombre actualizado correctamente', confirmButtonColor: '#3085d6' });
      } else {
        await Swal.fire({ icon: 'error', title: 'Error', text: response.msg || 'No se pudo actualizar el nombre', confirmButtonColor: '#3085d6' });
      }
    } catch (err: any) {
      console.error('Error al actualizar nombre:', err);
      await Swal.fire({ icon: 'error', title: 'Error', text: err.error?.msg || err.error?.message || 'Error al actualizar el nombre', confirmButtonColor: '#3085d6' });
    } finally {
      this.isLoading = false;
    }
  }

  async onSubmitEmail(): Promise<void> {
    if (this.emailForm.invalid || !this.usuario) {
      await Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'Por favor ingrese un correo electrónico válido',
        confirmButtonColor: '#3085d6'
      });
      return;
    }

    this.isLoading = true;
    
    try {
      const updateData: MIGUsuariosDTO = {
        iCveUsuario: this.usuario.iCveUsuario,
        cEmail: this.emailForm.value.email
      };

      await firstValueFrom(this.usuarioService.MIG_Usuario_EditarEmail(updateData));
      
      // Actualizar datos en sesión
      if (this.usuario) {
        this.usuario.cEmail = this.emailForm.value.email;
        this._UtilidadService.guardarSesionUsuario(this.usuario);
      }
      
      await Swal.fire({
        icon: 'success',
        title: 'Éxito',
        text: 'Correo electrónico actualizado correctamente',
        confirmButtonColor: '#3085d6'
      });
      
      this.isEditingEmail = false;
    } catch (err: any) {
      await Swal.fire({
        icon: 'error',
        title: 'Error',
        text: err.error?.message || 'Error al actualizar el correo electrónico',
        confirmButtonColor: '#3085d6'
      });
    } finally {
      this.isLoading = false;
    }
  }

  async EditarPassword(): Promise<void> {
    if (this.passwordForm.invalid || !this.usuario) {
      await Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'Por favor complete todos los campos correctamente',
        confirmButtonColor: '#3085d6'
      });
      return;
    }

    this.isLoading = true;
    
    try {
      const data: CambioPasswordDTO = {
        iCveUsuario: this.usuario.iCveUsuario,
        cPasswordActual: this.passwordForm.value.cPasswordActual,
        cPasswordNuevo: this.passwordForm.value.cPasswordNuevo,
        cPasswordConfirmacion: this.passwordForm.value.cPasswordConfirmacion
      };

      await firstValueFrom(this.usuarioService.cambiarPassword(data));
      
      await Swal.fire({
        icon: 'success',
        title: 'Éxito',
        text: 'Contraseña cambiada correctamente',
        confirmButtonColor: '#3085d6'
      });
      
      this.passwordForm.reset();
    } catch (err: any) {
      await Swal.fire({
        icon: 'error',
        title: 'Error',
        text: err.error?.message || 'Error al cambiar la contraseña',
        confirmButtonColor: '#3085d6'
      });
    } finally {
      this.isLoading = false;
    }
  }

  async cargarConfiguracion2FA(): Promise<void> {
    const idUsuario = this.obtenerIdUsuario();
    if (idUsuario === null) {
      console.warn('cargarConfiguracion2FA: No se encontró idUsuario');
      this.config2FAEnabled = false;
      return;
    }

    try {
      const response = await firstValueFrom(this.usuarioService.Verificar2FAHabilitado(idUsuario));
      if (response && response.status && response.value) {
        this.config2FAEnabled = !!response.value.bHabilitado;
      } else {
        this.config2FAEnabled = false;
      }
    } catch (error) {
      console.warn('No se pudo cargar configuración 2FA, se asume deshabilitado.', error);
      this.config2FAEnabled = false;
    }
  }

  async guardarConfiguracion2FA(): Promise<void> {
    const idUsuario = this.obtenerIdUsuario();
    if (idUsuario === null) {
      console.error('guardarConfiguracion2FA: No se encontró idUsuario');
      await Swal.fire({
        icon: 'error',
        title: 'Error de usuario',
        text: 'No se pudo identificar la clave del usuario para actualizar 2FA',
        confirmButtonColor: '#3085d6'
      });
      return;
    }

    console.log('Enviando petición de 2FA para usuario ID:', idUsuario, 'bHabilitado:', this.config2FAEnabled);
    this.isSaving2FA = true;
    try {
      const response = await firstValueFrom(this.usuarioService.Configurar2FA({
        iCveUsuario: idUsuario,
        bHabilitado: this.config2FAEnabled,
        cSecretKey: this.config2FAEnabled ? 'EMAIL_2FA' : ''
      }));

      if (response && response.status) {
        await this.cargarConfiguracion2FA();

        await Swal.fire({
          icon: 'success',
          title: 'Configuración guardada',
          text: `La verificación en 2 pasos quedó ${this.config2FAEnabled ? 'habilitada' : 'deshabilitada'}.`,
          confirmButtonColor: '#3085d6'
        });
      } else {
        throw new Error(response?.msg || 'No se pudo guardar la configuración de 2FA');
      }
    } catch (err: any) {
      console.error('Error al guardar 2FA:', err);
      await Swal.fire({
        icon: 'error',
        title: 'Error',
        text: err.error?.msg || err.message || 'No se pudo guardar la configuración de 2FA',
        confirmButtonColor: '#3085d6'
      });
      await this.cargarConfiguracion2FA();
    } finally {
      this.isSaving2FA = false;
    }
  }

  // Helpers para acceder a los errores del formulario
  get emailErrors() {
    const emailControl = this.emailForm.get('email');
    return {
      required: emailControl?.hasError('required'),
      email: emailControl?.hasError('email'),
      pattern: emailControl?.hasError('pattern')
    };
  }

  get passwordErrors() {
    const passControl = this.passwordForm.get('cPasswordNuevo');
    return {
      required: passControl?.hasError('required'),
      minlength: passControl?.hasError('minlength')
    };
  }

  get passwordConfirmErrors() {
    return {
      mismatch: this.passwordForm?.hasError('mismatch')
    };
  }

  get currentPasswordErrors() {
    const currentPass = this.passwordForm.get('cPasswordActual');
    return {
      required: currentPass?.hasError('required')
    };
  }

  // Formateador de fecha en formato dd/mm/yyyy
  formatDate(date: Date | string | null | undefined): string {
    if (!date) return 'No disponible';
    return this.datePipe.transform(date, 'dd/MM/yyyy') || 'No disponible';
  }
}