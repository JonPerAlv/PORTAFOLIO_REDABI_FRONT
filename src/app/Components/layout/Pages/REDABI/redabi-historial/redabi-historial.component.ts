import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-redabi-historial',
  templateUrl: './redabi-historial.component.html',
  styleUrls: ['./redabi-historial.component.css'],
  standalone: false
})
export class RedabiHistorialComponent implements OnInit, AfterViewInit {
  displayedColumns: string[] = ['dFecha', 'cOrigen', 'cUsuario', 'cPassword', 'cRequestPayload', 'cResponseData', 'acciones'];
  dataSource = new MatTableDataSource<any>();
  cargando: boolean = false;

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService
  ) { }

  ngOnInit(): void {
    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    const rolId = Number(usuario?.iCveRol);
    if (rolId !== 0) {
      this._utilidadService.mostrarAlerta('Acceso denegado: Esta pantalla está restringida exclusivamente para el Rol 0.', 'warning');
      return;
    }
    this.cargarLogs();
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  cargarLogs() {
    this.cargando = true;
    this._catalogosService.Leer_Lista_Errores().subscribe({
      next: (res) => {
        this.cargando = false;
        if (res.status && res.value) {
          this.dataSource.data = res.value;
          setTimeout(() => {
            if (this.paginator) {
              this.dataSource.paginator = this.paginator;
              this.paginator.firstPage();
            }
            if (this.sort) {
              this.dataSource.sort = this.sort;
            }
          });
        } else {
          this.dataSource.data = [];
        }
      },
      error: () => {
        this.cargando = false;
        this.dataSource.data = [];
      }
    });
  }

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  verDetalleError(element: any) {
    const htmlContent = `
      <div style="text-align: left; font-size: 13px; line-height: 1.5; max-height: 500px; overflow-y: auto;">
        <p><strong>Fecha:</strong> ${element.dFecha || element.dFechaRegistro || 'N/A'}</p>
        <p><strong>Origen / Endpoint:</strong> <code>${element.cOrigen || 'N/A'}</code></p>
        <p><strong>Usuario:</strong> ${element.cUsuario || 'Desconocido'}</p>
        <p><strong>Contraseña / Credenciales:</strong> <code>${element.cPassword || element.cContrasena || 'N/A'}</code></p>
        <hr>
        <p><strong>Request (Payload Enviado):</strong></p>
        <pre style="background: #f8f9fa; padding: 10px; border-radius: 4px; border: 1px solid #ddd; max-height: 120px; overflow-y: auto;">${this.formatJsonOrText(element.cRequestPayload)}</pre>
        <p><strong>Response (Error / Respuesta):</strong></p>
        <pre style="background: #fff3cd; color: #664d03; padding: 10px; border-radius: 4px; border: 1px solid #ffecb5; max-height: 120px; overflow-y: auto;">${this.formatJsonOrText(element.cResponseData || element.cMensajeError)}</pre>
        <p><strong>StackTrace:</strong></p>
        <pre style="background: #212529; color: #f8f9fa; padding: 10px; border-radius: 4px; max-height: 150px; overflow-y: auto; font-size: 11px;">${element.cStackTrace || 'Sin traza disponible'}</pre>
      </div>
    `;

    Swal.fire({
      title: 'Detalle de Error / Petición',
      html: htmlContent,
      icon: 'error',
      width: '750px',
      confirmButtonText: 'Cerrar',
      confirmButtonColor: '#611232'
    });
  }

  formatJsonOrText(val: any): string {
    if (!val) return 'Sin datos';
    if (typeof val === 'object') {
      return JSON.stringify(val, null, 2);
    }
    try {
      const parsed = JSON.parse(val);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return String(val);
    }
  }
}

