import { Component, OnInit, ViewChild } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { SelectionModel } from '@angular/cdk/collections';
import { TecnicoCargaMasivaDTO, ResultadoValidacionCargaMasivaDTO, CargaMasivaRequestDTO, ResultadoCargaMasivaDTO } from 'src/app/Interfaces/tecnico-carga-masiva-dto';
import { CargaMasivaService } from 'src/app/Services/carga-masiva.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import Swal from 'sweetalert2';
import * as XLSX from 'xlsx';

@Component({
  selector: 'app-carga-masiva-tecnicos',
  templateUrl: './carga-masiva-tecnicos.component.html',
  styleUrl: './carga-masiva-tecnicos.component.css',
  standalone: false
})
export class CargaMasivaTecnicosComponent implements OnInit {
  displayedColumns: string[] = ['select', 'numeroFila', 'curp', 'primerApellido', 'segundoApellido', 'nombre', 'entidad', 'municipio', 'correoElectronico', 'telefono', 'estado', 'detalles'];
  dataRegistros = new MatTableDataSource<TecnicoCargaMasivaDTO>();
  selection = new SelectionModel<TecnicoCargaMasivaDTO>(true, []);
  @ViewChild(MatPaginator) paginacionTabla: MatPaginator;
  
  loading: boolean = false;
  archivoSeleccionado: File | null = null;
  validacionRealizada: boolean = false;
  registrosValidos: number = 0;
  registrosInvalidos: number = 0;
  
  // Para el usuario actual
  iCveUsuario: number = 0;
  
  constructor(
    private _cargaMasivaService: CargaMasivaService,
    private _utilidadService: UtilidadService
  ) { }

  ngOnInit(): void {
    // Obtener usuario de sesión
  

  this.iCveUsuario = this._utilidadService.obtenerSesionUsuarioStorage()?.iCveUsuario || 0;
}
  ngAfterViewInit(): void {
    this.dataRegistros.paginator = this.paginacionTabla;
  }

  /**
   * Manejar selección de archivo
   */
  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      if (!file.name.toLowerCase().endsWith('.xlsx') && !file.name.toLowerCase().endsWith('.xls')) {
        this._utilidadService.mostrarAlerta('Por favor seleccione un archivo Excel válido (.xlsx o .xls)', 'Error');
        return;
      }
      
      this.archivoSeleccionado = file;
      this.leerArchivoExcel(file);
    }
  }

  /**
   * Leer archivo Excel y cargar datos en la tabla
   */
  leerArchivoExcel(file: File): void {
    this.loading = true;
    const reader = new FileReader();
    
    reader.onload = (e: any) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
        
        this.procesarDatosExcel(jsonData);
      } catch (error) {
        console.error('Error al leer el archivo:', error);
        this._utilidadService.mostrarAlerta('Error al procesar el archivo Excel', 'Error');
      } finally {
        this.loading = false;
      }
    };
    
    reader.readAsArrayBuffer(file);
  }

  /**
   * Procesar datos del Excel
   */
  procesarDatosExcel(jsonData: any[]): void {
    if (jsonData.length < 2) {
      this._utilidadService.mostrarAlerta('El archivo no contiene datos', 'Error');
      return;
    }
    
    const registros: TecnicoCargaMasivaDTO[] = [];
    
    // Saltar la primera fila (encabezados)
    for (let i = 1; i < jsonData.length; i++) {
      const row = jsonData[i];
      
      // Validar que la fila tenga datos
      if (!row || row.length === 0 || !row[0]) continue;
      
      // Leer datos directamente del Excel (cada columna ya está separada)
      // Estructura: ENTIDAD | MUNICIPIO | CURP | PRIMER APELLIDO | SEGUNDO APELLIDO | NOMBRE | TELEFONO | CORREO ELECTRONICO
      const registro: TecnicoCargaMasivaDTO = {
        numeroFila: i + 1,
        entidad: row[0] ? row[0].toString().trim() : '',
        municipio: row[1] ? row[1].toString().trim() : '',
        curp: row[2] ? row[2].toString().trim().toUpperCase() : '',
        primerApellido: row[3] ? row[3].toString().trim() : '',
        segundoApellido: row[4] ? row[4].toString().trim() : '',
        nombre: row[5] ? row[5].toString().trim() : '',
        telefono: row[6] ? row[6].toString().trim() : '',
        correoElectronico: row[7] ? row[7].toString().trim().toLowerCase() : '',
        esValido: false,
        errores: [],
        advertencias: [],
        seleccionado: false
      };
      
      // Validación local básica de CURP usando la función existente
      if (registro.curp && !this._utilidadService.ValidarCURP(registro.curp)) {
        registro.errores.push('CURP no tiene formato válido');
        registro.esValido = false;
      }
      
      registros.push(registro);
    }
    
    if (registros.length === 0) {
      this._utilidadService.mostrarAlerta('No se encontraron registros válidos en el archivo', 'Advertencia');
      return;
    }
    
    this.dataRegistros.data = registros;
    this.validacionRealizada = false;
    this.selection.clear();
    
    // Forzar actualización del paginador después de que Angular procese el cambio
    setTimeout(() => {
      if (this.paginacionTabla) {
        this.dataRegistros.paginator = this.paginacionTabla;
        this.paginacionTabla.firstPage();
      }
    }, 0);
    
    // console.log('Registros cargados:', registros.length);
    // console.log('Datos en tabla:', this.dataRegistros.data.length);
    
    this._utilidadService.mostrarAlerta(`Se cargaron ${registros.length} registros. Haga clic en "Validar" para revisar los datos.`, 'Éxito');
  }

  /**
   * Validar todos los registros
   */
  validarRegistros(): void {
    if (this.dataRegistros.data.length === 0) {
      this._utilidadService.mostrarAlerta('No hay registros para validar', 'Advertencia');
      return;
    }
    
    this.loading = true;
    
    this._cargaMasivaService.validarCargaMasiva(this.dataRegistros.data).subscribe({
      next: (response) => {
        if (response.status) {
          const resultado: ResultadoValidacionCargaMasivaDTO = response.value;
          this.dataRegistros.data = resultado.registros;
          this.registrosValidos = resultado.registrosValidos;
          this.registrosInvalidos = resultado.registrosInvalidos;
          this.validacionRealizada = true;
          
          // Forzar actualización del paginador después de que Angular procese el cambio
          setTimeout(() => {
            if (this.paginacionTabla) {
              this.dataRegistros.paginator = this.paginacionTabla;
              this.paginacionTabla.firstPage();
            }
          }, 0);
          
          // console.log('Validación completada. Registros:', resultado.registros.length);
          
          // Seleccionar automáticamente los registros válidos
          this.seleccionarValidos();
          
          Swal.fire({
            icon: 'info',
            title: 'Validación completada',
            html: `
              <div class="text-start">
                <p><strong>Registros válidos:</strong> ${resultado.registrosValidos}</p>
                <p><strong>Registros inválidos:</strong> ${resultado.registrosInvalidos}</p>
                <p class="mt-3">Los registros válidos han sido seleccionados automáticamente. 
                   Puede desmarcar los que no desee cargar antes de procesar.</p>
              </div>
            `,
            confirmButtonText: 'Entendido'
          });
        } else {
          this._utilidadService.mostrarAlerta(response.msg || 'Error al validar registros', 'Error');
        }
        this.loading = false;
      },
      error: (error) => {
        console.error('Error en validación:', error);
        this._utilidadService.mostrarAlerta('Error al comunicarse con el servidor', 'Error');
        this.loading = false;
      }
    });
  }

  /**
   * Seleccionar automáticamente los registros válidos
   */
  seleccionarValidos(): void {
    this.selection.clear();
    this.dataRegistros.data.forEach(registro => {
      if (registro.esValido) {
        this.selection.select(registro);
      }
    });
  }

  /**
   * Procesar carga masiva
   */
  procesarCarga(): void {
    if (!this.validacionRealizada) {
      this._utilidadService.mostrarAlerta('Debe validar los registros antes de procesarlos', 'Advertencia');
      return;
    }
    
    const registrosSeleccionados = this.selection.selected;
    
    if (registrosSeleccionados.length === 0) {
      this._utilidadService.mostrarAlerta('Debe seleccionar al menos un registro para cargar', 'Advertencia');
      return;
    }
    
    // Verificar que todos los seleccionados sean válidos
    const hayInvalidos = registrosSeleccionados.some(r => !r.esValido);
    if (hayInvalidos) {
      this._utilidadService.mostrarAlerta('No puede cargar registros inválidos. Deselecciónelos primero.', 'Error');
      return;
    }
    
    Swal.fire({
      icon: 'question',
      title: '¿Confirmar carga?',
      html: `Se cargarán <strong>${registrosSeleccionados.length}</strong> técnico(s) al sistema.<br>Esta acción no se puede deshacer.`,
      showCancelButton: true,
      confirmButtonText: 'Sí, cargar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33'
    }).then((result) => {
      if (result.isConfirmed) {
        this.ejecutarCarga(registrosSeleccionados);
      }
    });
  }

  /**
   * Ejecutar la carga de técnicos
   */
  ejecutarCarga(registros: TecnicoCargaMasivaDTO[]): void {
    this.loading = true;
    
    const request: CargaMasivaRequestDTO = {
      registros: registros,
      iCveUsuarioRegistro: this.iCveUsuario
    };
    
    this._cargaMasivaService.procesarCargaMasiva(request).subscribe({
      next: (response) => {
        if (response.status) {
          const resultado: ResultadoCargaMasivaDTO = response.value;
          
          this.mostrarResultadoCarga(resultado);
          
          // Limpiar la tabla después de la carga exitosa
          if (resultado.exitosos > 0) {
            this.limpiarFormulario();
          }
        } else {
          this._utilidadService.mostrarAlerta(response.msg || 'Error al procesar la carga', 'Error');
        }
        this.loading = false;
      },
      error: (error) => {
        console.error('Error en carga masiva:', error);
        this._utilidadService.mostrarAlerta('Error al comunicarse con el servidor', 'Error');
        this.loading = false;
      }
    });
  }

  /**
   * Mostrar resultado de la carga
   */
  mostrarResultadoCarga(resultado: ResultadoCargaMasivaDTO): void {
    let detalleHtml = '<div class="text-start"><table class="table table-sm"><thead><tr><th>Fila</th><th>CURP</th><th>Estado</th></tr></thead><tbody>';
    
    resultado.detalles.forEach(detalle => {
      const icono = detalle.exitoso ? '✅' : '❌';
      detalleHtml += `<tr><td>${detalle.numeroFila}</td><td>${detalle.curp}</td><td>${icono} ${detalle.mensaje}</td></tr>`;
    });
    
    detalleHtml += '</tbody></table></div>';
    
    Swal.fire({
      icon: resultado.fallidos === 0 ? 'success' : 'warning',
      title: 'Resultado de la carga',
      html: `
        <div class="text-start">
          <p><strong>Total procesados:</strong> ${resultado.totalProcesados}</p>
          <p><strong>Exitosos:</strong> ${resultado.exitosos}</p>
          <p><strong>Fallidos:</strong> ${resultado.fallidos}</p>
          <hr>
          ${detalleHtml}
        </div>
      `,
      width: 800,
      confirmButtonText: 'Cerrar',
      showCancelButton: true,
      cancelButtonText: 'Imprimir reporte'
    }).then((result) => {
      if (result.isDismissed && result.dismiss === Swal.DismissReason.cancel) {
        this.imprimirReporte(resultado);
      }
    });
  }

  /**
   * Imprimir reporte de validación/carga
   */
  imprimirReporte(resultado?: ResultadoCargaMasivaDTO): void {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    
    let contenido = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Reporte de Carga Masiva de Técnicos</title>
        <style>
          body { font-family: 'Noto Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 20px; }
          h1 { color: #611323; border-bottom: 3px solid #a57f2c; padding-bottom: 10px; font-family: 'Patria', 'Noto Sans', sans-serif; }
          h2 { color: #334155; margin-top: 30px; font-family: 'Noto Sans', sans-serif; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
          th { background-color: #611323; color: white; }
          tr:nth-child(even) { background-color: #f2f2f2; }
          .valido { color: #1e5b4f; font-weight: bold; }
          .invalido { color: #dc2626; font-weight: bold; }
          .resumen { background-color: #fdfbf7; border-left: 4px solid #a57f2c; padding: 15px; border-radius: 8px; margin: 20px 0; }
          .resumen p { margin: 5px 0; }
          @media print { button { display: none; } }
        </style>
      </head>
      <body>
        <h1>Reporte de Carga Masiva de Técnicos - REDABI</h1>
        <p><strong>Fecha:</strong> ${new Date().toLocaleString('es-MX')}</p>
    `;
    
    if (resultado) {
      // Reporte de resultados de carga
      contenido += `
        <div class="resumen">
          <h2>Resumen de Carga</h2>
          <p><strong>Total procesados:</strong> ${resultado.totalProcesados}</p>
          <p><strong>Exitosos:</strong> ${resultado.exitosos}</p>
          <p><strong>Fallidos:</strong> ${resultado.fallidos}</p>
        </div>
        
        <h2>Detalles de Procesamiento</h2>
        <table>
          <thead>
            <tr>
              <th>Fila</th>
              <th>CURP</th>
              <th>Nombre</th>
              <th>Estado</th>
              <th>Mensaje</th>
            </tr>
          </thead>
          <tbody>
      `;
      
      resultado.detalles.forEach(detalle => {
        const clase = detalle.exitoso ? 'valido' : 'invalido';
        contenido += `
          <tr>
            <td>${detalle.numeroFila}</td>
            <td>${detalle.curp}</td>
            <td>${detalle.nombre}</td>
            <td class="${clase}">${detalle.exitoso ? 'EXITOSO' : 'FALLIDO'}</td>
            <td>${detalle.mensaje}</td>
          </tr>
        `;
      });
      
      contenido += `
          </tbody>
        </table>
      `;
    } else {
      // Reporte de validación
      contenido += `
        <div class="resumen">
          <h2>Resumen de Validación</h2>
          <p><strong>Registros válidos:</strong> ${this.registrosValidos}</p>
          <p><strong>Registros inválidos:</strong> ${this.registrosInvalidos}</p>
          <p><strong>Total:</strong> ${this.dataRegistros.data.length}</p>
        </div>
        
        <h2>Detalles de Validación</h2>
        <table>
          <thead>
            <tr>
              <th>Fila</th>
              <th>CURP</th>
              <th>Primer Apellido</th>
              <th>Segundo Apellido</th>
              <th>Nombre(s)</th>
              <th>Entidad</th>
              <th>Municipio</th>
              <th>Correo</th>
              <th>Estado</th>
              <th>Observaciones</th>
            </tr>
          </thead>
          <tbody>
      `;
      
      this.dataRegistros.data.forEach(registro => {
        const clase = registro.esValido ? 'valido' : 'invalido';
        const observaciones = [...registro.errores, ...registro.advertencias].join('; ');
        
        contenido += `
          <tr>
            <td>${registro.numeroFila}</td>
            <td>${registro.curp}</td>
            <td>${registro.primerApellido}</td>
            <td>${registro.segundoApellido}</td>
            <td>${registro.nombre}</td>
            <td>${registro.entidad}</td>
            <td>${registro.municipio}</td>
            <td>${registro.correoElectronico}</td>
            <td class="${clase}">${registro.esValido ? 'VÁLIDO' : 'INVÁLIDO'}</td>
            <td>${observaciones}</td>
          </tr>
        `;
      });
      
      contenido += `
          </tbody>
        </table>
      `;
    }
    
    contenido += `
        <div style="margin-top: 40px; text-align: center;">
          <button onclick="window.print()" style="padding: 10px 20px; background-color: #1e3a8a; color: white; border: none; border-radius: 5px; cursor: pointer; font-size: 16px;">
            Imprimir
          </button>
        </div>
      </body>
      </html>
    `;
    
    printWindow.document.write(contenido);
    printWindow.document.close();
  }

  /**
   * Limpiar formulario
   */
  limpiarFormulario(): void {
    this.dataRegistros.data = [];
    this.selection.clear();
    this.archivoSeleccionado = null;
    this.validacionRealizada = false;
    this.registrosValidos = 0;
    this.registrosInvalidos = 0;
    
    // Limpiar el input de archivo
    const fileInput = document.getElementById('fileInput') as HTMLInputElement;
    if (fileInput) {
      fileInput.value = '';
    }
  }

  /**
   * Selección de tabla
   */
  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.dataRegistros.data.length;
    return numSelected === numRows;
  }

  toggleAllRows() {
    if (this.isAllSelected()) {
      this.selection.clear();
      return;
    }
    this.selection.select(...this.dataRegistros.data);
  }

  checkboxLabel(row?: TecnicoCargaMasivaDTO): string {
    if (!row) {
      return `${this.isAllSelected() ? 'deseleccionar' : 'seleccionar'} todo`;
    }
    return `${this.selection.isSelected(row) ? 'deseleccionar' : 'seleccionar'} fila ${row.numeroFila}`;
  }

  aplicarFiltroTabla(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataRegistros.filter = filterValue.trim().toLowerCase();
  }

  /**
   * Obtener clase de estado
   */
  getEstadoClass(registro: TecnicoCargaMasivaDTO): string {
    if (!this.validacionRealizada) return 'pill-info';
    return registro.esValido ? 'pill-success' : 'pill-danger';
  }

  getEstadoTexto(registro: TecnicoCargaMasivaDTO): string {
    if (!this.validacionRealizada) return 'Pendiente validación';
    return registro.esValido ? 'Válido' : 'Inválido';
  }

  getEstadoIcono(registro: TecnicoCargaMasivaDTO): string {
    if (!this.validacionRealizada) return 'schedule';
    return registro.esValido ? 'check_circle' : 'error';
  }
}
