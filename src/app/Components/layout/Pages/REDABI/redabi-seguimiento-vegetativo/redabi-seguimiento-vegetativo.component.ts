import { Component, OnInit, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormControl } from '@angular/forms';
import { ReplaySubject, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import { TecnicosService } from 'src/app/Services/tecnicos.service';
import { ComunidadesService } from 'src/app/Services/comunidades.service';
import * as L from 'leaflet';

@Component({
  selector: 'app-redabi-seguimiento-vegetativo',
  templateUrl: './redabi-seguimiento-vegetativo.component.html',
  styleUrls: ['./redabi-seguimiento-vegetativo.component.css'],
  standalone: false
})
export class RedabiSeguimientoVegetativoComponent implements OnInit, OnDestroy {

  loading: boolean = false;
  intentandoGuardar: boolean = false;
  etapasFenologicas: any[] = [];
  
  // Catalogs
  listaEntidades: any[] = [];
  listaMunicipios: any[] = [];
  todosLosTecnicos: any[] = [];
  listaTecnicos: any[] = [];
  comunidades: any[] = [];
  productores: any[] = [];

  // ReplaySubjects & FormControls for ngx-mat-select-search
  public filterCtrlEntidad: FormControl = new FormControl('');
  public filterCtrlMunicipio: FormControl = new FormControl('');
  public filterCtrlTecnico: FormControl = new FormControl('');
  public filterCtrlComunidad: FormControl = new FormControl('');
  public filterCtrlProductor: FormControl = new FormControl('');

  public filteredEntidades: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredMunicipios: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredTecnicos: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredComunidades: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredProductores: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);

  protected _onDestroy = new Subject<void>();

  // Session & Roles
  idRol: number = 0;
  iCveUsuario: number = 1;
  iCveTecnico: number = 0;
  idEntidadFederativa: number | null = null;

  bloquearEntidad: boolean = false;
  bloquearTecnico: boolean = false;

  // Cascading Selection Filters
  filtroEntidad: number | null = null;
  filtroMunicipio: number | null = null;
  filtroTecnico: number | null = null;

  modoNivel: 'comunidad' | 'productor' = 'comunidad';

  iCveComunidad: number | null = null;
  iCveProductor: number | null = null;
  iCveEtapaFenologica: number | null = null;
  cObservacionesAgronomicas: string = '';
  cCoordenadasGPS: string = '';
  dFechaVisita: string = new Date().toISOString().substring(0, 10);
  archivoSeleccionado: File | null = null;

  mostrarMapaModal: boolean = false;
  mostrarModalComparador: boolean = false;
  private map: L.Map | null = null;
  private marker: L.Marker | null = null;

  historialSeguimiento: any[] = [];

  constructor(
    private http: HttpClient,
    private utilidadService: UtilidadService,
    private unidadesService: UnidadesService,
    private tecnicosService: TecnicosService,
    private comunidadesService: ComunidadesService
  ) {}

  ngOnInit(): void {
    this.cargarSesion();
    this.cargarEtapas();
    this.setupFiltrosBusqueda();
    this.cargarCatalogos();
    this.obtenerUbicacionGPS();
  }

  ngOnDestroy(): void {
    this._onDestroy.next();
    this._onDestroy.complete();
  }

  setupFiltrosBusqueda(): void {
    this.filterCtrlEntidad.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => this.filterEntidades());

    this.filterCtrlMunicipio.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => this.filterMunicipios());

    this.filterCtrlTecnico.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => this.filterTecnicos());

    this.filterCtrlComunidad.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => this.filterComunidades());

    this.filterCtrlProductor.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => this.filterProductores());
  }

  filterEntidades(): void {
    if (!this.listaEntidades) return;
    let search = this.filterCtrlEntidad.value;
    if (!search) {
      this.filteredEntidades.next(this.listaEntidades.slice());
      return;
    }
    search = search.toLowerCase();
    this.filteredEntidades.next(
      this.listaEntidades.filter(e => e.cDescEntidadFederativa && e.cDescEntidadFederativa.toLowerCase().includes(search))
    );
  }

  filterMunicipios(): void {
    if (!this.listaMunicipios) return;
    let search = this.filterCtrlMunicipio.value;
    if (!search) {
      this.filteredMunicipios.next(this.listaMunicipios.slice());
      return;
    }
    search = search.toLowerCase();
    this.filteredMunicipios.next(
      this.listaMunicipios.filter(m => m.cDescMunicipio && m.cDescMunicipio.toLowerCase().includes(search))
    );
  }

  filterTecnicos(): void {
    if (!this.listaTecnicos) return;
    let search = this.filterCtrlTecnico.value;
    if (!search) {
      this.filteredTecnicos.next(this.listaTecnicos.slice());
      return;
    }
    search = search.toLowerCase();
    this.filteredTecnicos.next(
      this.listaTecnicos.filter(t =>
        (t.cNombre && t.cNombre.toLowerCase().includes(search)) ||
        (t.cPrimerApellido && t.cPrimerApellido.toLowerCase().includes(search)) ||
        (t.cSegundoApellido && t.cSegundoApellido.toLowerCase().includes(search)) ||
        (t.cCURP && t.cCURP.toLowerCase().includes(search))
      )
    );
  }

  filterComunidades(): void {
    if (!this.comunidades) return;
    let search = this.filterCtrlComunidad.value;
    if (!search) {
      this.filteredComunidades.next(this.comunidades.slice());
      return;
    }
    search = search.toLowerCase();
    this.filteredComunidades.next(
      this.comunidades.filter(c => c.cNombreComunidad && c.cNombreComunidad.toLowerCase().includes(search))
    );
  }

  filterProductores(): void {
    if (!this.productores) return;
    let search = this.filterCtrlProductor.value;
    if (!search) {
      this.filteredProductores.next(this.productores.slice());
      return;
    }
    search = search.toLowerCase();
    this.filteredProductores.next(
      this.productores.filter(p =>
        (p.cNombre && p.cNombre.toLowerCase().includes(search)) ||
        (p.cPrimerApellido && p.cPrimerApellido.toLowerCase().includes(search)) ||
        (p.cSegundoApellido && p.cSegundoApellido.toLowerCase().includes(search)) ||
        (p.cCURP && p.cCURP.toLowerCase().includes(search))
      )
    );
  }

  cargarSesion() {
    const sesion = this.utilidadService.obtenerSesionUsuarioStorage();
    this.idRol = sesion.iCveRol || 0;
    this.iCveUsuario = sesion.iCveUsuario || 1;
    this.iCveTecnico = sesion.iCveTecnico || 0;
    this.idEntidadFederativa = sesion.iCveEntidadFederativa || null;

    // 1. Si el usuario es Técnico (iCveTecnico > 0): Filtra y bloquea a su propio perfil de técnico y su entidad
    if (this.iCveTecnico > 0) {
      this.filtroTecnico = this.iCveTecnico;
      this.bloquearTecnico = true;
      if (this.idEntidadFederativa && this.idEntidadFederativa > 0) {
        this.filtroEntidad = this.idEntidadFederativa;
        this.bloquearEntidad = true;
      }
    } 
    // 2. Si NO es técnico pero SI tiene una entidad asignada en su usuario (iCveEntidadFederativa > 0): Selecciona y bloquea su entidad
    else if (this.idEntidadFederativa && this.idEntidadFederativa > 0) {
      this.filtroEntidad = this.idEntidadFederativa;
      this.bloquearEntidad = true;
      this.bloquearTecnico = false;
    } 
    // 3. Si NO tiene técnico NI entidad asignada (permiso nacional/global): Puede seleccionar cualquier entidad libremente
    else {
      this.filtroEntidad = null;
      this.bloquearEntidad = false;
      this.bloquearTecnico = false;
    }
  }

  cargarEtapas() {
    this.http.get<any>(`${environment.endpoint}SeguimientoVegetativo/ListarEtapasFenologicas`).subscribe({
      next: (res) => { if (res.status) this.etapasFenologicas = res.value || []; }
    });
  }

  cargarCatalogos() {
    this.unidadesService.Leer_CatEntidadFederativa().subscribe({
      next: (res) => {
        if (res.status) {
          this.listaEntidades = res.value || [];
          this.filterEntidades();
          if (this.filtroEntidad) {
            this.cargarMunicipios();
          }
        }
      }
    });

    this.tecnicosService.REDABI_Leer_Lista_V_DatosTecnico({}).subscribe({
      next: (res) => {
        if (res.status) {
          this.todosLosTecnicos = res.value || [];
          this.filtrarTecnicos();
        }
      }
    });

    this.cargarComunidades();
  }

  onEntidadChange() {
    this.filtroMunicipio = null;
    this.filtroTecnico = this.bloquearTecnico ? this.iCveTecnico : null;
    this.iCveComunidad = null;
    this.iCveProductor = null;
    this.cargarMunicipios();
    this.filtrarTecnicos();
    this.cargarComunidades();
  }

  cargarMunicipios() {
    if (this.filtroEntidad) {
      this.unidadesService.Leer_CatMunicipios(this.filtroEntidad).subscribe({
        next: (res) => {
          if (res.status) {
            this.listaMunicipios = res.value || [];
            this.filterMunicipios();
          }
        }
      });
    } else {
      this.listaMunicipios = [];
      this.filterMunicipios();
    }
  }

  filtrarTecnicos() {
    if (this.filtroEntidad) {
      this.listaTecnicos = this.todosLosTecnicos.filter(t => Number(t.iCveEntidadFederativa) === Number(this.filtroEntidad));
    } else {
      this.listaTecnicos = this.todosLosTecnicos;
    }
    this.filterTecnicos();
  }

  onTecnicoChange() {
    this.iCveComunidad = null;
    this.iCveProductor = null;
    this.cargarComunidades();
  }

  cargarComunidades() {
    const idTecnicoFiltro = this.filtroTecnico || (this.bloquearTecnico ? this.iCveTecnico : undefined);
    this.comunidadesService.lista(idTecnicoFiltro || undefined).subscribe({
      next: (res) => {
        if (res.status) {
          let list = res.value || [];
          if (this.filtroEntidad) {
            list = list.filter((c: any) => Number(c.iCveEntidadFederativa) === Number(this.filtroEntidad));
          }
          if (this.filtroMunicipio) {
            list = list.filter((c: any) => Number(c.iCveMunicipio) === Number(this.filtroMunicipio));
          }
          this.comunidades = list;
          this.filterComunidades();
        }
      }
    });
  }

  onComunidadChange() {
    this.productores = [];
    this.filterProductores();
    this.iCveProductor = null;
    if (this.iCveComunidad) {
      this.cargarProductoresComunidad();
      this.cargarHistorial();
    }
  }

  cargarProductoresComunidad() {
    if (!this.iCveComunidad) return;
    this.http.get<any>(`${environment.endpoint}Productor/Lista?iCveComunidad=${this.iCveComunidad}`).subscribe({
      next: (res) => {
        if (res.status) {
          const list = res.value || [];
          this.productores = list.filter((p: any) => p.bActivo !== false);
          this.filterProductores();
        }
      }
    });
  }

  onProductorChange() {
    if (this.iCveProductor) {
      this.cargarHistorialProductor();
    } else {
      this.cargarHistorial();
    }
  }

  obtenerUbicacionGPS() {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        this.cCoordenadasGPS = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
      });
    }
  }

  toggleMapaModal() {
    this.mostrarMapaModal = !this.mostrarMapaModal;
    if (this.mostrarMapaModal) {
      setTimeout(() => this.inicializarMapa(), 200);
    }
  }

  inicializarMapa() {
    const mapElement = document.getElementById('mapaSelectorSeguimiento');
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

    this.map = L.map('mapaSelectorSeguimiento').setView([lat, lng], 13);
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
    if (file) this.archivoSeleccionado = file;
  }

  guardarAvance() {
    this.intentandoGuardar = true;

    if (!this.iCveComunidad || !this.iCveEtapaFenologica || !this.cObservacionesAgronomicas) {
      this.utilidadService.mostrarAlerta('Por favor completa los campos obligatorios (*)', 'warning');
      return;
    }

    if (this.modoNivel === 'productor' && !this.iCveProductor) {
      this.utilidadService.mostrarAlerta('Debes seleccionar un Productor en el modo por Productor.', 'warning');
      return;
    }

    this.loading = true;
    const formData = new FormData();
    if (this.archivoSeleccionado) {
      formData.append('foto', this.archivoSeleccionado);
    }
    formData.append('iCveComunidad', this.iCveComunidad.toString());
    if (this.modoNivel === 'productor' && this.iCveProductor) {
      formData.append('iCveProductor', this.iCveProductor.toString());
    }
    formData.append('iCveEtapaFenologica', this.iCveEtapaFenologica.toString());
    formData.append('cObservacionesAgronomicas', this.cObservacionesAgronomicas);
    formData.append('cCoordenadasGPS', this.cCoordenadasGPS || '');
    formData.append('dFechaVisita', this.dFechaVisita);
    formData.append('iCveUsuarioRegistro', this.iCveUsuario.toString());

    this.http.post<any>(`${environment.endpoint}SeguimientoVegetativo/RegistrarAvance`, formData).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.status) {
          this.utilidadService.mostrarAlerta('Avance fenológico registrado con éxito 🌾', 'exito');
          this.cObservacionesAgronomicas = '';
          this.archivoSeleccionado = null;
          this.intentandoGuardar = false;
          if (this.modoNivel === 'productor' && this.iCveProductor) {
            this.cargarHistorialProductor();
          } else {
            this.cargarHistorial();
          }
        } else {
          this.utilidadService.mostrarAlerta(res.msg || 'Error al guardar avance', 'error');
        }
      },
      error: () => {
        this.loading = false;
        this.utilidadService.mostrarAlerta('Error en el servicio de seguimiento vegetativo', 'error');
      }
    });
  }

  cargarHistorial() {
    if (!this.iCveComunidad) return;
    this.http.get<any>(`${environment.endpoint}SeguimientoVegetativo/ListarPorComunidad/${this.iCveComunidad}`).subscribe({
      next: (res) => { if (res.status) this.historialSeguimiento = res.value || []; }
    });
  }

  cargarHistorialProductor() {
    if (!this.iCveProductor) return;
    this.http.get<any>(`${environment.endpoint}SeguimientoVegetativo/ListarPorProductor/${this.iCveProductor}`).subscribe({
      next: (res) => { if (res.status) this.historialSeguimiento = res.value || []; }
    });
  }

  toggleModalComparador() {
    this.mostrarModalComparador = !this.mostrarModalComparador;
  }

  getImagenUrl(fotoPath: string | null): string {
    if (!fotoPath) return '';
    if (fotoPath.startsWith('http')) return fotoPath;
    return `${environment.endpoint}SeguimientoVegetativo/VerFoto/${fotoPath}`;
  }
}
