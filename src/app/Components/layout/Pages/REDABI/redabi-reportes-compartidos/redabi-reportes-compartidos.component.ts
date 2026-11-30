import { Component, OnInit, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { ReporteService } from 'src/app/Services/reporte.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { ResponseApi } from 'src/app/Interfaces/response-api';

@Component({
  selector: 'app-redabi-reportes-compartidos',
  templateUrl: './redabi-reportes-compartidos.component.html',
  styleUrls: ['./redabi-reportes-compartidos.component.css'],
  standalone: false
})
export class RedabiReportesCompartidosComponent implements OnInit {

  listaReportes: any[] = [];
  reporteSeleccionado: any = null;
  datosReporte: any[] = [];
  columnas: string[] = [];
  cargando: boolean = false;
  iCveEntidadFederativa: number | undefined = undefined;

  dataSource = new MatTableDataSource<any>([]);
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private _reporteService: ReporteService,
    private _utilidadService: UtilidadService
  ) { }

  ngOnInit(): void {
    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    if (usuario && usuario.iCveEntidadFederativa) {
      this.iCveEntidadFederativa = usuario.iCveEntidadFederativa;
    }
    this.obtenerListaReportes();
  }

  obtenerListaReportes() {
    this._reporteService.listaCompartidos().subscribe({
      next: (data: ResponseApi) => {
        if (data.status) {
          this.listaReportes = data.value;
          if (!this.iCveEntidadFederativa) {
            this.agregarReportesNacionales();
          }
        } else {
          this._utilidadService.mostrarAlerta("No se pudo obtener la lista de reportes compartidos", "Error");
        }
      },
      error: (e) => {
        console.error(e);
        this._utilidadService.mostrarAlerta("Error de conexión al obtener reportes compartidos", "Error");
      }
    });
  }

  // Quien no tiene estado (Subgerencia y demás nacionales) ve también el catálogo completo de Reportes,
  // sin repetir los que ya son compartidos. Esos salen solo en CSV, como en su pantalla: son pesados para la tabla.
  agregarReportesNacionales() {
    this._reporteService.lista().subscribe({
      next: (data: ResponseApi) => {
        if (!data.status) { return; }
        const yaListados = new Set(this.listaReportes.map(r => r.cSP));
        const nacionales = (data.value || [])
          .filter((r: any) => !yaListados.has(r.cSP))
          .map((r: any) => ({ ...r, bSoloCSV: true }));
        this.listaReportes = [...this.listaReportes, ...nacionales];
      }
    });
  }

  generarReporte() {
    if (!this.reporteSeleccionado) return;

    this.cargando = true;
    this.datosReporte = [];
    this.columnas = [];
    this.dataSource.data = [];

    this._reporteService.ejecutar(this.reporteSeleccionado.cSP, this.iCveEntidadFederativa).subscribe({
      next: (data: ResponseApi) => {
        this.cargando = false;
        if (data.status) {
          this.datosReporte = data.value;
          if (this.datosReporte.length > 0) {
            this.columnas = Object.keys(this.datosReporte[0]);
            this.dataSource = new MatTableDataSource(this.datosReporte);
            setTimeout(() => {
              this.dataSource.paginator = this.paginator;
              this.dataSource.sort = this.sort;
            });
          } else {
            this._utilidadService.mostrarAlerta("El reporte no devolvió resultados", "Info");
          }
        } else {
          this._utilidadService.mostrarAlerta("Error al generar el reporte: " + data.msg, "Error");
        }
      },
      error: (e) => {
        this.cargando = false;
        console.error(e);
        this._utilidadService.mostrarAlerta("Error de conexión al generar el reporte", "Error");
      }
    });
  }

  descargando: boolean = false;

  exportarCSV() {
    if (!this.reporteSeleccionado) return;

    this.descargando = true;
    this._reporteService.exportarCSV(this.reporteSeleccionado.cSP, this.iCveEntidadFederativa).subscribe({
      next: (blob: Blob) => {
        this.descargando = false;
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.setAttribute('hidden', '');
        a.setAttribute('href', url);
        a.setAttribute('download', `${this.reporteSeleccionado.cDescripcion}_${new Date().getTime()}.csv`);
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      },
      error: (e) => {
        this.descargando = false;
        console.error(e);
        this._utilidadService.mostrarAlerta("Error al descargar el archivo CSV", "Error");
      }
    });
  }

}
