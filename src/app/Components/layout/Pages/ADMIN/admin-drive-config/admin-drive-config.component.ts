import { Component, OnInit, ViewChild } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatDialog } from '@angular/material/dialog';
import { DriveConfigService, ConfiguracionDrive } from 'src/app/Services/drive-config.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { ModalDriveConfigComponent } from './modal-drive-config.component';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-admin-drive-config',
  templateUrl: './admin-drive-config.component.html',
  styleUrls: ['./admin-drive-config.component.css'],
  standalone: false
})
export class AdminDriveConfigComponent implements OnInit {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  displayedColumns: string[] = [
    'cNombreUnidad',
    'cFolderIdProductor',
    'cFolderIdComunidad',
    'dFechaRegistro',
    'dFechaLlenado',
    'bActivo',
    'cObservaciones',
    'acciones'
  ];

  dataSource = new MatTableDataSource<ConfiguracionDrive>([]);
  isLoading: boolean = false;
  puedeModificar: boolean = false;
  unidadActiva: ConfiguracionDrive | null = null;

  constructor(
    private _driveConfigService: DriveConfigService,
    private _utilidadService: UtilidadService,
    private _dialog: MatDialog
  ) {}

  ngOnInit(): void {
    this.validarPermisos();
    this.cargarConfiguraciones();
  }

  validarPermisos(): void {
    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    if (usuario && (usuario.iCveRol === 0 || usuario.idRol === 0)) {
      this.puedeModificar = true;
    } else {
      const permisos = this._utilidadService.obtenerSesionListaPermisosRolStorage();
      if (Array.isArray(permisos)) {
        const permiso = permisos.find(p => p.cRuta === 'AdminDriveConfig' || p.cNombrePagina === 'AdminDriveConfig');
        if (permiso) {
          this.puedeModificar = Boolean(permiso.bRegistro) || Boolean(permiso.bActualizacion);
        }
      }
    }

    if (!this.puedeModificar) {
      this.displayedColumns = [
        'cNombreUnidad',
        'cFolderIdProductor',
        'cFolderIdComunidad',
        'dFechaRegistro',
        'dFechaLlenado',
        'bActivo',
        'cObservaciones'
      ];
    }
  }

  cargarConfiguraciones(): void {
    this.isLoading = true;
    this._driveConfigService.listar().subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res.status && Array.isArray(res.value)) {
          this.dataSource.data = res.value;
          this.dataSource.paginator = this.paginator;
          this.dataSource.sort = this.sort;
          this.unidadActiva = res.value.find(u => u.bActivo) || null;
        } else {
          this.dataSource.data = [];
          this.unidadActiva = null;
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.dataSource.data = [];
        this.unidadActiva = null;
        this._utilidadService.mostrarAlerta(
          'Error al cargar las unidades de Google Drive: ' + (err.message || 'Error del servidor'),
          'Opps!'
        );
      }
    });
  }

  aplicarFiltro(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  nuevaUnidad(): void {
    const dialogRef = this._dialog.open(ModalDriveConfigComponent, {
      width: '560px',
      disableClose: true,
      data: null
    });

    dialogRef.afterClosed().subscribe((resultado: ConfiguracionDrive | undefined) => {
      if (!resultado) return;

      Swal.fire({
        title: '¿Confirmar activación de nueva unidad?',
        html: `
          <div style="text-align: left; font-size: 14px;">
            <p>Se activará la unidad: <strong>${resultado.cNombreUnidad}</strong></p>
            <p>La unidad actual pasará automáticamente a estado <strong>histórico/deshabilitado</strong> y los nuevos documentos se guardarán en esta nueva unidad.</p>
            <p class="text-muted small">Los archivos antiguos seguirán descargándose sin interrupción.</p>
          </div>
        `,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#1e5b4f',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, activar unidad',
        cancelButtonText: 'Cancelar'
      }).then((result) => {
        if (result.isConfirmed) {
          this.ejecutarUpsert(resultado);
        }
      });
    });
  }

  editarUnidad(unidad: ConfiguracionDrive): void {
    const dialogRef = this._dialog.open(ModalDriveConfigComponent, {
      width: '560px',
      disableClose: true,
      data: { ...unidad }
    });

    dialogRef.afterClosed().subscribe((resultado: ConfiguracionDrive | undefined) => {
      if (!resultado) return;

      const mensajeConfirmacion = resultado.bActivo && !unidad.bActivo
        ? `Vas a reactivar la unidad <strong>${resultado.cNombreUnidad}</strong>. Esto pondrá en estado histórico a la unidad actualmente activa.`
        : `Se guardarán los cambios para la unidad <strong>${resultado.cNombreUnidad}</strong>.`;

      Swal.fire({
        title: '¿Guardar cambios?',
        html: `<div style="text-align: left; font-size: 14px;"><p>${mensajeConfirmacion}</p></div>`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#1e5b4f',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, guardar',
        cancelButtonText: 'Cancelar'
      }).then((result) => {
        if (result.isConfirmed) {
          this.ejecutarUpsert(resultado);
        }
      });
    });
  }

  private ejecutarUpsert(dto: ConfiguracionDrive): void {
    this.isLoading = true;
    this._driveConfigService.upsert(dto).subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res.status) {
          Swal.fire({
            title: '¡Operación Exitosa!',
            text: 'La configuración de Google Drive fue guardada y la memoria caché del servidor fue renovada con éxito.',
            icon: 'success',
            confirmButtonColor: '#1e5b4f'
          });
          this.cargarConfiguraciones();
        } else {
          Swal.fire({
            title: 'Error',
            text: res.msg || 'No se pudo guardar la configuración.',
            icon: 'error',
            confirmButtonColor: '#611323'
          });
        }
      },
      error: (err) => {
        this.isLoading = false;
        Swal.fire({
          title: 'Error de servidor',
          text: err.error?.msg || err.message || 'Ocurrió un error al comunicarse con el servidor.',
          icon: 'error',
          confirmButtonColor: '#611323'
        });
      }
    });
  }
}
