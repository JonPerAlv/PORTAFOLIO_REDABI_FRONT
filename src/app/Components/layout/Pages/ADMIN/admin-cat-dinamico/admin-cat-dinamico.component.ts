import { Component, OnInit, ViewChild } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatDialog } from '@angular/material/dialog';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { ModalUniversidadComponent } from '../cat-universidad/modal-universidad.component';
import Swal from 'sweetalert2';

interface OpCatalogo {
  id: string;
  nombre: string;
  endpointRead: string;
  endpointUpsert?: string;
  extraColumna?: { campo: string; label: string };
  extraColumna2?: { campo: string; label: string };
}

@Component({
  selector: 'app-admin-cat-dinamico',
  templateUrl: './admin-cat-dinamico.component.html',
  styleUrls: ['./admin-cat-dinamico.component.css'],
  standalone: false
})
export class AdminCatDinamicoComponent implements OnInit {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  catalogosDisponibles: OpCatalogo[] = [
    { id: 'cargo',            nombre: 'Cargos Técnicos',          endpointRead: 'Leer_Lista_REDABI_CatCargoTecnico',          endpointUpsert: 'REDABI_CatCargoTecnico_Upsert' },
    { id: 'estatus_academico',nombre: 'Estatus Académico',         endpointRead: 'Leer_Lista_REDABI_CatEstatusAcademico',      endpointUpsert: 'REDABI_CatEstatusAcademico_Upsert' },
    { id: 'grado_academico',  nombre: 'Grado Académico',           endpointRead: 'Leer_Lista_REDABI_CatGradoAcademico',        endpointUpsert: 'REDABI_CatGradoAcademico_Upsert' },
    { id: 'grupo_indigena',   nombre: 'Grupos Indígenas',          endpointRead: 'Leer_Lista_REDABI_CatGrupoIndigena',        endpointUpsert: 'REDABI_CatGrupoIndigena_Upsert' },
    { id: 'lengua_indigena',  nombre: 'Lenguas Indígenas',         endpointRead: 'Leer_Lista_REDABI_CatLenguaIndigena',       endpointUpsert: 'REDABI_CatLenguaIndigena_Upsert' },
    { id: 'perfil',           nombre: 'Perfiles Académicos',       endpointRead: 'Leer_Cat_PerfilAcademico',                   endpointUpsert: 'REDABI_CatPerfilAcademico_Upsert' },
    { id: 'puesto',           nombre: 'Puestos del Sistema',       endpointRead: 'Leer_Lista_REDABI_CatPuesto',                endpointUpsert: 'REDABI_CatPuesto_Upsert' },
    { id: 'raza_maiz',        nombre: 'Razas de Maíz Criollo',    endpointRead: 'Leer_Lista_REDABI_CatRazaMaiz',             endpointUpsert: 'REDABI_CatRazaMaiz_Upsert' },
    { id: 'otros_cultivos',   nombre: 'Otros Cultivos Asociados',  endpointRead: 'CatOtrosCultivos' },
    { id: 'sexo',             nombre: 'Sexo',                      endpointRead: 'Leer_Lista_REDABI_CatSexo',                  endpointUpsert: 'REDABI_CatSexo_Upsert' },
    { id: 'universidad',      nombre: 'Universidades',             endpointRead: 'Leer_Lista_REDABI_CatUniversidad',           endpointUpsert: 'REDABI_CatUniversidad_Upsert',
      extraColumna: { campo: 'entidadFederativa', label: 'Entidad Federativa' } },
    { id: 'paginas',          nombre: 'Páginas del Sistema',       endpointRead: 'Leer_MIG_CatPagina',                         endpointUpsert: 'MIG_CatPagina_Upsert',
      extraColumna: { campo: 'cRuta', label: 'Ruta/Ruta angular' } },
    { id: 'accesos',          nombre: 'Matriz de Permisos (Rol)',  endpointRead: 'Leer_MIG_RolOperacion',                      endpointUpsert: 'MIG_RolOperacion_Upsert',
      extraColumna: { campo: 'cDescRol', label: 'Rol' },
      extraColumna2: { campo: 'cRutaPagina', label: 'Ruta de Página' } },
  ];

  catalogoSeleccionado: OpCatalogo = this.catalogosDisponibles[0];
  displayedColumns: string[] = ['id', 'descripcion', 'estatus', 'acciones'];
  dataSource = new MatTableDataSource<any>([]);
  isLoading: boolean = false;
  filtroTexto: string = '';
  paginasCache: any[] = [];

  get columnas(): string[] {
    const cols = ['id', 'descripcion'];
    if (this.catalogoSeleccionado.extraColumna) {
      cols.push(this.catalogoSeleccionado.extraColumna.campo);
    }
    if (this.catalogoSeleccionado.extraColumna2) {
      cols.push(this.catalogoSeleccionado.extraColumna2.campo);
    }
    cols.push('estatus', 'acciones');
    return cols;
  }

  constructor(
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService,
    private _dialog: MatDialog
  ) { }

  ngOnInit(): void {
    this.cargarDatosCatalogo();
    this.cargarPaginasCache();
  }

  onSeleccionarCatalogoById(catId: string): void {
    const cat = this.catalogosDisponibles.find(c => c.id === catId);
    if (cat) {
      this.catalogoSeleccionado = cat;
      this.filtroTexto = '';
      this.cargarDatosCatalogo();
    }
  }

  cargarPaginasCache(): void {
    this._catalogosService.getGenericCatalog('Leer_MIG_CatPagina').subscribe({
      next: (res) => {
        if (res.status) {
          this.paginasCache = res.value || [];
        }
      }
    });
  }

  cargarDatosCatalogo(): void {
    this.isLoading = true;
    this._catalogosService.getGenericCatalog(this.catalogoSeleccionado.endpointRead).subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res.status) {
          const listado = (res.value || []).map((item: any) => this.normalizarItem(item));
          this.dataSource.data = listado;
          this.dataSource.paginator = this.paginator;
          this.dataSource.sort = this.sort;
        } else {
          this.dataSource.data = [];
        }
      },
      error: () => {
        this.isLoading = false;
        this._utilidadService.mostrarAlerta(`Error al cargar el catálogo ${this.catalogoSeleccionado.nombre}`, 'error');
      }
    });
  }

  normalizarItem(item: any): any {
    const keys = Object.keys(item);
    const idKey = keys.find(k => k.toLowerCase().startsWith('icveroloperacion')) ||
                  keys.find(k => k.toLowerCase().startsWith('icvepagina')) ||
                  keys.find(k => k.toLowerCase().startsWith('icve')) || 
                  keys[0];

    const descKey = keys.find(k =>
      k.toLowerCase().startsWith('cdesc') && !k.toLowerCase().includes('entidad') && !k.toLowerCase().includes('rol')
    ) || keys.find(k => k.toLowerCase().includes('nombre') && !k.toLowerCase().includes('pagina')) || 
    keys.find(k => k.toLowerCase().includes('ruta')) || keys[1] || keys[0];

    let descValue = item[descKey] || '';
    if (this.catalogoSeleccionado.id === 'accesos') {
      descValue = `C:${item.bConsulta?'✔':'✘'} | R:${item.bRegistro?'✔':'✘'} | E:${item.bActualizacion?'✔':'✘'} | B:${item.bObservaciones?'✔':'✘'}`;
    }

    const normalized: any = {
      raw: item,
      id: item[idKey],
      descripcion: descValue || 'Sin descripción',
      bActivo: item.bActivo !== undefined ? item.bActivo : (item.bAcceso !== undefined ? item.bAcceso : true)
    };

    if (this.catalogoSeleccionado.extraColumna) {
      const campo = this.catalogoSeleccionado.extraColumna.campo;
      const srcKey = keys.find(k => k.toLowerCase() === campo.toLowerCase()) || 
                     keys.find(k => k.toLowerCase().includes('entidad') && k.toLowerCase().startsWith('cdesc')) ||
                     keys.find(k => k.toLowerCase().includes('rol') && k.toLowerCase().startsWith('cdesc')) ||
                     keys.find(k => k.toLowerCase() === 'cruta') || '';
      normalized[campo] = srcKey ? item[srcKey] : '';
    }

    if (this.catalogoSeleccionado.extraColumna2) {
      const campo = this.catalogoSeleccionado.extraColumna2.campo;
      const srcKey = keys.find(k => k.toLowerCase() === campo.toLowerCase()) || '';
      normalized[campo] = srcKey ? item[srcKey] : '';
    }

    return normalized;
  }

  aplicarFiltro(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
  }

  nuevoElemento(): void {
    if (this.catalogoSeleccionado.id === 'universidad') {
      this.abrirModalUniversidad(null);
      return;
    }
    if (this.catalogoSeleccionado.id === 'paginas') {
      this.abrirFormularioPagina(null);
      return;
    }
    if (this.catalogoSeleccionado.id === 'accesos') {
      this.abrirFormularioAcceso(null);
      return;
    }

    Swal.fire({
      title: `Nuevo elemento en ${this.catalogoSeleccionado.nombre}`,
      input: 'text',
      inputLabel: 'Descripción / Nombre',
      inputPlaceholder: 'Ingrese la descripción...',
      showCancelButton: true,
      confirmButtonText: 'Guardar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#2563eb',
      inputValidator: (value) => {
        if (!value) return '¡Debe ingresar una descripción!';
        return null;
      }
    }).then((result) => {
      if (result.isConfirmed && result.value) {
        if (this.catalogoSeleccionado.endpointUpsert) {
          const sample = this.dataSource.data[0]?.raw;
          let idKey = 'iCve' + this.catalogoSeleccionado.id;
          let descKey = 'cDesc' + this.catalogoSeleccionado.id;
          if (sample) {
            const keys = Object.keys(sample);
            idKey = keys.find(k => k.toLowerCase().startsWith('icve')) || keys[0];
            descKey = keys.find(k => k.toLowerCase().startsWith('cdesc') && !k.toLowerCase().includes('entidad')) ||
                      keys.find(k => k.toLowerCase().includes('nombre')) || keys[1] || 'descripcion';
          }
          const payload: any = {
            [idKey]: 0,
            [descKey]: result.value.trim(),
            bActivo: true
          };
          this._catalogosService.upsertGenericCatalog(this.catalogoSeleccionado.endpointUpsert, payload).subscribe({
            next: (res) => {
              if (res.status) {
                this._utilidadService.mostrarAlerta('Elemento registrado con éxito', 'success');
                this.cargarDatosCatalogo();
              } else {
                this._utilidadService.mostrarAlerta(res.msg || 'No se pudo registrar', 'error');
              }
            },
            error: () => this._utilidadService.mostrarAlerta('Error al registrar el elemento', 'error')
          });
        } else {
          this._utilidadService.mostrarAlerta('Operación de guardado no configurada para este catálogo', 'warning');
        }
      }
    });
  }

  editarElemento(element: any): void {
    if (this.catalogoSeleccionado.id === 'universidad') {
      this.abrirModalUniversidad(element.raw);
      return;
    }
    if (this.catalogoSeleccionado.id === 'paginas') {
      this.abrirFormularioPagina(element.raw);
      return;
    }
    if (this.catalogoSeleccionado.id === 'accesos') {
      this.abrirFormularioAcceso(element.raw);
      return;
    }

    const activoChecked = element.bActivo ? 'checked' : '';
    Swal.fire({
      title: `Editar en ${this.catalogoSeleccionado.nombre}`,
      html: `
        <div style="text-align:left; margin-bottom:8px;">
          <label style="font-weight:600;">Descripción / Nombre</label>
          <input id="swal-desc" class="swal2-input" value="${element.descripcion}" style="margin-top:4px;">
        </div>
        <div style="text-align:left; margin-top:12px;">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
            <input type="checkbox" id="swal-activo" ${activoChecked} style="width:18px;height:18px;cursor:pointer;">
            <span style="font-weight:600;">Activo</span>
          </label>
        </div>`,
      showCancelButton: true,
      confirmButtonText: 'Guardar Cambios',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#2563eb',
      preConfirm: () => {
        const desc = (document.getElementById('swal-desc') as HTMLInputElement)?.value?.trim();
        const activo = (document.getElementById('swal-activo') as HTMLInputElement)?.checked;
        if (!desc) {
          Swal.showValidationMessage('¡Debe ingresar una descripción!');
          return false;
        }
        return { descripcion: desc, bActivo: activo };
      }
    }).then((result) => {
      if (result.isConfirmed && result.value) {
        if (this.catalogoSeleccionado.endpointUpsert) {
          const payload = { ...element.raw };
          const keys = Object.keys(payload);
          const descKey = keys.find(k =>
            k.toLowerCase().startsWith('cdesc') && !k.toLowerCase().includes('entidad')
          ) || keys.find(k => k.toLowerCase().includes('nombre')) || '';
          if (descKey) payload[descKey] = result.value.descripcion;
          payload.bActivo = result.value.bActivo;

          this._catalogosService.upsertGenericCatalog(this.catalogoSeleccionado.endpointUpsert, payload).subscribe({
            next: (res) => {
              if (res.status) {
                this._utilidadService.mostrarAlerta('Actualizado con éxito', 'success');
                this.cargarDatosCatalogo();
              } else {
                this._utilidadService.mostrarAlerta(res.msg || 'No se pudo actualizar', 'error');
              }
            },
            error: () => this._utilidadService.mostrarAlerta('Error de conexión', 'error')
          });
        }
      }
    });
  }

  eliminarElemento(element: any): void {
    Swal.fire({
      title: '¿Eliminar registro?',
      text: 'Esta acción no se puede deshacer',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ef4444'
    }).then((result) => {
      if (result.isConfirmed) {
        this._catalogosService.deleteGenericCatalog('Eliminar_MIG_RolOperacion', element.id).subscribe({
          next: (res) => {
            if (res.status) {
              this._utilidadService.mostrarAlerta('Eliminado con éxito', 'success');
              this.cargarDatosCatalogo();
            } else {
              this._utilidadService.mostrarAlerta(res.msg || 'No se pudo eliminar', 'error');
            }
          },
          error: () => this._utilidadService.mostrarAlerta('Error al eliminar', 'error')
        });
      }
    });
  }

  private abrirFormularioPagina(pagina: any): void {
    const isEdit = !!pagina;
    Swal.fire({
      title: isEdit ? 'Editar Página del Sistema' : 'Nueva Página del Sistema',
      html: `
        <div style="text-align:left; margin-bottom:8px;">
          <label style="font-weight:600; font-size:14px;">Clave Página (0 para Autogenerar Max+1)</label>
          <input id="pg-id" class="swal2-input" style="width:90%; height:38px; margin: 8px auto;" type="number" value="${pagina ? pagina.iCvePagina : '0'}" ${isEdit ? 'disabled' : ''}>
        </div>
        <div style="text-align:left; margin-bottom:8px;">
          <label style="font-weight:600; font-size:14px;">Ruta / Nombre Angular</label>
          <input id="pg-ruta" class="swal2-input" style="width:90%; height:38px; margin: 8px auto;" value="${pagina ? pagina.cRuta : ''}">
        </div>
        <div style="text-align:left; margin-top:12px; margin-left: 20px;">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
            <input type="checkbox" id="pg-activo" ${pagina && !pagina.bActivo ? '' : 'checked'} style="width:18px;height:18px;cursor:pointer;">
            <span style="font-weight:600;">Activo</span>
          </label>
        </div>`,
      showCancelButton: true,
      confirmButtonText: 'Guardar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#2563eb',
      preConfirm: () => {
        const id = parseInt((document.getElementById('pg-id') as HTMLInputElement)?.value);
        const ruta = (document.getElementById('pg-ruta') as HTMLInputElement)?.value?.trim();
        const activo = (document.getElementById('pg-activo') as HTMLInputElement)?.checked;
        if (isNaN(id)) {
          Swal.showValidationMessage('¡Clave de página inválida!');
          return false;
        }
        if (!ruta) {
          Swal.showValidationMessage('¡Debe ingresar una ruta!');
          return false;
        }
        return { iCvePagina: id, cRuta: ruta, bActivo: activo };
      }
    }).then(result => {
      if (result.isConfirmed && result.value) {
        this._catalogosService.upsertGenericCatalog('MIG_CatPagina_Upsert', result.value).subscribe({
          next: res => {
            if (res.status) {
              this._utilidadService.mostrarAlerta('Guardado correctamente', 'success');
              this.cargarDatosCatalogo();
              this.cargarPaginasCache();
            } else {
              this._utilidadService.mostrarAlerta(res.msg || 'Error al guardar', 'error');
            }
          }
        });
      }
    });
  }

  private abrirFormularioAcceso(acceso: any): void {
    const isEdit = !!acceso;
    const optionsHtml = this.paginasCache.map(p => 
      `<option value="${p.iCvePagina}" ${acceso?.iCvePagina === p.iCvePagina ? 'selected' : ''}>${p.cRuta}</option>`
    ).join('');

    Swal.fire({
      title: isEdit ? 'Editar Matriz de Permisos' : 'Registrar Nuevo Acceso de Rol',
      width: '500px',
      html: `
        <input id="ac-id" type="hidden" value="${acceso ? acceso.iCveRolOperacion : 0}">
        ${!isEdit ? `
        <div style="text-align:left; margin-bottom:12px; padding: 0 15px;">
          <label style="font-weight:600; font-size:14px; display:block; margin-bottom:4px;">Clave Rol</label>
          <input id="ac-rol" class="swal2-input" style="width:100%; height:38px; margin:0;" type="number" placeholder="Ej: 6">
        </div>
        <div style="text-align:left; margin-bottom:12px; padding: 0 15px;">
          <label style="font-weight:600; font-size:14px; display:block; margin-bottom:4px;">Seleccionar Página</label>
          <select id="ac-pagina" class="swal2-select" style="width:100%; height:38px; margin:0; padding: 0 10px;">
            <option value="">-- Seleccione una página --</option>
            ${optionsHtml}
          </select>
        </div>` : ''}
        <div style="text-align:left; margin-top:16px; padding: 0 15px; display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;">
            <input type="checkbox" id="ac-acceso" ${acceso?.bAcceso ? 'checked' : ''} style="width:16px;height:16px;">
            <span>Acceso General</span>
          </label>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;">
            <input type="checkbox" id="ac-consulta" ${acceso?.bConsulta ? 'checked' : ''} style="width:16px;height:16px;">
            <span>Consulta</span>
          </label>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;">
            <input type="checkbox" id="ac-registro" ${acceso?.bRegistro ? 'checked' : ''} style="width:16px;height:16px;">
            <span>Registro</span>
          </label>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;">
            <input type="checkbox" id="ac-edicion" ${acceso?.bActualizacion ? 'checked' : ''} style="width:16px;height:16px;">
            <span>Edición</span>
          </label>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;">
            <input type="checkbox" id="ac-baja" ${acceso?.bObservaciones ? 'checked' : ''} style="width:16px;height:16px;">
            <span>Baja / Obs</span>
          </label>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;">
            <input type="checkbox" id="ac-reporte" ${acceso?.bReportes ? 'checked' : ''} style="width:16px;height:16px;">
            <span>Reportes</span>
          </label>
        </div>`,
      showCancelButton: true,
      confirmButtonText: 'Guardar Cambios',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#2563eb',
      preConfirm: () => {
        const id = parseInt((document.getElementById('ac-id') as HTMLInputElement)?.value || '0');
        const rol = !isEdit ? parseInt((document.getElementById('ac-rol') as HTMLInputElement)?.value) : acceso.iCveRol;
        const pagina = !isEdit ? parseInt((document.getElementById('ac-pagina') as HTMLSelectElement)?.value) : acceso.iCvePagina;
        
        if (!isEdit && (isNaN(rol) || isNaN(pagina))) {
          Swal.showValidationMessage('¡Rol y Página son requeridos!');
          return false;
        }
        return {
          iCveRolOperacion: id,
          iCveRol: rol,
          iCvePagina: pagina,
          bAcceso: (document.getElementById('ac-acceso') as HTMLInputElement)?.checked,
          bConsulta: (document.getElementById('ac-consulta') as HTMLInputElement)?.checked,
          bRegistro: (document.getElementById('ac-registro') as HTMLInputElement)?.checked,
          bActualizacion: (document.getElementById('ac-edicion') as HTMLInputElement)?.checked,
          bObservaciones: (document.getElementById('ac-baja') as HTMLInputElement)?.checked,
          bReportes: (document.getElementById('ac-reporte') as HTMLInputElement)?.checked
        };
      }
    }).then(result => {
      if (result.isConfirmed && result.value) {
        this._catalogosService.upsertGenericCatalog('MIG_RolOperacion_Upsert', result.value).subscribe({
          next: res => {
            if (res.status) {
              this._utilidadService.mostrarAlerta('Permisos actualizados correctamente', 'success');
              this.cargarDatosCatalogo();
            } else {
              this._utilidadService.mostrarAlerta(res.msg || 'Error al guardar', 'error');
            }
          }
        });
      }
    });
  }

  private abrirModalUniversidad(datosUniv: any): void {
    const dialogRef = this._dialog.open(ModalUniversidadComponent, {
      disableClose: true,
      width: '600px',
      data: datosUniv
    });
    dialogRef.afterClosed().subscribe(resultado => {
      if (resultado === 'true') this.cargarDatosCatalogo();
    });
  }
}
