import { Component, Inject, OnInit, AfterViewInit, OnDestroy } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ProductorService } from 'src/app/Services/productor.service';
import { ComunidadesService } from 'src/app/Services/comunidades.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { Subject, ReplaySubject } from 'rxjs';
import { debounceTime, distinctUntilChanged, takeUntil } from 'rxjs/operators';
import * as L from 'leaflet';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-redabi-modulo-dialog',
  templateUrl: './redabi-modulo-dialog.component.html',
  styleUrls: ['./redabi-modulo-dialog.component.css'],
  standalone: false
})
export class RedabiModuloDialogComponent implements OnInit, AfterViewInit, OnDestroy {

  parcela: any;

  listaEntidades: any[] = [];
  private listaEntidadesTodas: any[] = [];
  listaMunicipios: any[] = [];
  listaLocalidades: any[] = [];
  listaPosesion: any[] = [];

  public filterCtrlEntidad: FormControl = new FormControl();
  public filterCtrlMunicipio: FormControl = new FormControl();
  public filterCtrlLocalidad: FormControl = new FormControl();
  public filterCtrlPosesion: FormControl = new FormControl();

  public filteredEntidades: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredMunicipios: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredLocalidades: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredPosesion: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);

  protected _onDestroy = new Subject<void>();
  cargando = false;
  titulo = 'Registrar Parcela de la Comunidad';
  botonAccion = 'Guardar';
  idUsuario = 0;
  esEdicion = false;

  estadoDetectado: string = '';
  buscandoEstado = false;
  private coordSubject = new Subject<{ lat: number, lon: number }>();

  private mapaMiniatura!: L.Map;
  private marcadorMiniatura!: L.Marker;
  private mapaGrandeModal!: L.Map;
  private marcadorGrandeModal!: L.Marker;
  mostrarMapaModal = false;
  textoBusquedaDireccion = '';
  listaResultadosBusqueda: any[] = [];

  constructor(
    private dialogoReferencia: MatDialogRef<RedabiModuloDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private _utilidadService: UtilidadService,
    private _comunidadesService: ComunidadesService,
    private _unidadesService: UnidadesService,
    private _catalogosService: CatalogosService,
    private _productorService: ProductorService
  ) {
    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    this.idUsuario = usuario.iCveUsuario;

    this.esEdicion = this.data && this.data.iCveParcela > 0;
    const esComunidad = this.data && this.data.iCveComunidad > 0;

    if (esComunidad) {
      this.titulo = this.esEdicion
        ? 'Editar Módulo de Aprendizaje e Innovación Comunitario'
        : 'Registrar Módulo de Aprendizaje e Innovación Comunitario';
    } else {
      this.titulo = this.esEdicion
        ? 'Editar Parcela de la Comunidad'
        : 'Registrar Parcela de la Comunidad';
    }

    this.botonAccion = this.esEdicion ? 'Actualizar' : 'Guardar';

    // Issue #135: El diálogo solo pide datos generales; en edición se reenvían intactos los campos agronómicos previos.
    this.parcela = {
      ...(this.esEdicion ? this.data : {}),
      iCveParcela: this.data?.iCveParcela || 0,
      iCveComunidad: this.data?.iCveComunidad || null,
      iCveProductor: null,
      cNombrePredio: this.data?.cNombrePredio || '',
      cClaveMAIC: this.data?.cClaveMAIC || '',
      dSuperficie: this.data?.dSuperficie ?? 1.0,
      iCveEntidadFederativa: this.data?.iCveEntidadFederativa || null,
      iCveMunicipio: this.data?.iCveMunicipio || null,
      cLocalidad: this.data?.cLocalidad || '',
      cClaveGeo: this.data?.cClaveGeo || '',
      dLatitud: this.data?.dLatitud ?? 19.4326077,
      dLongitud: this.data?.dLongitud ?? -99.133208,
      dAltitud: this.data?.dAltitud ?? 0,
      iCvePosesion: this.data?.iCvePosesion || 1,
      cOtroRegimenPosesion: this.data?.cOtroRegimenPosesion || '',
      iCveTopoforma: this.data?.iCveTopoforma ?? null,
      iCveTipoSuelo: this.data?.iCveTipoSuelo ?? null,
      iCveRegimenHidrico: this.data?.iCveRegimenHidrico ?? null,
      iCveCicloAgricola: this.data?.iCveCicloAgricola || 1,
      iCveSistemaCultivo: this.data?.iCveSistemaCultivo ?? null,
      iPorcentajeMaizNativo: this.data?.iPorcentajeMaizNativo ?? null,
      iPorcentajeMaizHibrido: this.data?.iPorcentajeMaizHibrido ?? null,
      bActivo: true,
      listaRazasMaiz: this.data?.listaRazasMaiz || []
    };
  }

  ngOnInit(): void {
    this.cargarEntidades();
    this.cargarPosesiones();
    this.setupFilterListeners();

    if (!this.esEdicion && this.parcela.iCveComunidad) {
      this._productorService.obtenerSiguienteClaveMAIC(
        this.parcela.iCveComunidad,
        this.parcela.iCveEntidadFederativa,
        this.parcela.iCveMunicipio,
        this.parcela.cLocalidad
      ).subscribe(res => {
        if (res.status && res.value) {
          this.parcela.cClaveMAIC = res.value;
        }
      });
    }

    if (this.parcela.iCveEntidadFederativa) {
      this.cargarMunicipios(this.parcela.iCveEntidadFederativa);
    }
    if (this.parcela.iCveMunicipio) {
      this.cargarLocalidades(this.parcela.iCveEntidadFederativa, this.parcela.iCveMunicipio);
    }

    this.coordSubject.pipe(
      debounceTime(500),
      distinctUntilChanged((prev, curr) => prev.lat === curr.lat && prev.lon === curr.lon),
      takeUntil(this._onDestroy)
    ).subscribe(coords => {
      if (!this._utilidadService.coordenadasEnMexico(coords.lat, coords.lon)) {
        this.buscandoEstado = false;
        this.estadoDetectado = 'Coordenadas fuera del territorio mexicano';
        return;
      }
      if (this.mapaMiniatura && this.marcadorMiniatura && coords.lat && coords.lon) {
        const newPos = L.latLng(coords.lat, coords.lon);
        this.marcadorMiniatura.setLatLng(newPos);
        this.mapaMiniatura.setView(newPos, 15);
      }
      this.buscandoEstado = true;
      this.estadoDetectado = 'Buscando...';
      this._comunidadesService.validarCoordenadas(coords.lat, coords.lon).subscribe({
        next: (res: any) => {
          this.buscandoEstado = false;
          const rawVal = res.value ? String(res.value).replace(/['"]/g, '').trim() : '';
          if (res.status && rawVal && rawVal.toLowerCase() !== 'null') {
            const buscar = () => [...(this.listaEntidadesTodas || []), ...(this.listaEntidades || [])]
              .find(e => Number(e.iCveEntidadFederativa) === Number(rawVal) || String(e.iCveEntidadFederativa).padStart(2, '0') === rawVal);
            const ent = buscar();
            if (ent || isNaN(Number(rawVal))) {
              this.estadoDetectado = ent ? ent.cDescEntidadFederativa : rawVal;
            } else {
              this.estadoDetectado = 'Buscando...';
              this._unidadesService.Leer_CatEntidadFederativa_Todas().subscribe({
                next: r => {
                  if (r.status) this.listaEntidadesTodas = r.value;
                  const e2 = buscar();
                  this.estadoDetectado = e2 ? e2.cDescEntidadFederativa : rawVal;
                },
                error: () => { this.estadoDetectado = rawVal; }
              });
            }
          } else {
            this.estadoDetectado = 'No detectado / Fuera de rango';
          }
        },
        error: () => {
          this.buscandoEstado = false;
          this.estadoDetectado = 'Error de conexión';
        }
      });
    });

    if (this.parcela.dLatitud && this.parcela.dLongitud) {
      this.coordSubject.next({ lat: Number(this.parcela.dLatitud), lon: Number(this.parcela.dLongitud) });
    }
  }

  ngAfterViewInit(): void {
    setTimeout(() => {
      this.inicializarMapaMiniatura();
    }, 500);
  }

  ngOnDestroy(): void {
    if (this.mapaMiniatura) this.mapaMiniatura.remove();
    if (this.mapaGrandeModal) this.mapaGrandeModal.remove();
    this._onDestroy.next();
    this._onDestroy.complete();
  }

  cargarEntidades() {
    this._unidadesService.Leer_CatEntidadFederativa_Todas().subscribe(res => {
      if (res.status) this.listaEntidadesTodas = res.value;
    });
    this._unidadesService.Leer_CatEntidadFederativa().subscribe(res => {
      if (res.status) {
        this.listaEntidades = res.value;
        this.filteredEntidades.next(this.listaEntidades.slice());
      }
    });
  }

  cargarMunicipios(estadoId: number) {
    this._unidadesService.Leer_CatMunicipios(estadoId).subscribe(res => {
      if (res.status) {
        this.listaMunicipios = res.value;
        this.filteredMunicipios.next(this.listaMunicipios.slice());
      }
    });
  }

  cargarLocalidades(estadoId: number, municipioId: number) {
    this._catalogosService.GetLocalidades(estadoId, municipioId).subscribe(res => {
      if (res.status) {
        this.listaLocalidades = res.value;
        this.filteredLocalidades.next(this.listaLocalidades.slice());
      }
    });
  }

  cargarPosesiones() {
    this._catalogosService.Leer_Lista_REDABI_CatPosesion().subscribe(res => {
      if (res.status && res.value) {
        this.listaPosesion = res.value;
        this.filteredPosesion.next(this.listaPosesion.slice());
      }
    });
  }

  esOtroRegimenPosesion(): boolean {
    const sel = this.listaPosesion.find(p => p.iCvePosesion === this.parcela.iCvePosesion);
    return !!sel && /otr[oa]/i.test(sel.cDescPosesion || '');
  }

  onPosesionChange(): void {
    if (!this.esOtroRegimenPosesion()) {
      this.parcela.cOtroRegimenPosesion = '';
    }
  }

  onEntidadChange(estadoId: number) {
    this.listaMunicipios = [];
    this.listaLocalidades = [];
    this.parcela.iCveMunicipio = null;
    this.parcela.cLocalidad = '';
    if (estadoId) this.cargarMunicipios(estadoId);
  }

  onMunicipioChange(municipioId: number) {
    this.listaLocalidades = [];
    this.parcela.cLocalidad = '';
    if (this.parcela.iCveEntidadFederativa && municipioId) {
      this.cargarLocalidades(this.parcela.iCveEntidadFederativa, municipioId);
    }
  }

  inicializarMapaMiniatura() {
    const lat = this.parcela.dLatitud || 19.4326077;
    const lon = this.parcela.dLongitud || -99.133208;

    try {
      const mapaNormal = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap'
      });
      const mapaSatelite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Esri'
      });

      this.mapaMiniatura = L.map('mapaMiniaturaModulo', {
        center: [lat, lon],
        zoom: 15,
        zoomControl: true,
        layers: [mapaNormal]
      });

      const baseMaps = { "Normal": mapaNormal, "Satélite": mapaSatelite };
      L.control.layers(baseMaps).addTo(this.mapaMiniatura);

      const customIcon = L.icon({
        iconUrl: 'assets/marker-icon.png',
        shadowUrl: 'assets/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41]
      });

      this.marcadorMiniatura = L.marker([lat, lon], { icon: customIcon, draggable: true }).addTo(this.mapaMiniatura);
      this.marcadorMiniatura.on('dragend', () => {
        const pos = this.marcadorMiniatura.getLatLng();
        this.parcela.dLatitud = Number(pos.lat.toFixed(6));
        this.parcela.dLongitud = Number(pos.lng.toFixed(6));
        this.coordSubject.next({ lat: pos.lat, lon: pos.lng });
      });
    } catch (e) {
      console.error(e);
    }
  }

  actualizarMarcadorMiniatura() {
    const lat = Number(this.parcela.dLatitud);
    const lon = Number(this.parcela.dLongitud);
    if (!isNaN(lat) && !isNaN(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
      this.coordSubject.next({ lat, lon });
    }
  }

  abrirMapaModal() {
    this.mostrarMapaModal = true;
    this.listaResultadosBusqueda = [];
    this.textoBusquedaDireccion = '';
    setTimeout(() => this.inicializarMapaGrandeModal(), 300);
  }

  cerrarMapaModal() {
    this.mostrarMapaModal = false;
    this.actualizarMarcadorMiniatura();
  }

  inicializarMapaGrandeModal() {
    const lat = this.parcela.dLatitud || 19.4326077;
    const lon = this.parcela.dLongitud || -99.133208;

    try {
      if (this.mapaGrandeModal) this.mapaGrandeModal.remove();

      const mapaNormal = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png');
      const mapaSatelite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}');

      this.mapaGrandeModal = L.map('mapaGrandeModuloContainer', {
        center: [lat, lon],
        zoom: 17,
        layers: [mapaSatelite]
      });

      const customIcon = L.icon({
        iconUrl: 'assets/marker-icon.png',
        shadowUrl: 'assets/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41]
      });

      this.marcadorGrandeModal = L.marker([lat, lon], { icon: customIcon, draggable: true }).addTo(this.mapaGrandeModal);
      this.marcadorGrandeModal.on('dragend', () => {
        const pos = this.marcadorGrandeModal.getLatLng();
        this.parcela.dLatitud = Number(pos.lat.toFixed(6));
        this.parcela.dLongitud = Number(pos.lng.toFixed(6));
      });

      this.mapaGrandeModal.on('click', (e: L.LeafletMouseEvent) => {
        this.marcadorGrandeModal.setLatLng(e.latlng);
        this.parcela.dLatitud = Number(e.latlng.lat.toFixed(6));
        this.parcela.dLongitud = Number(e.latlng.lng.toFixed(6));
      });

      setTimeout(() => this.mapaGrandeModal.invalidateSize(), 100);
    } catch (e) {
      console.error(e);
    }
  }

  buscarDireccion() {
    if (!this.textoBusquedaDireccion) return;
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(this.textoBusquedaDireccion.trim() + ', México')}&limit=10`;
    fetch(url)
      .then(res => res.json())
      .then(data => this.listaResultadosBusqueda = data)
      .catch(() => this._utilidadService.mostrarAlerta("Error al realizar la búsqueda", "Error"));
  }

  seleccionarUbicacionBusqueda(res: any) {
    const lat = parseFloat(res.lat);
    const lon = parseFloat(res.lon);
    this.parcela.dLatitud = lat;
    this.parcela.dLongitud = lon;
    if (this.mapaGrandeModal && this.marcadorGrandeModal) {
      const pos = L.latLng(lat, lon);
      this.marcadorGrandeModal.setLatLng(pos);
      this.mapaGrandeModal.setView(pos, 16);
    }
  }

  guardar() {
    if (!this.parcela.cNombrePredio || !this.parcela.iCveEntidadFederativa || !this.parcela.iCveMunicipio || !this.parcela.cLocalidad) {
      this._utilidadService.mostrarAlerta("Favor de capturar todos los datos obligatorios del predio (incluyendo la Entidad Federativa)", "Advertencia");
      return;
    }

    if (!this.parcela.dSuperficie || Number(this.parcela.dSuperficie) <= 0 || Number(this.parcela.dSuperficie) > 5) {
      this._utilidadService.mostrarAlerta("La superficie debe ser mayor a 0 y máximo 5 ha.", "Advertencia");
      return;
    }

    if (this.esOtroRegimenPosesion() && !(this.parcela.cOtroRegimenPosesion || '').trim()) {
      this._utilidadService.mostrarAlerta("Especifique el otro régimen de propiedad.", "Advertencia");
      return;
    }

    if (this.parcela.dLatitud == null || this.parcela.dLongitud == null || isNaN(Number(this.parcela.dLatitud)) || isNaN(Number(this.parcela.dLongitud))) {
      this._utilidadService.mostrarAlerta("Las coordenadas geográficas (Latitud y Longitud) son obligatorias.", "Advertencia");
      return;
    }

    if (!this._utilidadService.coordenadasEnMexico(this.parcela.dLatitud, this.parcela.dLongitud)) {
      Swal.fire({
        title: 'Coordenadas Fuera de México',
        text: 'Las coordenadas ingresadas se encuentran fuera del territorio de la República Mexicana (Latitud permitida: 14.0° a 33.5°, Longitud permitida: -119.0° a -86.0°). Por favor corrija la ubicación.',
        icon: 'error',
        confirmButtonText: 'Corregir'
      });
      return;
    }

    this.cargando = true;
    const descEntidadObj = this.listaEntidades.find(e => e.iCveEntidadFederativa === this.parcela.iCveEntidadFederativa);
    const descEntidad = descEntidadObj ? descEntidadObj.cDescEntidadFederativa : '';

    this._comunidadesService.validarCoordenadas(this.parcela.dLatitud, this.parcela.dLongitud).subscribe(resValid => {
      let estadoResult = resValid.value ? String(resValid.value).replace(/['"]/g, '').trim() : null;
      if (estadoResult) {
        const idDetectado = Number(estadoResult);
        if (!isNaN(idDetectado)) {
          const entDetectada = [...this.listaEntidades, ...this.listaEntidadesTodas].find(e => Number(e.iCveEntidadFederativa) === idDetectado || String(e.iCveEntidadFederativa).padStart(2, '0') === estadoResult);
          if (entDetectada) estadoResult = entDetectada.cDescEntidadFederativa;
        }
      }

      if (!estadoResult || estadoResult.toLowerCase() === 'null') {
        Swal.fire({
          title: 'Ubicación No Identificada',
          text: 'No se logró identificar ninguna entidad federativa en las coordenadas seleccionadas. Por favor seleccione una ubicación válida dentro del rango.',
          icon: 'error',
          confirmButtonText: 'Corregir'
        });
        this.cargando = false;
        return;
      }

      const descEntidadMayus = descEntidad.toUpperCase();
      const estadoResultMayus = estadoResult.toUpperCase();

      if (!descEntidadMayus.includes(estadoResultMayus) && !estadoResultMayus.includes(descEntidadMayus)) {
        Swal.fire({
          title: 'Coordenadas Inválidas',
          text: `Las coordenadas ingresadas corresponden a ${estadoResult}, pero la parcela pertenece a la entidad ${descEntidad}. Por favor corrija la ubicación en el mapa.`,
          icon: 'error',
          confirmButtonText: 'Corregir'
        });
        this.cargando = false;
        return;
      }

      this.ejecutarGuardado();
    }, () => {
      this.cargando = false;
      this._utilidadService.mostrarAlerta("Error al validar coordenadas con el servidor", "Error");
    });
  }

  private ejecutarGuardado() {
    this.parcela.iCveUsuarioRegistro = this.idUsuario;
    this.parcela.cNombrePredio = this.parcela.cNombrePredio.toUpperCase();
    this.parcela.iCveCicloAgricola = this.parcela.iCveCicloAgricola || 1;

    const saveObs = this.parcela.iCveParcela > 0
      ? this._productorService.editarParcela(this.parcela)
      : this._productorService.crearParcela(this.parcela);

    saveObs.subscribe({
      next: (res) => {
        if (res.status) {
          this._utilidadService.mostrarAlerta("Módulo de innovación guardado con éxito", "Éxito");
          this.dialogoReferencia.close("true");
        } else {
          this._utilidadService.mostrarAlerta(res.msg || "Error al procesar el módulo de innovación", "Error");
          this.cargando = false;
        }
      },
      error: (err) => {
        this._utilidadService.mostrarAlerta(err.message || "Error al guardar el módulo de innovación", "Error");
        this.cargando = false;
      }
    });
  }

  private setupFilterListeners(): void {
    this.filterCtrlEntidad.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      this.filterList(this.filterCtrlEntidad, this.listaEntidades, this.filteredEntidades, 'cDescEntidadFederativa');
    });
    this.filterCtrlMunicipio.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      this.filterList(this.filterCtrlMunicipio, this.listaMunicipios, this.filteredMunicipios, 'cDescMunicipio');
    });
    this.filterCtrlLocalidad.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      this.filterList(this.filterCtrlLocalidad, this.listaLocalidades, this.filteredLocalidades, 'NOM_LOC');
    });
    this.filterCtrlPosesion.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      this.filterList(this.filterCtrlPosesion, this.listaPosesion, this.filteredPosesion, 'cDescPosesion');
    });
  }

  private filterList(filterCtrl: FormControl, sourceList: any[], filteredList: ReplaySubject<any[]>, propertyName: string): void {
    if (!sourceList) return;
    let search = filterCtrl.value;
    if (!search) {
      filteredList.next(sourceList.slice());
      return;
    }
    search = search.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    filteredList.next(sourceList.filter(item => {
      const val = item[propertyName];
      return val && val.toString().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").indexOf(search) > -1;
    }));
  }
}
