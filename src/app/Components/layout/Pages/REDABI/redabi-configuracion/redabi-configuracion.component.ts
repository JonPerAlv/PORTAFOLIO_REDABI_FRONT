import { Component, OnInit, ViewChild } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import Swal from 'sweetalert2';

export interface ConfiguracionSistemaItem {
  cClave: string;
  cValor: string;
  cTipoDato: string;
  cDescripcion?: string;
  bModificablePorAdmin: boolean;
  dFechaModificacion?: string;
  iCveUsuarioModificacion?: number;
}

@Component({
  selector: 'app-redabi-configuracion',
  templateUrl: './redabi-configuracion.component.html',
  styleUrls: ['./redabi-configuracion.component.css'],
  standalone: false
})
export class RedabiConfiguracionComponent implements OnInit {
  columnasTabla: string[] = ['cClave', 'cValor', 'cTipoDato', 'cDescripcion', 'dFechaModificacion', 'acciones'];
  dataSource = new MatTableDataSource<ConfiguracionSistemaItem>([]);
  cargando = false;

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService
  ) {}

  ngOnInit(): void {
    this.cargarConfiguraciones();
  }

  cargarConfiguraciones(): void {
    this.cargando = true;
    this._catalogosService.Leer_ConfiguracionSistema().subscribe({
      next: (res) => {
        this.cargando = false;
        if (res && res.status && Array.isArray(res.value)) {
          this.dataSource.data = res.value;
          this.dataSource.paginator = this.paginator;
          this.dataSource.sort = this.sort;
        } else {
          this.dataSource.data = [];
        }
      },
      error: (e) => {
        this.cargando = false;
        this._utilidadService.mostrarAlerta('Error al consultar las configuraciones del sistema', 'Error');
        console.error(e);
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

  editarConfiguracion(item: ConfiguracionSistemaItem): void {
    const esBooleano = item.cTipoDato === 'BOOLEAN';
    const campoValorHtml = esBooleano ? `
      <select id="swal-input-valor" class="swal2-select" style="width: 100%; margin: 0 0 12px 0; display: block; font-size: 15px; padding: 8px 12px; border-radius: 6px; border: 1px solid #ccc;">
        <option value="1" ${item.cValor === '1' || item.cValor?.toLowerCase() === 'true' ? 'selected' : ''}>1 - Habilitado (Permitir captura)</option>
        <option value="0" ${item.cValor === '0' || item.cValor?.toLowerCase() === 'false' ? 'selected' : ''}>0 - Deshabilitado (Bloquear captura)</option>
      </select>
    ` : `
      <input id="swal-input-valor" class="swal2-input" style="width: 100%; margin: 0 0 12px 0;" value="${item.cValor}">
    `;

    Swal.fire({
      title: `Editar: ${item.cClave}`,
      html: `
        <div style="text-align: left; font-size: 14px;">
          <p style="margin-bottom: 6px;"><strong>Descripción:</strong> ${item.cDescripcion || 'Sin descripción'}</p>
          <p style="margin-bottom: 12px; color: #666;"><strong>Tipo de dato:</strong> <code>${item.cTipoDato}</code></p>
          <label style="font-weight: 600; display: block; margin-bottom: 4px;">Valor Operativo:</label>
          ${campoValorHtml}
          <label style="font-weight: 600; display: block; margin-bottom: 4px;">Descripción:</label>
          <textarea id="swal-input-desc" class="swal2-textarea" style="width: 100%; margin: 0;">${item.cDescripcion || ''}</textarea>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Guardar Cambios',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#9b2247',
      focusConfirm: false,
      preConfirm: () => {
        const inputValor = (document.getElementById('swal-input-valor') as HTMLInputElement | HTMLSelectElement)?.value?.trim();
        const inputDesc = (document.getElementById('swal-input-desc') as HTMLTextAreaElement)?.value?.trim();

        if (inputValor === undefined || inputValor === null || inputValor === '') {
          Swal.showValidationMessage('El valor no puede estar vacío');
          return false;
        }

        // Validación de tipo de dato
        if (item.cTipoDato === 'INT') {
          const num = parseInt(inputValor, 10);
          if (isNaN(num)) {
            Swal.showValidationMessage('El valor debe ser un número entero válido');
            return false;
          }
        } else if (item.cTipoDato === 'DECIMAL') {
          const num = parseFloat(inputValor);
          if (isNaN(num)) {
            Swal.showValidationMessage('El valor debe ser un número decimal válido');
            return false;
          }
        } else if (item.cTipoDato === 'BOOLEAN') {
          const v = inputValor.toLowerCase();
          if (v !== 'true' && v !== 'false' && v !== '1' && v !== '0') {
            Swal.showValidationMessage('El valor debe ser 1 o 0');
            return false;
          }
        }

        return { cValor: inputValor, cDescripcion: inputDesc };
      }
    }).then((result) => {
      if (result.isConfirmed && result.value) {
        const payload: ConfiguracionSistemaItem = {
          ...item,
          cValor: result.value.cValor,
          cDescripcion: result.value.cDescripcion
        };

        this._catalogosService.Guardar_ConfiguracionSistema(payload).subscribe({
          next: (res) => {
            if (res && res.status) {
              this._utilidadService.mostrarAlerta(`Parámetro "${item.cClave}" actualizado con éxito`, 'Éxito');
              this.cargarConfiguraciones();
            } else {
              this._utilidadService.mostrarAlerta(res.msg || 'No se pudo guardar la configuración', 'Error');
            }
          },
          error: (e) => {
            this._utilidadService.mostrarAlerta('Error de comunicación al actualizar la configuración', 'Error');
            console.error(e);
          }
        });
      }
    });
  }
}
