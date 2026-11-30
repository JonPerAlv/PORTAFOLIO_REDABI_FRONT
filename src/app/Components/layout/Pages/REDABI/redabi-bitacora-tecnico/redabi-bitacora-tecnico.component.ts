import { Component, OnInit, ElementRef, ViewChild } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { ComunidadesService } from 'src/app/Services/comunidades.service';
import * as L from 'leaflet';

@Component({
  selector: 'app-redabi-bitacora-tecnico',
  templateUrl: './redabi-bitacora-tecnico.component.html',
  styleUrls: ['./redabi-bitacora-tecnico.component.css'],
  standalone: false
})
export class RedabiBitacoraTecnicoComponent implements OnInit {

  loading: boolean = false;
  intentandoGuardar: boolean = false;
  tiposActividad: any[] = [];
  comunidades: any[] = [];

  iCveTecnico: number = 0;
  iCveUsuario: number = 0;
  idEntidadTecnico: number | null = null;
  cDescEntidadTecnico: string = '';

  iCveComunidad: number | null = null;
  comunidadSeleccionadaObj: any = null;
  errorEntidadNoCoincide: string | null = null;

  iCveTipoActividad: number | null = null;
  cDescripcionActividad: string = '';
  iConteoHombres: number = 0;
  iConteoMujeres: number = 0;
  cCoordenadasGPS: string = '';
  dFechaActividad: string = new Date().toISOString().substring(0, 10);
  archivoSeleccionado: File | null = null;

  mostrarMapaModal: boolean = false;
  private map: L.Map | null = null;
  private marker: L.Marker | null = null;

  historialBitacoras: any[] = [];

  constructor(
    private http: HttpClient,
    private utilidadService: UtilidadService,
    private comunidadesService: ComunidadesService
  ) {}

  ngOnInit(): void {
    const sesion = this.utilidadService.obtenerSesionUsuarioStorage();
    this.iCveTecnico = sesion.iCveTecnico || 0;
    this.iCveUsuario = sesion.iCveUsuario || 1;
    this.idEntidadTecnico = sesion.iCveEntidadFederativa || null;
    this.cDescEntidadTecnico = sesion.cDescEntidadFederativa || 'Sin Entidad';

    this.cargarTiposActividad();
    this.cargarComunidades();
    this.obtenerUbicacionGPS();
    this.cargarHistorial();
  }

  get conteoTotal(): number {
    return (this.iConteoHombres || 0) + (this.iConteoMujeres || 0);
  }

  cargarTiposActividad() {
    this.http.get<any>(`${environment.endpoint}Bitacora/ListarTiposActividad`).subscribe({
      next: (res) => {
        if (res.status) this.tiposActividad = res.value || [];
      }
    });
  }

  cargarComunidades() {
    this.comunidadesService.lista(this.iCveTecnico || undefined).subscribe({
      next: (res) => {
        if (res.status) this.comunidades = res.value || [];
      }
    });
  }

  onComunidadSelectedChange() {
    this.errorEntidadNoCoincide = null;
    if (!this.iCveComunidad) {
      this.comunidadSeleccionadaObj = null;
      return;
    }

    this.comunidadSeleccionadaObj = this.comunidades.find(c => Number(c.iCveComunidad) === Number(this.iCveComunidad));
    
    // Validar coincidencia de Entidad Federativa con la del técnico
    if (this.comunidadSeleccionadaObj && this.idEntidadTecnico && this.idEntidadTecnico > 0) {
      const entComunidad = Number(this.comunidadSeleccionadaObj.iCveEntidadFederativa);
      if (entComunidad !== Number(this.idEntidadTecnico)) {
        this.errorEntidadNoCoincide = `La comunidad '${this.comunidadSeleccionadaObj.cNombreComunidad}' pertenece a una Entidad Federativa diferente a la tuya (${this.cDescEntidadTecnico}). Revisa tu selección.`;
      }
    }
  }

  obtenerUbicacionGPS() {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          this.cCoordenadasGPS = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
          this.utilidadService.mostrarAlerta('Coordenadas GPS capturadas automáticamente', 'exito');
        },
        () => {
          this.utilidadService.mostrarAlerta('No se pudo obtener el GPS automático. Puedes escribir las coordenadas manualmente o elegirlas en el mapa.', 'info');
        }
      );
    }
  }

  toggleMapaModal() {
    this.mostrarMapaModal = !this.mostrarMapaModal;
    if (this.mostrarMapaModal) {
      setTimeout(() => this.inicializarMapa(), 200);
    }
  }

  inicializarMapa() {
    const mapElement = document.getElementById('mapaSelectorBitacora');
    if (!mapElement) return;

    if (this.map) {
      this.map.remove();
      this.map = null;
    }

    let lat = 16.7537;
    let lng = -93.1158;

    if (this.cCoordenadasGPS && this.cCoordenadasGPS.includes(',')) {
      const parts = this.cCoordenadasGPS.split(',');
      const parsedLat = parseFloat(parts[0]);
      const parsedLng = parseFloat(parts[1]);
      if (!isNaN(parsedLat) && !isNaN(parsedLng)) {
        lat = parsedLat;
        lng = parsedLng;
      }
    }

    this.map = L.map('mapaSelectorBitacora').setView([lat, lng], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap'
    }).addTo(this.map);

    this.marker = L.marker([lat, lng], { draggable: true }).addTo(this.map);

    this.marker.on('dragend', (e: any) => {
      const coord = e.target.getLatLng();
      this.cCoordenadasGPS = `${coord.lat.toFixed(6)}, ${coord.lng.toFixed(6)}`;
    });

    this.map.on('click', (e: L.LeafletMouseEvent) => {
      if (this.marker) {
        this.marker.setLatLng(e.latlng);
      } else {
        this.marker = L.marker(e.latlng, { draggable: true }).addTo(this.map!);
      }
      this.cCoordenadasGPS = `${e.latlng.lat.toFixed(6)}, ${e.latlng.lng.toFixed(6)}`;
    });
  }

  confirmarUbicacionMapa() {
    this.mostrarMapaModal = false;
    this.utilidadService.mostrarAlerta(`Ubicación seleccionada: ${this.cCoordenadasGPS}`, 'exito');
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      this.archivoSeleccionado = file;
    }
  }

  guardarBitacora() {
    this.intentandoGuardar = true;

    if (!this.iCveComunidad || !this.iCveTipoActividad || !this.cDescripcionActividad || !this.cCoordenadasGPS) {
      this.utilidadService.mostrarAlerta('Por favor completa los campos marcados en ROJO (*)', 'warning');
      return;
    }

    if (this.errorEntidadNoCoincide) {
      this.utilidadService.mostrarAlerta('No puedes registrar una bitácora en una comunidad que no coincide con tu Entidad Federativa.', 'error');
      return;
    }

    this.loading = true;
    const formData = new FormData();
    if (this.archivoSeleccionado) {
      formData.append('foto', this.archivoSeleccionado);
    }
    formData.append('iCveTecnico', this.iCveTecnico.toString());
    formData.append('iCveComunidad', this.iCveComunidad.toString());
    formData.append('iCveTipoActividad', this.iCveTipoActividad.toString());
    formData.append('cDescripcionActividad', this.cDescripcionActividad);
    formData.append('iConteoHombres', (this.iConteoHombres || 0).toString());
    formData.append('iConteoMujeres', (this.iConteoMujeres || 0).toString());
    formData.append('cCoordenadasGPS', this.cCoordenadasGPS || '');
    formData.append('dFechaActividad', this.dFechaActividad);
    formData.append('iCveUsuarioRegistro', this.iCveUsuario.toString());

    this.http.post<any>(`${environment.endpoint}Bitacora/RegistrarActividad`, formData).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.status) {
          this.utilidadService.mostrarAlerta('Bitácora registrada con éxito 🟢', 'exito');
          this.limpiarFormulario();
          this.cargarHistorial();
        } else {
          this.utilidadService.mostrarAlerta(res.msg || 'Error al registrar la bitácora', 'error');
        }
      },
      error: () => {
        this.loading = false;
        this.utilidadService.mostrarAlerta('Error en el servicio de bitácoras', 'error');
      }
    });
  }

  cargarHistorial() {
    this.http.get<any>(`${environment.endpoint}Bitacora/ListarBitacoras?iCveTecnico=${this.iCveTecnico}`).subscribe({
      next: (res) => {
        if (res.status) this.historialBitacoras = res.value || [];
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

  limpiarFormulario() {
    this.intentandoGuardar = false;
    this.iCveComunidad = null;
    this.comunidadSeleccionadaObj = null;
    this.errorEntidadNoCoincide = null;
    this.iCveTipoActividad = null;
    this.cDescripcionActividad = '';
    this.iConteoHombres = 0;
    this.iConteoMujeres = 0;
    this.archivoSeleccionado = null;
    this.obtenerUbicacionGPS();
  }
}
