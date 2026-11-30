import { Component, Input, OnInit } from '@angular/core';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { DashboardService } from 'src/app/Services/dashboard.service';
import { REDABIDashboardConteosReportesDTO } from 'src/app/Interfaces/redabi-dashboard-conteos-reportes-dto';

/**
 * Tres fichas de descarga (tarjetas, comités, menos de 10 productores) que comparten el inicio de
 * coordinación y el de Oficinas Centrales. Sin entidad, el back acota por el token: un usuario con
 * estado recibe solo el suyo.
 */
@Component({
  selector: 'app-reportes-descarga',
  templateUrl: './reportes-descarga.component.html',
  styleUrls: ['./reportes-descarga.component.css'],
  standalone: false
})
export class ReportesDescargaComponent implements OnInit {
  @Input() iCveEntidadFederativa: number | undefined;

  // El SP de conteos puede tardar casi un minuto; las cifras llegan después
  conteos: REDABIDashboardConteosReportesDTO | null = null;
  errorConteos: boolean = false;
  descargando: string | null = null;

  constructor(
    private _utilidadServicio: UtilidadService,
    private _dashboardService: DashboardService
  ) { }

  ngOnInit(): void {
    this.cargarConteosReportes();
  }

  cargarConteosReportes() {
    this._dashboardService.obtenerConteosReportes(this.iCveEntidadFederativa).subscribe({
      next: (res) => {
        if (res.status && res.value) {
          this.conteos = res.value;
        } else {
          this.errorConteos = true;
        }
      },
      error: () => { this.errorConteos = true; }
    });
  }

  /** Excel con una hoja por lista del back; las llaves de cada fila ya son los encabezados. */
  descargarReporte(cReporte: string) {
    const hojasPorReporte: { [clave: string]: string[] } = {
      TARJETAS: ['Resumen por técnico', 'Detalle por comunidad', 'Pendientes'],
      COMITES: ['Comités'],
      MENOS10: ['Menos de 10 productores']
    };
    const archivoPorReporte: { [clave: string]: string } = {
      TARJETAS: 'Comunidades_requisitos_tarjetas',
      COMITES: 'Comites_listos',
      MENOS10: 'Comunidades_menos_de_10_productores'
    };
    this.descargando = cReporte;
    this._dashboardService.reporte(cReporte, this.iCveEntidadFederativa).subscribe({
      next: async (res) => {
        if (this._utilidadServicio.hayErrorApi(res, 'Reporte')) { this.descargando = null; return; }
        const listas: any[][] = res.value || [];
        if (!listas.some(filas => filas?.length)) {
          this.descargando = null;
          this._utilidadServicio.mostrarAlerta('No hay datos para el reporte.', 'Atención');
          return;
        }
        try {
          const XLSX = await import('xlsx');
          const libro = XLSX.utils.book_new();
          listas.forEach((filas, i) => {
            if (!filas?.length) { return; }
            const hoja = XLSX.utils.json_to_sheet(filas);
            hoja['!cols'] = Object.keys(filas[0]).map(k => ({ wch: Math.min(45, Math.max(k.length, 10)) }));
            hoja['!autofilter'] = { ref: hoja['!ref'] as string };
            XLSX.utils.book_append_sheet(libro, hoja, hojasPorReporte[cReporte][i] || `Hoja ${i + 1}`);
          });
          // sv-SE da AAAA-MM-DD en hora local; toISOString es UTC y después de las 18 h sale el día siguiente
          XLSX.writeFile(libro, `${archivoPorReporte[cReporte] || 'Reporte'}_${new Date().toLocaleDateString('sv-SE')}.xlsx`);
        } catch {
          this._utilidadServicio.mostrarAlerta('No se pudo generar el Excel.', 'Error');
        }
        this.descargando = null;
      },
      error: () => {
        this.descargando = null;
        this._utilidadServicio.mostrarAlerta('No se pudo generar el reporte.', 'Error');
      }
    });
  }
}
