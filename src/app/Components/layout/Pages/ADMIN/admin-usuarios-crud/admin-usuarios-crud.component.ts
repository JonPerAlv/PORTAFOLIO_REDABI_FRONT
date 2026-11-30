import { Component, OnInit, ViewChild, OnDestroy } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { AdminService } from 'src/app/Services/admin.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-admin-usuarios-crud',
  standalone: false,
  templateUrl: './admin-usuarios-crud.component.html',
  styleUrls: ['./admin-usuarios-crud.component.css']
})
export class AdminUsuariosCrudComponent implements OnInit, OnDestroy {
  paginator!: MatPaginator;
  sort!: MatSort;

  @ViewChild(MatPaginator) set matPaginator(mp: MatPaginator) {
    if (mp) {
      this.paginator = mp;
      this.dataSource.paginator = mp;
    }
  }

  @ViewChild(MatSort) set matSort(ms: MatSort) {
    if (ms) {
      this.sort = ms;
      this.dataSource.sort = ms;
    }
  }

  dataSource = new MatTableDataSource<any>([]);
  originalData: any[] = [];
  columnasTabla: string[] = ['cUsuario', 'cCURP', 'cEmail', 'rol', 'estatus', 'dFechaRegistro', 'acciones'];

  cargando: boolean = false;
  roles: any[] = [];
  entidades: any[] = [];
  idRolUsuarioLogueado: number = 0;
  filtros = {
    busqueda: '',
    iCveRol: null,
    iCveEstatus: null
  };

  private busquedaSubject = new Subject<string>();
  private searchSub?: Subscription;

  constructor(private adminService: AdminService, private unidadesService: UnidadesService) { }

  ngOnInit(): void {
    const usuarioLogueado = JSON.parse(localStorage.getItem('usuario') || '{}');
    this.idRolUsuarioLogueado = usuarioLogueado.iCveRol || 0;
    this.filtros.busqueda = ''; // Asegurar que inicie limpio

    this.searchSub = this.busquedaSubject.pipe(
      debounceTime(250),
      distinctUntilChanged()
    ).subscribe(() => {
      this.aplicarFiltros();
    });

    this.cargarRoles();
    this.cargarEntidades();
    this.cargarUsuarios();
  }

  ngOnDestroy(): void {
    if (this.searchSub) {
      this.searchSub.unsubscribe();
    }
  }

  onBusquedaKeyUp(): void {
    this.busquedaSubject.next(this.filtros.busqueda || '');
  }

  cargarEntidades(): void {
    this.unidadesService.Leer_CatEntidadFederativa().subscribe({
      next: (response) => {
        if (response.status) {
          this.entidades = response.value || [];
        }
      },
      error: () => {
        // no crítico, silencioso
      }
    });
  }

  cargarRoles(): void {
    this.adminService.obtenerRoles().subscribe({
      next: (response) => {
        if (response.status) {
          this.roles = response.value;
        }
      }
    });
  }

  cargarUsuarios(): void {
    this.cargando = true;
    this.adminService.reporteUsuarios({}).subscribe({
      next: (response) => {
        if (response.status) {
          this.originalData = response.value || [];
          this.aplicarFiltros();
        }
        this.cargando = false;
        if (this.paginator) {
          this.dataSource.paginator = this.paginator;
        }
      },
      error: () => {
        this.cargando = false;
        Swal.fire('Error', 'No se pudieron cargar los usuarios', 'error');
      }
    });
  }

  limpiarFiltros(): void {
    this.filtros = {
      busqueda: '',
      iCveRol: null,
      iCveEstatus: null
    };
    this.dataSource.data = [...this.originalData];
  }

  aplicarFiltros(): void {
    let datos = [...this.originalData];

    // Filtro de búsqueda
    if (this.filtros.busqueda) {
      const busqueda = this.filtros.busqueda.toLowerCase();
      datos = datos.filter(u =>
        u.cUsuario?.toLowerCase().includes(busqueda) ||
        u.cEmail?.toLowerCase().includes(busqueda) ||
        u.cCURP?.toLowerCase().includes(busqueda) ||
        u.cNombrePersona?.toLowerCase().includes(busqueda) ||
        u.iCveUsuario?.toString().includes(busqueda)
      );
    }

    // Filtro por rol
    if (this.filtros.iCveRol !== null && this.filtros.iCveRol !== 'null') {
      datos = datos.filter(u => u.iCveRol == this.filtros.iCveRol);
    }

    // Filtro por estatus
    if (this.filtros.iCveEstatus !== null && this.filtros.iCveEstatus !== 'null') {
      datos = datos.filter(u => u.iCveEstatus == this.filtros.iCveEstatus);
    }

    this.dataSource.data = datos;
  }

  nuevoUsuario(): void {
    if (this.idRolUsuarioLogueado !== 0 && this.idRolUsuarioLogueado !== 6) {
      Swal.fire('No Autorizado', 'Solo el Administrador (Rol 0) o NC Admin (Rol 6) pueden crear nuevos usuarios en el sistema.', 'warning');
      return;
    }

    Swal.fire({
      title: 'Crear Nuevo Usuario',
      icon: 'question',
      html: `
        <div class="swal-custom-group">
          <label class="swal-custom-label">Nombre de Usuario</label>
          <input id="swal-usuario" class="swal-custom-input" placeholder="Ej: jdoe" autocomplete="off">
        </div>
        <div class="swal-custom-group">
          <label class="swal-custom-label">Correo Electrónico</label>
          <input id="swal-email" type="email" class="swal-custom-input" placeholder="usuario@redabi.com" autocomplete="off">
        </div>
        <div class="swal-custom-group">
          <label class="swal-custom-label">Nombre de Persona</label>
          <input id="swal-nombrepersona" class="swal-custom-input" placeholder="Nombre completo" autocomplete="off">
        </div>
        <div class="swal-custom-group">
          <label class="swal-custom-label">Contraseña</label>
          <input id="swal-password" type="password" class="swal-custom-input" placeholder="Mínimo 8 caracteres" autocomplete="new-password">
        </div>
        <div class="swal-custom-group">
          <label class="swal-custom-label">Rol del Sistema</label>
          <select id="swal-rol" class="swal-custom-select" onchange="
            const curpDiv = document.getElementById('curp-group');
            const usuarioInput = document.getElementById('swal-usuario');
            const selectedRol = parseInt(this.value);
            if (selectedRol === 1) {
              curpDiv.style.display = 'block';
              curpDiv.querySelector('input').required = true;
              // cuando es técnico, deshabilitar edición manual del nombre de usuario
              usuarioInput.disabled = false; // keep enabled so admin can see it but will be overwritten
            } else {
              curpDiv.style.display = 'none';
              curpDiv.querySelector('input').required = false;
              curpDiv.querySelector('input').value = '';
              usuarioInput.disabled = false;
            }
          ">
            ${this.roles.filter(r => r.iCveRol !== 0 || this.idRolUsuarioLogueado === 0).map(r => `<option value="${r.iCveRol}">${r.cDescRol}</option>`).join('')}
          </select>
        </div>
        <div id="curp-group" class="swal-custom-group" style="display: none;">
          <label class="swal-custom-label">CURP del Técnico <span style="color: #ef4444;">*</span></label>
          <input id="swal-curp" type="text" class="swal-custom-input" placeholder="CURP de 18 caracteres" maxlength="18" style="text-transform: uppercase;">
          <div style="font-size: 0.75rem; color: #64748b; margin-top: 0.25rem; text-align: left;">
            <mat-icon inline style="font-size: 14px; vertical-align: middle;">info</mat-icon>
            La CURP debe pertenecer a un técnico registrado en el sistema
          </div>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: 'Crear Usuario',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#3b82f6',
      didOpen: () => {
        const rolSelect = document.getElementById('swal-rol') as HTMLSelectElement;
        rolSelect.dispatchEvent(new Event('change'));
      },
      preConfirm: () => {
        const usuario = (document.getElementById('swal-usuario') as HTMLInputElement).value;
        const email = (document.getElementById('swal-email') as HTMLInputElement).value;
        const password = (document.getElementById('swal-password') as HTMLInputElement).value;
        const rol = (document.getElementById('swal-rol') as HTMLSelectElement).value;
        const curp = (document.getElementById('swal-curp') as HTMLInputElement)?.value || '';

        if (!usuario || !email || !password) {
          Swal.showValidationMessage('Todos los campos son obligatorios');
          return false;
        }

        const rolObj = this.roles.find(r => r.iCveRol === parseInt(rol));
        const isNivelCentral = rolObj ? (rolObj.cDescRol.includes('NC') || rolObj.iCveRol === 0) : (parseInt(rol) === 14 || parseInt(rol) === 0);

        // Si es rol Técnico (1), validar CURP
        if (parseInt(rol) === 1) {
          if (!curp || curp.length !== 18) {
            Swal.showValidationMessage('Para el rol Técnico, debe proporcionar una CURP válida de 18 caracteres');
            return false;
          }

          return new Promise((resolve) => {
            this.adminService.buscarTecnicoPorCURP(curp.toUpperCase()).subscribe({
              next: (response) => {
                if (response.status && response.value && response.value.iCveTecnico) {
                  const iCveUsuarioCrea = JSON.parse(localStorage.getItem('usuario') || '{}').iCveUsuario || JSON.parse(localStorage.getItem('usuario') || '{}').ICveUsuario;
                  const nombreCompleto = `${response.value.cNombre || ''} ${response.value.cPrimerApellido || ''} ${response.value.cSegundoApellido || ''}`.trim();
                  resolve({
                    cUsuario: nombreCompleto || usuario,
                    cNombrePersona: nombreCompleto || usuario,
                    cEmail: email,
                    cPassword: password,
                    iCveRol: parseInt(rol),
                    iCveUsuarioCrea: iCveUsuarioCrea,
                    iCveTecnico: response.value.iCveTecnico,
                    cCURP: curp.toUpperCase(),
                    iCveEntidadFederativa: null
                  });
                } else {
                  Swal.showValidationMessage(`No se encontró un técnico registrado con la CURP: ${curp.toUpperCase()}`);
                  resolve(false);
                }
              },
              error: (err) => {
                Swal.showValidationMessage('Error al validar la CURP. Intente nuevamente.');
                resolve(false);
              }
            });
          });
        } else {
          const iCveUsuarioCrea = JSON.parse(localStorage.getItem('usuario') || '{}').iCveUsuario || JSON.parse(localStorage.getItem('usuario') || '{}').ICveUsuario;

          return {
            cUsuario: usuario,
            cNombrePersona: (document.getElementById('swal-nombrepersona') as HTMLInputElement).value || usuario,
            cEmail: email,
            cPassword: password,
            iCveRol: parseInt(rol),
            iCveUsuarioCrea: iCveUsuarioCrea,
            iCveEntidadFederativa: isNivelCentral ? null : undefined
          };
        }
      }
    }).then((result) => {
      if (result.isConfirmed && result.value) {
        this.adminService.crearUsuario(result.value).subscribe({
          next: (response) => {
            if (response.status) {
              Swal.fire({
                title: '¡Éxito!',
                text: result.value.iCveTecnico
                  ? `Usuario técnico creado correctamente y vinculado con CURP: ${result.value.cCURP}`
                  : 'Usuario creado correctamente',
                icon: 'success',
                confirmButtonColor: '#10b981'
              });
              this.cargarUsuarios();
            } else {
              Swal.fire('Error', response.msg || 'No se pudo crear el usuario', 'error');
            }
          },
          error: (err) => {
            Swal.fire('Error', 'Ocurrió un error al crear el usuario', 'error');
          }
        });
      }
    });
  }

  // Alias property for template compatibility
  editarUsuario = (usuario: any): void => this.doEditarUsuario(usuario);

  private doEditarUsuario(usuario: any): void {
    Swal.fire({
      title: 'Editar Perfil',
      icon: 'info',
      width: '700px',
      html: `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px;">
          <div class="swal-custom-group">
            <label class="swal-custom-label">Nombre de Usuario</label>
            <input id="swal-usuario" class="swal-custom-input" value="${usuario.cUsuario}" autocomplete="off">
          </div>
          <div class="swal-custom-group">
            <label class="swal-custom-label">Nombre de Persona</label>
            <input id="swal-nombrepersona" class="swal-custom-input" value="${usuario.cNombrePersona || ''}" autocomplete="off" ${usuario.iCveRol === 1 ? 'disabled' : ''}>
          </div>
          <div class="swal-custom-group">
            <label class="swal-custom-label">Correo Electrónico</label>
            <input id="swal-email" type="email" class="swal-custom-input" placeholder="Correo" value="${usuario.cEmail}" autocomplete="off">
          </div>
          <div class="swal-custom-group">
            <label class="swal-custom-label">Entidad Federativa</label>
            <select id="swal-entidad" class="swal-custom-select">
              <option value="" ${!usuario.iCveEntidadFederativa ? 'selected' : ''}>-- Nivel Central --</option>
              ${this.entidades.map(e => `<option value="${e.iCveEntidadFederativa}" ${e.iCveEntidadFederativa === usuario.iCveEntidadFederativa ? 'selected' : ''}>${e.cDescEntidadFederativa}</option>`).join('')}
            </select>
          </div>
          <div class="swal-custom-group" style="grid-column: span 2;">
            <label class="swal-custom-label">Rol Asignado</label>
            <select id="swal-rol" class="swal-custom-select">
              ${this.roles.filter(r => r.iCveRol !== 0 || this.idRolUsuarioLogueado === 0).map(r => `<option value="${r.iCveRol}" ${r.iCveRol === usuario.iCveRol ? 'selected' : ''}>${r.cDescRol}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="swal-2fa-toggle" onclick="document.getElementById('swal-2fa').click()">
          <div>
            <div style="font-weight: 600; color: #1e293b; font-size: 0.9rem;">Seguridad 2FA</div>
            <div style="font-size: 0.75rem; color: #64748b;">Doble factor de autenticación</div>
          </div>
          <input type="checkbox" id="swal-2fa" ${usuario.bHabilitado2FA ? 'checked' : ''} onclick="event.stopPropagation()">
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Guardar Cambios',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#3b82f6',
      didOpen: () => {
        const rolSelect = document.getElementById('swal-rol') as HTMLSelectElement;
        const entidadSelect = document.getElementById('swal-entidad') as HTMLSelectElement;
        
        rolSelect.addEventListener('change', () => {
          const selectedRol = parseInt(rolSelect.value);
          const rolesList = this.roles || [];
          const rolObj = rolesList.find(r => r.iCveRol === selectedRol);
          const isNivelCentral = rolObj ? (rolObj.cDescRol.includes('NC') || rolObj.iCveRol === 0) : (selectedRol === 14 || selectedRol === 0);
          
          if (isNivelCentral) {
            entidadSelect.value = '';
          }
        });
      },
      preConfirm: () => {
        // obtener valores
        const rolSeleccionado = parseInt((document.getElementById('swal-rol') as HTMLSelectElement).value);
        const cEmail = (document.getElementById('swal-email') as HTMLInputElement).value;
        const cUsuario = (document.getElementById('swal-usuario') as HTMLInputElement).value;
        
        const rolObj = this.roles.find(r => r.iCveRol === rolSeleccionado);
        const isNivelCentral = rolObj ? (rolObj.cDescRol.includes('NC') || rolObj.iCveRol === 0) : (rolSeleccionado === 14 || rolSeleccionado === 0);
        
        const entidadVal = (document.getElementById('swal-entidad') as HTMLSelectElement).value;
        const iCveEntidadFederativa = isNivelCentral ? null : (entidadVal ? parseInt(entidadVal) : null);

        if (!cUsuario || !cEmail) {
          Swal.showValidationMessage('El usuario y el correo son obligatorios');
          return false;
        }

        // validación básica de email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(cEmail)) {
          Swal.showValidationMessage('Correo inválido');
          return false;
        }

        return {
          iCveUsuario: usuario.iCveUsuario,
          cUsuario: cUsuario,
          cNombrePersona: (document.getElementById('swal-nombrepersona') as HTMLInputElement).value || usuario.cNombrePersona || cUsuario,
          cEmail: cEmail,
          iCveRol: rolSeleccionado,
          bHabilitado2FA: (document.getElementById('swal-2fa') as HTMLInputElement).checked,
          iCveEntidadFederativa: iCveEntidadFederativa,
          iCveUsuarioModifica: JSON.parse(localStorage.getItem('usuario') || '{}').iCveUsuario || JSON.parse(localStorage.getItem('usuario') || '{}').ICveUsuario
        };
      }
    }).then((result) => {
      if (result.isConfirmed && result.value) {
        this.adminService.editarUsuario(result.value).subscribe({
          next: (response) => {
            if (response.status) {
              Swal.fire({
                title: 'Actualizado',
                text: 'El perfil ha sido actualizado correctamente',
                icon: 'success',
                confirmButtonColor: '#10b981'
              });
              this.cargarUsuarios();
            } else {
              Swal.fire({
                title: 'Error',
                text: response.msg || 'No se pudo actualizar el usuario',
                icon: 'error',
                confirmButtonColor: '#ef4444'
              });
            }
          },
          error: (err) => {
            console.error('Error al editar usuario:', err);
            Swal.fire({
              title: 'Error',
              text: 'Ocurrió un error al actualizar el usuario. Por favor intente nuevamente.',
              icon: 'error',
              confirmButtonColor: '#ef4444'
            });
          }
        });
      }
    });

  }

  cambiarPassword = (usuario: any): void => this.doCambiarPassword(usuario);

  private doCambiarPassword(usuario: any): void {
    Swal.fire({
      title: 'Restablecer Password',
      icon: 'warning',
      html: `
        <div style="margin-bottom: 20px; color: #64748b; font-size: 0.9rem;">
          Se generará una nueva credencial para <strong>${usuario.cUsuario}</strong>
        </div>
        <div class="swal-custom-group">
          <label class="swal-custom-label">Nueva Contraseña</label>
          <input id="swal-password" type="password" class="swal-custom-input" placeholder="Dejar vacío para default" autocomplete="new-password">
          <div class="swal-footer-info">Default: <strong>ingres@123</strong></div>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Confirmar Cambio',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#f59e0b',
      preConfirm: () => {
        return {
          iCveUsuario: usuario.iCveUsuario,
          cNuevaPassword: (document.getElementById('swal-password') as HTMLInputElement).value,
          iCveUsuarioAdmin: JSON.parse(localStorage.getItem('usuario') || '{}').iCveUsuario || JSON.parse(localStorage.getItem('usuario') || '{}').ICveUsuario
        };
      }
    }).then((result) => {
      if (result.isConfirmed) {
        this.adminService.cambiarPasswordAdmin(result.value).subscribe({
          next: (response) => {
            if (response.status) {
              const passMsg = result.value.cNuevaPassword ? 'Contraseña actualizada' : 'Contraseña restablecida a: <strong>ingres@123</strong>';
              Swal.fire({
                title: 'Password Cambiada',
                html: passMsg,
                icon: 'success',
                confirmButtonColor: '#10b981'
              });
            }
          }
        });
      }
    });
  }

  toggleEstatus = (usuario: any): void => this.doToggleEstatus(usuario);

  private doToggleEstatus(usuario: any): void {
    const nuevoEstatus = usuario.iCveEstatus === 1 ? 0 : 1;
    const accion = nuevoEstatus === 1 ? 'activar' : 'desactivar';

    Swal.fire({
      title: `¿${accion.charAt(0).toUpperCase() + accion.slice(1)} usuario?`,
      text: `Se ${accion}á el usuario ${usuario.cUsuario}`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí',
      cancelButtonText: 'No'
    }).then((result) => {
      if (result.isConfirmed) {
        const usuarioSesion = JSON.parse(localStorage.getItem('usuario') || '{}');
        const iCveUsuarioModifica = usuarioSesion.iCveUsuario || usuarioSesion.ICveUsuario || 0;

        this.adminService.editarUsuario({
          iCveUsuario: usuario.iCveUsuario,
          iCveEstatus: nuevoEstatus,
          iCveUsuarioModifica: iCveUsuarioModifica
        }).subscribe({
          next: (response) => {
            if (response.status) {
              Swal.fire('Éxito', `Usuario ${accion}do correctamente`, 'success');
              this.cargarUsuarios();
            }
          }
        });
      }
    });
  }

  desbloquearUsuario = (usuario: any): void => this.doDesbloquearUsuario(usuario);

  private doDesbloquearUsuario(usuario: any): void {
    Swal.fire({
      title: '¿Desbloquear usuario?',
      text: `Se desbloquearán los intentos fallidos del usuario ${usuario.cUsuario || 'ID: ' + usuario.iCveUsuario}`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, desbloquear',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#10b981'
    }).then((result) => {
      if (result.isConfirmed) {
        const usuarioSesion = JSON.parse(localStorage.getItem('usuario') || '{}');
        const iCveUsuarioAdmin = usuarioSesion.iCveUsuario || usuarioSesion.ICveUsuario || 0;

        if (iCveUsuarioAdmin === 0) {
          Swal.fire('Error', 'No se pudo identificar al administrador de la sesión', 'error');
          return;
        }

        this.adminService.desbloquearUsuario(usuario.iCveUsuario, iCveUsuarioAdmin).subscribe({
          next: (response) => {
            if (response.status) {
              Swal.fire('Éxito', 'Usuario desbloqueado correctamente', 'success');
              this.cargarUsuarios();
            }
          }
        });
      }
    });
  }
}
