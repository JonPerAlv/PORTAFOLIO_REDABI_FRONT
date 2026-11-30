import { Component, OnInit } from '@angular/core';
import { ReporteService } from 'src/app/Services/reporte.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { ResponseApi } from 'src/app/Interfaces/response-api';

@Component({
  selector: 'app-redabi-reportes',
  templateUrl: './redabi-reportes.component.html',
  styleUrls: ['./redabi-reportes.component.css'],
  standalone: false
})
export class RedabiReportesComponent implements OnInit {

  listaReportes: any[] = [];
  reporteSeleccionado: any = null;
  listaEntidades: any[] = [];
  entidadSeleccionada: any = null;

  descargando: boolean = false;

  constructor(
    private _reporteService: ReporteService,
    private _unidadesService: UnidadesService,
    private _utilidadService: UtilidadService
  ) { }

  ngOnInit(): void {
    this.obtenerListaReportes();
    this.cargarEntidades();
  }

  cargarEntidades() {
    this._unidadesService.Leer_CatEntidadFederativa().subscribe(res => {
      if (res.status) {
        this.listaEntidades = res.value || [];
      }
    });
  }

  obtenerListaReportes() {
    this._reporteService.lista().subscribe({
      next: (data: ResponseApi) => {
        if (data.status) {
          this.listaReportes = data.value;
        } else {
          this._utilidadService.mostrarAlerta("No se pudo obtener la lista de reportes", "Error");
        }
      },
      error: (e) => {
        console.error(e);
        this._utilidadService.mostrarAlerta("Error de conexión al obtener reportes", "Error");
      }
    });
  }

  exportarCSV() {
    if (!this.reporteSeleccionado) return;

    this.descargando = true;
    const entId = this.entidadSeleccionada ? Number(this.entidadSeleccionada) : undefined;
    this._reporteService.exportarCSV(this.reporteSeleccionado.cSP, entId).subscribe({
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
