import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import { TecnicosService } from 'src/app/Services/tecnicos.service';

@Component({
  selector: 'app-redabi-bitacora-consulta',
  templateUrl: './redabi-bitacora-consulta.component.html',
  styleUrls: ['./redabi-bitacora-consulta.component.css'],
  standalone: false
})
export class RedabiBitacoraConsultaComponent implements OnInit {

  loading: boolean = false;
  listaEntidades: any[] = [];
  listaMunicipios: any[] = [];
  listaTecnicos: any[] = [];
  tiposActividad: any[] = [];

  filtroEntidad: number | null = null;
  filtroMunicipio: number | null = null;
  filtroTecnico: number | null = null;
  filtroTipoActividad: number | null = null;

  bitacoras: any[] = [];
  iCveUsuarioSesion: number = 1;

  // Modal para rechazo / observaciones
  mostrarModalValidacion: boolean = false;
  bitacoraSeleccionada: any = null;
  estatusAccion: string = 'APROBADO';
  cObservacionesEstatal: string = '';

  constructor(
    private http: HttpClient,
    private utilidadService: UtilidadService,
    private unidadesService: UnidadesService,
    private tecnicosService: TecnicosService
  ) {}

  ngOnInit(): void {
    const sesion = this.utilidadService.obtenerSesionUsuarioStorage();
    if (sesion && sesion.iCveUsuario) {
      this.iCveUsuarioSesion = sesion.iCveUsuario;
    }
    this.cargarCatalogos();
    this.consultarBitacoras();
  }

  cargarCatalogos() {
    this.unidadesService.Leer_CatEntidadFederativa().subscribe({
      next: (res) => { if (res.status) this.listaEntidades = res.value || []; }
    });
    this.tecnicosService.REDABI_Leer_Lista_V_DatosTecnico({}).subscribe({
      next: (res) => { if (res.status) this.listaTecnicos = res.value || []; }
    });
    this.http.get<any>(`${environment.endpoint}Bitacora/ListarTiposActividad`).subscribe({
      next: (res) => { if (res.status) this.tiposActividad = res.value || []; }
    });
  }

  onEntidadChange() {
    if (this.filtroEntidad) {
      this.unidadesService.Leer_CatMunicipios(this.filtroEntidad).subscribe({
        next: (res) => { if (res.status) this.listaMunicipios = res.value || []; }
      });
    } else {
      this.listaMunicipios = [];
    }
  }

  consultarBitacoras() {
    this.loading = true;
    let query = `${environment.endpoint}Bitacora/ListarBitacoras?`;
    if (this.filtroEntidad) query += `iCveEntidadFederativa=${this.filtroEntidad}&`;
    if (this.filtroMunicipio) query += `iCveMunicipio=${this.filtroMunicipio}&`;
    if (this.filtroTecnico) query += `iCveTecnico=${this.filtroTecnico}&`;
    if (this.filtroTipoActividad) query += `iCveTipoActividad=${this.filtroTipoActividad}&`;

    this.http.get<any>(query).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.status) this.bitacoras = res.value || [];
      },
      error: () => {
        this.loading = false;
        this.utilidadService.mostrarAlerta('Error al consultar bitácoras', 'error');
      }
    });
  }

  limpiarFiltros() {
    this.filtroEntidad = null;
    this.filtroMunicipio = null;
    this.filtroTecnico = null;
    this.filtroTipoActividad = null;
    this.consultarBitacoras();
  }

  // Dashboard Stats
  get totalEventos(): number { return this.bitacoras.length; }
  get totalAsistentes(): number { return this.bitacoras.reduce((sum, b) => sum + (b.iConteoTotal || 0), 0); }
  get totalHombres(): number { return this.bitacoras.reduce((sum, b) => sum + (b.iConteoHombres || 0), 0); }
  get totalMujeres(): number { return this.bitacoras.reduce((sum, b) => sum + (b.iConteoMujeres || 0), 0); }
  get porcentajeHombres(): number {
    return this.totalAsistentes > 0 ? Math.round((this.totalHombres / this.totalAsistentes) * 100) : 0;
  }
  get porcentajeMujeres(): number {
    return this.totalAsistentes > 0 ? Math.round((this.totalMujeres / this.totalAsistentes) * 100) : 0;
  }

  // Exportar Excel (.csv masivo)
  exportarExcel() {
    let query = `${environment.endpoint}Bitacora/ExportarExcel?`;
    if (this.filtroEntidad) query += `iCveEntidadFederativa=${this.filtroEntidad}&`;
    if (this.filtroMunicipio) query += `iCveMunicipio=${this.filtroMunicipio}&`;
    if (this.filtroTecnico) query += `iCveTecnico=${this.filtroTecnico}&`;
    if (this.filtroTipoActividad) query += `iCveTipoActividad=${this.filtroTipoActividad}&`;

    window.open(query, '_blank');
  }

  // Validación Estatal / NC
  abrirModalValidacion(bitacora: any, estatus: string) {
    this.bitacoraSeleccionada = bitacora;
    this.estatusAccion = estatus;
    this.cObservacionesEstatal = bitacora.cObservacionesEstatal || '';
    if (estatus === 'APROBADO' && !this.cObservacionesEstatal) {
      this.ejecutarValidacion();
    } else {
      this.mostrarModalValidacion = true;
    }
  }

  cerrarModalValidacion() {
    this.mostrarModalValidacion = false;
    this.bitacoraSeleccionada = null;
  }

  ejecutarValidacion() {
    if (!this.bitacoraSeleccionada) return;

    const payload = {
      iCveBitacora: this.bitacoraSeleccionada.iCveBitacora,
      cEstatusValidacion: this.estatusAccion,
      cObservacionesEstatal: this.cObservacionesEstatal,
      iCveUsuarioValidacion: this.iCveUsuarioSesion
    };

    this.http.post<any>(`${environment.endpoint}Bitacora/ValidarBitacora`, payload).subscribe({
      next: (res) => {
        if (res.status) {
          this.utilidadService.mostrarAlerta(`Bitacora #${this.bitacoraSeleccionada.iCveBitacora} marcada como ${this.estatusAccion}`, 'exito');
          this.cerrarModalValidacion();
          this.consultarBitacoras();
        } else {
          this.utilidadService.mostrarAlerta(res.msg || 'Error al validar bitácora', 'error');
        }
      }
    });
  }

  descargarFichaPdf(bitacora: any) {
    window.open(`${environment.endpoint}Bitacora/DescargarFichaPdf/${bitacora.iCveBitacora}`, '_blank');
  }

  getImagenUrl(fotoPath: string | null): string {
    if (!fotoPath) return '';
    if (fotoPath.startsWith('http')) return fotoPath;
    return `${environment.endpoint}Bitacora/VerFoto/${fotoPath}`;
  }
}
