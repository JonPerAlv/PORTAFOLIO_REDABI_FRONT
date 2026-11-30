import { Component, OnInit, ViewChild } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatDialog } from '@angular/material/dialog';
import { AvisosService, AvisoDTO } from 'src/app/Services/avisos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { ModalAvisoComponent } from './modal-aviso.component';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-admin-avisos-crud',
  templateUrl: './admin-avisos-crud.component.html',
  styleUrls: ['./admin-avisos-crud.component.css'],
  standalone: false
})
export class AdminAvisosCrudComponent implements OnInit {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  displayedColumns: string[] = ['cTitulo', 'cTipo', 'bRequiereConfirmacion', 'dFechaVigencia', 'bActivo', 'acciones'];
  dataSource = new MatTableDataSource<AvisoDTO>([]);
  isLoading: boolean = false;
  puedeModificar: boolean = false;

  constructor(
    private _avisosService: AvisosService,
    private _utilidadService: UtilidadService,
    private _dialog: MatDialog
  ) {}

  ngOnInit(): void {
    const permisos = this._utilidadService.obtenerSesionListaPermisosRolStorage();
    if (Array.isArray(permisos)) {
      this.puedeModificar = permisos.some(p =>
        (p.cRuta === 'AdminAvisos' || p.cRuta === 'Avisos' || p.cNombrePagina === 'Avisos') &&
        (Boolean(p.bRegistro) || Boolean(p.bActualizacion))
      );
    }

    if (!this.puedeModificar) {
      this.displayedColumns = ['cTitulo', 'cTipo', 'bRequiereConfirmacion', 'dFechaVigencia', 'bActivo'];
    }

    this.cargarAvisos();
  }

  cargarAvisos(): void {
    this.isLoading = true;
    // Si no tiene permisos de modificar, listar solo avisos activos
    this._avisosService.listar(!this.puedeModificar).subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res.status) {
          this.dataSource.data = res.value || [];
          this.dataSource.paginator = this.paginator;
          this.dataSource.sort = this.sort;
        } else {
          this.dataSource.data = [];
        }
      },
      error: () => {
        this.isLoading = false;
        this._utilidadService.mostrarAlerta('Error al cargar avisos', 'error');
      }
    });
  }

  nuevoAviso(): void {
    this._dialog.open(ModalAvisoComponent, {
      disableClose: true
    }).afterClosed().subscribe((res: AvisoDTO) => {
      if (res) {
        const usuarioSesion = this._utilidadService.obtenerSesionUsuarioStorage();
        res.iCveUsuario = usuarioSesion ? usuarioSesion.iCveUsuario : 0;
        
        this._avisosService.upsert(res).subscribe({
          next: (apiRes) => {
            if (apiRes.status) {
              this._utilidadService.mostrarAlerta('Aviso creado exitosamente', 'success');
              this.cargarAvisos();
            } else {
              this._utilidadService.mostrarAlerta('No se pudo guardar el aviso', 'error');
            }
          }
        });
      }
    });
  }

  editarAviso(aviso: AvisoDTO): void {
    this._dialog.open(ModalAvisoComponent, {
      disableClose: true,
      data: aviso
    }).afterClosed().subscribe((res: AvisoDTO) => {
      if (res) {
        const usuarioSesion = this._utilidadService.obtenerSesionUsuarioStorage();
        res.iCveUsuario = usuarioSesion ? usuarioSesion.iCveUsuario : aviso.iCveUsuario;

        this._avisosService.upsert(res).subscribe({
          next: (apiRes) => {
            if (apiRes.status) {
              this._utilidadService.mostrarAlerta('Aviso actualizado exitosamente', 'success');
              this.cargarAvisos();
            } else {
              this._utilidadService.mostrarAlerta('No se pudo actualizar el aviso', 'error');
            }
          }
        });
      }
    });
  }

  verConfirmaciones(aviso: AvisoDTO): void {
    this._avisosService.consultarConfirmaciones(aviso.iCveAviso).subscribe({
      next: (res) => {
        if (!res.status || !Array.isArray(res.value) || res.value.length === 0) {
          Swal.fire({
            title: 'Sin Confirmaciones',
            text: 'Aún ningún usuario ha confirmado la lectura de este aviso.',
            icon: 'info',
            confirmButtonColor: '#611232'
          });
          return;
        }

        let filasHtml = res.value.map((c: any, index: number) => `
          <tr>
            <td style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; text-align: left;">${index + 1}</td>
            <td style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; text-align: left; font-weight: 600;">${c.cNombreCompleto || c.cUsuario}</td>
            <td style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; text-align: left;">${c.cDescRol || 'General'}</td>
            <td style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; text-align: center; color: #166534; font-weight: 500;">
              ${new Date(c.dFechaConfirmacion).toLocaleString('es-MX')}
            </td>
          </tr>
        `).join('');

        Swal.fire({
          title: `<span style="font-size: 1.15rem; color: #1e293b;">Acuses de Lectura (${res.value.length})</span>`,
          html: `
            <div style="font-size: 0.85rem; color: #64748b; margin-bottom: 12px; text-align: left;">
              Aviso: <strong>${aviso.cTitulo}</strong>
            </div>
            <div style="max-height: 340px; overflow-y: auto; border: 1px solid #e2e8f0; border-radius: 6px;">
              <table style="width: 100%; border-collapse: collapse; font-size: 0.825rem;">
                <thead style="background-color: #f8fafc; color: #475569; position: sticky; top: 0;">
                  <tr>
                    <th style="padding: 8px 10px; text-align: left; border-bottom: 2px solid #cbd5e1;">#</th>
                    <th style="padding: 8px 10px; text-align: left; border-bottom: 2px solid #cbd5e1;">Usuario</th>
                    <th style="padding: 8px 10px; text-align: left; border-bottom: 2px solid #cbd5e1;">Rol</th>
                    <th style="padding: 8px 10px; text-align: center; border-bottom: 2px solid #cbd5e1;">Fecha y Hora</th>
                  </tr>
                </thead>
                <tbody>
                  ${filasHtml}
                </tbody>
              </table>
            </div>
          `,
          width: '650px',
          confirmButtonText: 'Cerrar',
          confirmButtonColor: '#611232'
        });
      },
      error: () => {
        this._utilidadService.mostrarAlerta('No se pudieron obtener las confirmaciones', 'error');
      }
    });
  }

  eliminarAviso(aviso: AvisoDTO): void {
    Swal.fire({
      title: '¿Deseas eliminar este aviso?',
      text: aviso.cTitulo,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        this._avisosService.eliminar(aviso.iCveAviso).subscribe({
          next: (res) => {
            if (res.status) {
              this._utilidadService.mostrarAlerta('Aviso de baja exitoso', 'success');
              this.cargarAvisos();
            } else {
              this._utilidadService.mostrarAlerta('No se pudo eliminar el aviso', 'error');
            }
          }
        });
      }
    });
  }
}
