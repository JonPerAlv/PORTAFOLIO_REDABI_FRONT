import { Component, OnInit, ViewChild, AfterViewInit, OnDestroy, TemplateRef } from '@angular/core';
import { FormBuilder, FormGroup, Validators, FormControl } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { HttpClient } from '@angular/common/http';
import { Subject, ReplaySubject, forkJoin, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, takeUntil } from 'rxjs/operators';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { ComunidadesService } from 'src/app/Services/comunidades.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import { TecnicosService } from 'src/app/Services/tecnicos.service';
import { ProductorService } from 'src/app/Services/productor.service';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { RedabiProductorDialogComponent } from '../redabi-productor-dialog/redabi-productor-dialog.component';
import { RedabiModuloDialogComponent } from '../Modales/redabi-modulo-dialog/redabi-modulo-dialog.component';
import { RedabiComiteTitularDialogComponent } from '../Modales/redabi-comite-titular-dialog/redabi-comite-titular-dialog.component';
import { RedabiElegibilidadTarjetaDialogComponent } from '../Modales/redabi-elegibilidad-tarjeta-dialog/redabi-elegibilidad-tarjeta-dialog.component';
import { ResumenAnalisis } from '../curp-lector/curp-lector.component';
import { IneRepartoComponent } from '../ine-reparto/ine-reparto.component';
import { saveAs } from 'file-saver';
import Swal from 'sweetalert2';
import * as L from 'leaflet';
import 'leaflet.markercluster';
import { environment } from 'src/environments/environment';
import { EdicionRevision, NOMBRE_ETAPA_REVISION, RevisionService } from 'src/app/Services/revision.service';
import { REDABIRevisionAperturasDTO } from 'src/app/Interfaces/REDABI-revision-aperturas-dto';

export function distinctProducersValidator(group: FormGroup): { [key: string]: boolean } | null {
  const fields = [
    'iCveProductor_Presi_T', 'iCveProductor_Presi_S',
    'iCveProductor_Secr_T', 'iCveProductor_Secr_S',
    'iCveProductor_Teso_T', 'iCveProductor_Teso_S',
    'iCveProductor_Voc1_T', 'iCveProductor_Voc1_S',
    'iCveProductor_Voc2_T', 'iCveProductor_Voc2_S'
  ];

  const values = fields.map(f => group.get(f)?.value).filter(val => val != null);
  const counts = new Map<number, number>();
  values.forEach(v => {
    counts.set(v, (counts.get(v) || 0) + 1);
  });

  let hasDuplicates = false;

  fields.forEach(f => {
    const ctrl = group.get(f);
    if (ctrl) {
      if (ctrl.value != null && counts.get(ctrl.value)! > 1) {
        const errs = ctrl.errors || {};
        ctrl.setErrors({ ...errs, duplicate: true }, { emitEvent: false });
        ctrl.markAsTouched({ onlySelf: true });
        hasDuplicates = true;
      } else {
        if (ctrl.hasError('duplicate')) {
          const errs = { ...ctrl.errors };
          delete errs['duplicate'];
          ctrl.setErrors(Object.keys(errs).length ? errs : null, { emitEvent: false });
        }
      }
    }
  });

  if (hasDuplicates) {
    return { duplicateProducers: true };
  }
  return null;
}

@Component({
  selector: 'app-redabi-registro-comunidad',
  templateUrl: './redabi-registro-comunidad.component.html',
  styleUrls: ['./redabi-registro-comunidad.component.css'],
  standalone: false
})
export class RedabiRegistroComunidadComponent implements OnInit, OnDestroy {
  formIdentidad: FormGroup;
  formAcompanamiento: FormGroup;

  listaEntidades: any[] = [];
  listaMunicipios: any[] = [];
  listaLocalidades: any[] = [];
  listaTecnicos: any[] = [];
  listaModulos: any[] = [];
  listaProductores: any[] = [];
  listaTiposSuelo: any[] = [];
  listaSistemasCultivo: any[] = [];
  listaCultivoPredominante: any[] = [];
  listaRegimenes: any[] = [];
  

  // Parcela de la comunidad
  parcelaComunidad: any = null;
  maxProductoresParticipantes: number = 100;

  minDateFechaCreacion: Date = new Date(2026, 0, 1);
  maxDateFechaCreacion: Date = new Date();

  esEdicion = false;
  comunidadId = 0;
  comunidadData: any = null;
  bExpedienteCompletoComunidad: boolean = false;
  cargando = false;
  idUsuario = 0;
  idTecnico = 0;
  bEstecnico: boolean = false;
  idRol = 0;
  esAdmin: boolean = false;
  mensajeError = '';

  // Elegibilidad para Tarjeta Bienestar
  elegibilidadTarjeta: any = null;
  cargandoElegibilidad: boolean = false;
  mostrarDetalleElegibilidad: boolean = true;
  filtroSoloPendientesTarjeta: boolean = false;

  // Filter controls
  public filterCtrlEstatus: FormControl = new FormControl();
  public filterCtrlEntidad: FormControl = new FormControl();
  public filterCtrlMunicipio: FormControl = new FormControl();
  public filterCtrlSistemaCultivo: FormControl = new FormControl();
  public filterCtrlLocalidad: FormControl = new FormControl();
  public filterCtrlTecnico: FormControl = new FormControl();
  public filterCtrlPresiT: FormControl = new FormControl();
  public filterCtrlPresiS: FormControl = new FormControl();
  public filterCtrlSecrT: FormControl = new FormControl();
  public filterCtrlSecrS: FormControl = new FormControl();
  public filterCtrlTesoT: FormControl = new FormControl();
  public filterCtrlTesoS: FormControl = new FormControl();
  public filterCtrlVoc1T: FormControl = new FormControl();
  public filterCtrlVoc1S: FormControl = new FormControl();
  public filterCtrlVoc2T: FormControl = new FormControl();
  public filterCtrlVoc2S: FormControl = new FormControl();
  public filterCtrlGuardian: FormControl = new FormControl();

  // Filtered lists
  public filteredEstatus: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredEntidades: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredMunicipios: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredSistemasCultivo: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredLocalidades: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredTecnicos: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredPresiT: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredPresiS: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredSecrT: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredSecrS: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredTesoT: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredTesoS: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredVoc1T: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredVoc1S: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredVoc2T: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredVoc2S: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredGuardian: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);

  protected _onDestroy = new Subject<void>();

  identificadorComunidad: string = '';
  caracteristicasComunidad: any = null;
  listaEstatusComunidad: any[] = [];
  formAnexo7!: FormGroup;

  // Referencias a los mapas de Leaflet
  private mapaMiniatura!: L.Map;
  private marcadorMiniatura!: L.Marker;
  private mapaGrandeModal!: L.Map;
  private marcadorGrandeModal!: L.Marker;

  // Mapa de Productores y Parcelas abajo de la tabla
  private mapaProductoresParcelas!: L.Map;
  private marcadoresGroupMapaProductores: any = null;
  public totalProductoresMap = 0;
  public totalParcelasMap = 0;
  public superficieTotalMap = 0;
  public filtroMapaProductores: 'todos' | 'productores' | 'parcelas' = 'todos';
  public cargandoMapaProductores = false;
  private listaUbicacionesMap: any[] = [];

  // Paso 2: KPIs y Tabla de Productores
  dataSourceProductores = new MatTableDataSource<any>();
  filtroTarjetaEstado: string | null = null;
  filtroTextoProductores: string = '';
  displayedColumnsProductores: string[] = ['editar', 'cNombreCompleto', 'cCURP', 'genero', 'cMunicipio', 'cLocalidad', 'pendientesTarjeta', 'expediente'];
  totalProductores = 0;
  totalCompletos = 0;
  totalIncompletos = 0;
  totalObservados = 0;
  totalCorregidos = 0;
  totalHombres = 0;
  totalMujeres = 0;

  // Pestaña de Productores: Activos vs Dados de baja
  vistaProductoresTab: 'activos' | 'inactivos' = 'activos';
  dataSourceProductoresBaja = new MatTableDataSource<any>();
  displayedColumnsProductoresBaja: string[] = ['cNombreCompleto', 'cCURP', 'dFechaBaja', 'cMotivoBaja', 'iTotalParcelas', 'reincorporar'];
  totalProductoresBaja = 0;
  cargandoBajas = false;
  filtroTextoProductoresBaja: string = '';
  @ViewChild('paginatorProductoresBaja') paginatorProductoresBaja!: MatPaginator;
  @ViewChild('sortProductoresBaja') sortProductoresBaja!: MatSort;

  // Tabla Módulos
  dataSourceModulos = new MatTableDataSource<any>();
  displayedColumnsModulos: string[] = ['identificadorModulo', 'cNombreModulo', 'cEntidadFederativa', 'cMunicipio', 'cLocalidad', 'acciones'];

  // Mapa Modal Integrado
  mostrarMapaModal = false;
  textoBusquedaDireccion = '';

  estadoDetectado: string = '';
  buscandoEstado = false;
  private coordSubject = new Subject<{ lat: number, lon: number }>();
  listaResultadosBusqueda: any[] = [];

  @ViewChild('paginatorProductores') paginatorProductores!: MatPaginator;
  @ViewChild('sortProductores') sortProductores!: MatSort;

  @ViewChild('paginatorModulos') paginatorModulos!: MatPaginator;
  @ViewChild('sortModulos') sortModulos!: MatSort;
  @ViewChild('ineReparto') ineRepartoComponent?: IneRepartoComponent;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private dialog: MatDialog,
    private http: HttpClient,
    private _utilidadService: UtilidadService,
    private _comunidadesService: ComunidadesService,
    private _unidadesService: UnidadesService,
    private _tecnicosService: TecnicosService,
    private _productorService: ProductorService,
    private _catalogosService: CatalogosService,
    private _revisionService: RevisionService
  ) {
    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    this.idUsuario = Number(usuario?.iCveUsuario ?? 0);
    this.idTecnico = Number(usuario?.iCveTecnico ?? 0);
    this.idRol = Number(usuario?.iCveRol ?? 0);
    this.esAdmin = this.idRol === 0 || this.idRol === 6;
    this.bEstecnico = this.idTecnico > 0;

    this.formIdentidad = this.fb.group({
      cClaveComunidad: [{ value: '', disabled: true }],
      cNombreComunidad: ['', Validators.required],
      dFechaConstitucion: [null, Validators.required],
      iCveEntidadFederativa: [null, Validators.required],
      iCveMunicipio: [null, Validators.required],
      cLocalidad: ['', Validators.required],
      iCveEstatusOperacion: [12, Validators.required],
      dSuperficieAproximada: [0],
      dLatitud: [null, Validators.required],
      dLongitud: [null, Validators.required],
      cNombresLocales: ['', Validators.required],
      iCveCultivoPredominante: [null, Validators.required],
      iNumeroClasesLocales: [null, [Validators.required, Validators.min(1), Validators.max(9)]],
      iTotalProductoresParticipantes: [null, [Validators.required, Validators.min(10), Validators.max(100)]]
    });

    this.formIdentidad.get('cNombresLocales')?.valueChanges.subscribe(val => {
      if (val && typeof val === 'string') {
        const upper = val.toUpperCase();
        if (val !== upper) {
          this.formIdentidad.get('cNombresLocales')?.setValue(upper, { emitEvent: false });
        }
      }
    });

    this.formAcompanamiento = this.fb.group({
      iCveTecnico: [null, Validators.required],
      iCveProductor_Presi_T: [null, Validators.required],
      iCveProductor_Presi_S: [null],
      iCveProductor_Secr_T: [null],
      iCveProductor_Secr_S: [null],
      iCveProductor_Teso_T: [null, Validators.required],
      iCveProductor_Teso_S: [null],
      iCveProductor_Voc1_T: [null],
      iCveProductor_Voc1_S: [null],
      iCveProductor_Voc2_T: [null],
      iCveProductor_Voc2_S: [null],
      iCveProductor_Guardian: [null],
      iEstatusGuardian: [1]
    }, { validators: distinctProducersValidator });

    this.formAnexo7 = this.fb.group({
      cFolioConvenio: [''],
      dFechaConvenio: [new Date()],
      cRepresentanteEstatal: [''],
      cOficioAcreditacion: [''],
      cDomicilioNotificaciones: [''],
      dMontoSubsidio: [150000.00],
      cMontoSubsidioLetra: ['CIENTO CINCUENTA MIL PESOS 00/100 M.N.'],
      cBanco: [''],
      cClabeInterbancaria: ['']
    });

    if (this.esEdicion && this.comunidadId > 0) {
      this.cargarAnexo7();
    }

    // Auto-seleccionar y bloquear Entidad Federativa si viene en la sesión
    if (usuario.iCveEntidadFederativa) {
      this.formIdentidad.patchValue({ iCveEntidadFederativa: usuario.iCveEntidadFederativa });
      this.formIdentidad.get('iCveEntidadFederativa')?.disable();

      if (this.esEdicion) {
        const rawValues = this.formIdentidad.getRawValue();
        this.cargarMunicipios(rawValues.iCveEntidadFederativa);
        this.cargarLocalidades(rawValues.iCveEntidadFederativa, rawValues.iCveMunicipio);
        this.cargarCaracteristicas();
        
      } else {
        const initialEntidad = this.formIdentidad.getRawValue().iCveEntidadFederativa;
        if (initialEntidad) {
          this.cargarMunicipios(initialEntidad);
        }
      }
    }

    

    // Deshabilitar técnico si el rol es 1
    if (this.bEstecnico) {
      this.formAcompanamiento.get('iCveTecnico')?.disable();
    }

    let comData: any = null;
    const navigation = this.router.getCurrentNavigation();
    
    // Obtener la clave de comunidad desde queryParams de la ruta activa
    const urlId = this.route.snapshot.queryParams['id'];

    if (!urlId) {
      // Si no hay ID en la URL, forzar el modo de creación limpiando la cache
      sessionStorage.removeItem('redabi_comunidad_edicion');
      comData = null;
    } else {
      if (navigation?.extras.state && navigation.extras.state['comunidad']) {
        comData = navigation.extras.state['comunidad'];
      } else {
        const stored = sessionStorage.getItem('redabi_comunidad_edicion');
        if (stored) {
          try {
            comData = JSON.parse(stored);
            // Validar que el ID guardado coincida con el ID de la URL
            if (comData && Number(comData.iCveComunidad) !== Number(urlId)) {
              comData = null;
            }
          } catch (e) {
            comData = null;
          }
        }
      }
    }

    if (comData) {
      this.cargarComunidadParaEdicion(comData);
    }
    const tabParam = this.route.snapshot.queryParams['tab'];
    if ((tabParam === 'productores_baja' || (navigation?.extras.state && (navigation.extras.state as any)['abrirPestanaBaja'])) && this.esAdmin) {
      this.vistaProductoresTab = 'inactivos';
    }
  }

  cargarComunidadParaEdicion(com: any) {
    if (!com) return;
    this.esEdicion = true;
    this.comunidadId = Number(com.iCveComunidad);
    this.comunidadData = com;
    sessionStorage.setItem('redabi_comunidad_edicion', JSON.stringify(com));
    this.cargarProductoresAsociados();
    this.cargarEdicionRevision();

    this.bExpedienteCompletoComunidad = !!com.bExpedienteCompletoTecnico;
    this.bComunidadCompleta = !!(com.bComunidadCompleta || com.bComunidadCompleta === 1);
    const totalPart = com.iTotalProductoresParticipantes ?? com.itotalProductoresParticipantes ?? com.ITotalProductoresParticipantes ?? com.iTotalProductores ?? com.iNumeroProductores;
    const numClases = com.iNumeroClasesLocales || com.iNumeroClases || com.iNumeroClasesLocalesComunidad;
    const cultPredom = com.iCveCultivoPredominante || com.iCveSistemaCultivo;

    this.formIdentidad.patchValue({
      ...com,
      iNumeroClasesLocales: numClases || null,
      cNombresLocales: com.cNombresLocales || com.NombresLocales || null,
      iCveCultivoPredominante: cultPredom || null,
      iTotalProductoresParticipantes: totalPart || null
    }, { emitEvent: false });

    if (cultPredom) {
      setTimeout(() => {
        this.formIdentidad.get('iCveCultivoPredominante')?.setValue(Number(cultPredom), { emitEvent: false });
      }, 200);
    }
    this.formAcompanamiento.patchValue({
      iCveTecnico: com.iCveTecnico,
      iCveProductor_Presi_T: com.iCveProductor_Presi_T,
      iCveProductor_Presi_S: com.iCveProductor_Presi_S,
      iCveProductor_Secr_T: com.iCveProductor_Secr_T,
      iCveProductor_Secr_S: com.iCveProductor_Secr_S,
      iCveProductor_Teso_T: com.iCveProductor_Teso_T,
      iCveProductor_Teso_S: com.iCveProductor_Teso_S,
      iCveProductor_Voc1_T: com.iCveProductor_Voc1_T,
      iCveProductor_Voc1_S: com.iCveProductor_Voc1_S,
      iCveProductor_Voc2_T: com.iCveProductor_Voc2_T,
      iCveProductor_Voc2_S: com.iCveProductor_Voc2_S,
      iCveProductor_Guardian: com.iCveProductor_Guardian,
      iEstatusGuardian: com.iEstatusGuardian || 1
    }, { emitEvent: false });

    if (com.cClaveComunidad) {
      this.identificadorComunidad = com.cClaveComunidad;
    } else {
      const year = com.dFechaRegistro ? new Date(com.dFechaRegistro).getFullYear() : new Date().getFullYear();
      const idStr = com.iCveComunidad.toString().padStart(5, '0');
      this.identificadorComunidad = `COM-${year}-${idStr}`;
    }

    const entId = Number(com.iCveEntidadFederativa || 0);
    const munId = Number(com.iCveMunicipio || 0);
    if (entId > 0) {
      this.cargarTecnicos(entId);
      this.cargarMunicipios(entId);
      if (munId > 0) {
        this.cargarLocalidades(entId, munId);
      }
    }

    // Permitir selección y edición de ubicación geográfica
    // this.formIdentidad.get('iCveEntidadFederativa')?.disable();
    // this.formIdentidad.get('iCveMunicipio')?.disable();
    // this.formIdentidad.get('cLocalidad')?.disable();
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      if (params['id']) {
        const idComunidad = Number(params['id']);
        this.comunidadId = idComunidad;
        this.esEdicion = true;
        this._comunidadesService.detalle(idComunidad).subscribe({
          next: (resDet) => {
            if (resDet.status && resDet.value) {
              this.cargarComunidadParaEdicion(resDet.value);
              this.cargarCaracteristicas();
              this.cargarModulos();
              this.cargarParcelaComunidad();
            } else {
              sessionStorage.removeItem('redabi_comunidad_edicion');
              Swal.fire({
                title: 'Acceso Denegado',
                text: resDet.msg || 'No cuenta con autorización para consultar o gestionar esta comunidad.',
                icon: 'warning',
                confirmButtonColor: '#9b2247',
                confirmButtonText: 'Regresar'
              }).then(() => {
                this.router.navigate(['/pages/REDABI_ListaComunidades']);
              });
            }
          },
          error: (err) => {
            sessionStorage.removeItem('redabi_comunidad_edicion');
            Swal.fire({
              title: 'Acceso Restringido',
              text: err.error?.msg || err.message || 'No cuenta con permisos para ver esta comunidad.',
              icon: 'error',
              confirmButtonColor: '#9b2247',
              confirmButtonText: 'Regresar'
            }).then(() => {
              this.router.navigate(['/pages/REDABI_ListaComunidades']);
            });
          }
        });
      }
    });

    this.cargarEntidades();
    this.cargarTecnicos();
    this.cargarEstatus();
    this.cargarTiposSuelo();
    this.cargarRegimenes();
    this.cargarSistemasCultivo();
    this.setupFilterListeners();
    this.cargarCultivoPredominante();
    this.cargarConfiguracionesSistema();

    this.formIdentidad.get('iCveEntidadFederativa')?.valueChanges.subscribe(val => {
      if (this.formIdentidad.get('iCveEntidadFederativa')?.dirty) {
        this.listaMunicipios = [];
        this.filteredMunicipios.next([]);
        this.listaLocalidades = [];
        this.filteredLocalidades.next([]);
        this.formIdentidad.patchValue({ iCveMunicipio: null, cLocalidad: null });
      }
      if (val) this.cargarMunicipios(val);
      this.actualizarVistaPreviaClave();
      if (this.estadoDetectado) {
        this.verificarRestriccionEntidad(this.estadoDetectado);
      }
    });

    this.formIdentidad.get('iCveMunicipio')?.valueChanges.subscribe(val => {
      if (this.formIdentidad.get('iCveMunicipio')?.dirty) {
        this.listaLocalidades = [];
        this.formIdentidad.patchValue({ cLocalidad: null });
      }
      const entidad = this.formIdentidad.get('iCveEntidadFederativa')?.value;
      if (entidad && val) this.cargarLocalidades(entidad, val);
      this.actualizarVistaPreviaClave();
    });

    this.formIdentidad.get('cLocalidad')?.valueChanges.subscribe(val => {
      this.actualizarVistaPreviaClave();
    });

    // Inicializar el mapa miniatura después de que se renderice
    setTimeout(() => {
      this.inicializarMapaMiniatura();
    }, 500);

    // Configurar debounce para validación de coordenadas y actualización de mapa
    this.coordSubject.pipe(
      debounceTime(500),
      distinctUntilChanged((prev, curr) => prev.lat === curr.lat && prev.lon === curr.lon),
      takeUntil(this._onDestroy)
    ).subscribe(coords => {
      // Validar si las coordenadas están dentro del territorio mexicano
      if (!this._utilidadService.coordenadasEnMexico(coords.lat, coords.lon)) {
        this.buscandoEstado = false;
        this.estadoDetectado = 'Coordenadas fuera del territorio mexicano';
        this.verificarRestriccionEntidad(this.estadoDetectado);
        return;
      }

      // Actualizar marcador y centrar mapa miniatura de forma debounced
      if (this.mapaMiniatura && coords.lat >= -90 && coords.lat <= 90 && coords.lon >= -180 && coords.lon <= 180) {
        const nuevaPos = L.latLng(coords.lat, coords.lon);
        if (this.marcadorMiniatura) {
          this.marcadorMiniatura.setLatLng(nuevaPos);
        }
        this.mapaMiniatura.setView(nuevaPos, 17);
      }

      this.buscandoEstado = true;
      this.estadoDetectado = 'Buscando...';
      this._comunidadesService.validarCoordenadas(coords.lat, coords.lon).subscribe({
        next: (res: any) => {
          this.buscandoEstado = false;
          if (res.status && res.value) {
            this.estadoDetectado = this.resolverNombreEstado(res.value);
          } else {
            this.estadoDetectado = 'No detectado / Fuera de rango';
          }
          this.verificarRestriccionEntidad(this.estadoDetectado);
        },
        error: () => {
          this.buscandoEstado = false;
          this.estadoDetectado = 'Error de conexión';
          this.verificarRestriccionEntidad(this.estadoDetectado);
        }
      });
    });

    // Escuchar cambios manuales de coordenadas
    this.formIdentidad.get('dLatitud')?.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => this.actualizarMarcadorMiniatura());
    this.formIdentidad.get('dLongitud')?.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => this.actualizarMarcadorMiniatura());

    // Disparar validación inicial si hay coordenadas
    setTimeout(() => {
      const lat = this.formIdentidad.get('dLatitud')?.value;
      const lon = this.formIdentidad.get('dLongitud')?.value;
      if (lat && lon) {
        this.coordSubject.next({ lat: Number(lat), lon: Number(lon) });
      }
    }, 600);
  }

  private resolverNombreEstado(val: any): string {
    if (!val && val !== 0) return 'No detectado / Fuera de rango';
    const valStr = String(val).replace(/['"]/g, '').trim();
    if (valStr.toLowerCase() === 'null') return 'No detectado / Fuera de rango';
    const numId = Number(valStr);
    if (!isNaN(numId) && this.listaEntidades && this.listaEntidades.length > 0) {
      const ent = this.listaEntidades.find(e => Number(e.iCveEntidadFederativa) === numId);
      if (ent) {
        return ent.cDescEntidadFederativa;
      }
    }
    return valStr;
  }

  verificarRestriccionEntidad(estadoDetectado: string): void {
    const rawForm = this.formIdentidad.getRawValue();
    const idEntidadSeleccionada = Number(rawForm.iCveEntidadFederativa);

    const controlLat = this.formIdentidad.get('dLatitud');
    const controlLon = this.formIdentidad.get('dLongitud');

    if (estadoDetectado === 'Buscando...' || estadoDetectado === 'Esperando coordenadas...') {
      return;
    }

    if (!idEntidadSeleccionada || idEntidadSeleccionada <= 0) {
      if (estadoDetectado && (estadoDetectado.includes('No detectado') || estadoDetectado.includes('Error') || estadoDetectado.includes('fuera del territorio'))) {
        controlLat?.setErrors({ ...controlLat.errors, fueraDeEntidad: true });
        controlLon?.setErrors({ ...controlLon.errors, fueraDeEntidad: true });
        controlLat?.markAsTouched();
        controlLon?.markAsTouched();
      }
      return;
    }

    const entidadObj = this.listaEntidades.find(e => Number(e.iCveEntidadFederativa) === idEntidadSeleccionada);
    const nombreEntidadSeleccionada = entidadObj ? this.normalizeString(entidadObj.cDescEntidadFederativa) : '';
    const estadoDetNorm = this.normalizeString(estadoDetectado);

    let coincide = false;

    if (estadoDetNorm.includes('no detectado') || estadoDetNorm.includes('error') || estadoDetNorm.includes('fuera del territorio')) {
      coincide = false;
    } else {
      const entIdStr = String(idEntidadSeleccionada).padStart(2, '0');
      if (estadoDetNorm.includes(entIdStr) || (nombreEntidadSeleccionada && (estadoDetNorm.includes(nombreEntidadSeleccionada) || nombreEntidadSeleccionada.includes(estadoDetNorm)))) {
        coincide = true;
      }
      if (!coincide && nombreEntidadSeleccionada) {
        if ((nombreEntidadSeleccionada.includes('mexico') || nombreEntidadSeleccionada.includes('estado de mexico')) && 
            (estadoDetNorm.includes('mexico') || estadoDetNorm.includes('estado de mexico') || estadoDetNorm === '15')) {
          coincide = true;
        }
        if ((nombreEntidadSeleccionada.includes('ciudad de mexico') || nombreEntidadSeleccionada.includes('cdmx')) && 
            (estadoDetNorm.includes('ciudad de mexico') || estadoDetNorm.includes('cdmx') || estadoDetNorm === '09' || estadoDetNorm === '9')) {
          coincide = true;
        }
        if (nombreEntidadSeleccionada.includes('veracruz') && estadoDetNorm.includes('veracruz')) {
          coincide = true;
        }
        if (nombreEntidadSeleccionada.includes('coahuila') && estadoDetNorm.includes('coahuila')) {
          coincide = true;
        }
        if (nombreEntidadSeleccionada.includes('michoacan') && estadoDetNorm.includes('michoacan')) {
          coincide = true;
        }
      }
    }

    if (!coincide) {
      controlLat?.setErrors({ ...controlLat.errors, fueraDeEntidad: true });
      controlLon?.setErrors({ ...controlLon.errors, fueraDeEntidad: true });
      controlLat?.markAsTouched();
      controlLon?.markAsTouched();
    } else {
      if (controlLat?.hasError('fueraDeEntidad')) {
        const errsLat = { ...controlLat.errors };
        delete errsLat['fueraDeEntidad'];
        controlLat.setErrors(Object.keys(errsLat).length ? errsLat : null);
      }
      if (controlLon?.hasError('fueraDeEntidad')) {
        const errsLon = { ...controlLon.errors };
        delete errsLon['fueraDeEntidad'];
        controlLon.setErrors(Object.keys(errsLon).length ? errsLon : null);
      }
    }
  }

  ngOnDestroy(): void {
    if (this.mapaMiniatura) this.mapaMiniatura.remove();
    if (this.mapaGrandeModal) this.mapaGrandeModal.remove();
    if (this.mapaProductoresParcelas) this.mapaProductoresParcelas.remove();
    this._onDestroy.next();
    this._onDestroy.complete();
  }

  inicializarMapaMiniatura() {
    const container = document.getElementById('mapaMiniaturaContainer');
    if (!container) return; // Salida temprana si el mapa no está visible

    const lat = this.formIdentidad.get('dLatitud')?.value || 19.4326077;
    const lon = this.formIdentidad.get('dLongitud')?.value || -99.133208;

    try {
      // Definir Capas
      const mapaNormal = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap'
      });
      const mapaSatelite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
      });

      this.mapaMiniatura = L.map('mapaMiniaturaContainer', {
        center: [lat, lon],
        zoom: 17,
        zoomControl: true,
        layers: [mapaNormal]
      });

      const baseMaps = {
        "Mapa Normal": mapaNormal,
        "Satelital": mapaSatelite
      };

      L.control.layers(baseMaps).addTo(this.mapaMiniatura);

      const customIcon = L.icon({
        iconUrl: 'assets/marker-icon.png',
        shadowUrl: 'assets/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41]
      });

      this.marcadorMiniatura = L.marker([lat, lon], { icon: customIcon, draggable: true }).addTo(this.mapaMiniatura);

      this.marcadorMiniatura.on('dragend', () => {
        const position = this.marcadorMiniatura.getLatLng();
        this.formIdentidad.patchValue({
          dLatitud: Number(position.lat.toFixed(6)),
          dLongitud: Number(position.lng.toFixed(6))
        });
      });
    } catch (e) {
      console.error("Error al inicializar mapa miniatura", e);
    }
  }

  actualizarMarcadorMiniatura() {
    const rawLat = this.formIdentidad.get('dLatitud')?.value;
    const rawLon = this.formIdentidad.get('dLongitud')?.value;

    if (rawLat !== null && rawLat !== undefined && rawLat !== '' &&
        rawLon !== null && rawLon !== undefined && rawLon !== '') {
      const lat = Number(rawLat);
      const lon = Number(rawLon);
      if (!isNaN(lat) && !isNaN(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
        this.coordSubject.next({ lat, lon });
      }
    }
  }

  padClave(num: any, size: number): string {
    let s = num + "";
    while (s.length < size) s = "0" + s;
    return s;
  }

  cargarEntidades() {
    this._unidadesService.Leer_CatEntidadFederativa().subscribe(res => {
      if (res.status) { 
        this.listaEntidades = (res.value || []).map((e: any) => ({
          ...e,
          cDescEntidadFederativa: `${this.padClave(e.iCveEntidadFederativa, 2)} - ${e.cDescEntidadFederativa}`
        })); 
        this.filteredEntidades.next(this.listaEntidades.slice());
        if (this.estadoDetectado) {
          this.estadoDetectado = this.resolverNombreEstado(this.estadoDetectado);
        }
        if (this.esEdicion) {
          const control = this.formIdentidad.get('iCveEntidadFederativa');
          if (control?.disabled) {
            control.enable({ emitEvent: false });
            control.setValue(control.value, { emitEvent: false });
            control.disable({ emitEvent: false });
          }
        }
      }
    });
  }

  cargarMunicipios(iCveEntidadFederativa: number) {
    this._unidadesService.Leer_CatMunicipios(iCveEntidadFederativa).subscribe(res => {
      if (res.status) { 
        this.listaMunicipios = (res.value || []).map((m: any) => ({
          ...m,
          iCveMunicipio: Number(m.iCveMunicipio),
          cDescMunicipio: `${this.padClave(m.iCveMunicipio, 3)} - ${m.cDescMunicipio}`
        })); 
        this.filteredMunicipios.next(this.listaMunicipios.slice());
        if (this.esEdicion) {
          const control = this.formIdentidad.get('iCveMunicipio');
          const val = Number(control?.value || this.formIdentidad.getRawValue().iCveMunicipio);
          if (control?.disabled) {
            control.enable({ emitEvent: false });
            control.setValue(val, { emitEvent: false });
            control.disable({ emitEvent: false });
          } else if (val) {
            control?.setValue(val, { emitEvent: false });
          }
        }
      }
    });
  }

  cargarCultivoPredominante() {
    this._unidadesService.Leer_CatCultivoPredominante().subscribe({
      next: (res) => {
        let list = (res.status && res.value && res.value.length > 0) ? res.value.slice() : [
          { iCveCultivoPredominante: 1, cDescCultivoPredominante: 'SISTEMA MILPA' },
          { iCveCultivoPredominante: 2, cDescCultivoPredominante: 'MONOCULTIVO' },
          { iCveCultivoPredominante: 3, cDescCultivoPredominante: 'POLICULTIVO' }
        ];
        this.listaCultivoPredominante = list;
        this.filteredSistemasCultivo.next(this.listaCultivoPredominante.slice());

        const control = this.formIdentidad.get('iCveCultivoPredominante');
        const rawVal = control?.value || this.formIdentidad.getRawValue().iCveCultivoPredominante || (this.comunidadData ? this.comunidadData.iCveCultivoPredominante : null);
        const val = Number(rawVal);
        if (val && val > 0) {
          setTimeout(() => {
            control?.setValue(val, { emitEvent: false });
          }, 100);
        }
      },
      error: () => {
        this.listaCultivoPredominante = [
          { iCveCultivoPredominante: 1, cDescCultivoPredominante: 'SISTEMA MILPA' },
          { iCveCultivoPredominante: 2, cDescCultivoPredominante: 'MONOCULTIVO' },
          { iCveCultivoPredominante: 3, cDescCultivoPredominante: 'POLICULTIVO' }
        ];
        this.filteredSistemasCultivo.next(this.listaCultivoPredominante.slice());
      }
    });
  }

  cargarConfiguracionesSistema() {
    this._catalogosService.Leer_ConfiguracionSistema_PorClave('MAX_PRODUCTORES_COMUNIDAD').subscribe({
      next: (res) => {
        if (res && res.status && res.value && res.value.cValor) {
          const valorNumerico = parseInt(res.value.cValor, 10);
          if (!isNaN(valorNumerico) && valorNumerico > 0) {
            this.maxProductoresParticipantes = valorNumerico;
            const ctrl = this.formIdentidad.get('iTotalProductoresParticipantes');
            ctrl?.setValidators([Validators.required, Validators.min(10), Validators.max(this.maxProductoresParticipantes)]);
            ctrl?.updateValueAndValidity({ emitEvent: false });
          }
        }
      },
      error: (e) => {
        console.warn('No se pudo cargar MAX_PRODUCTORES_COMUNIDAD dinámicamente, se utiliza valor fallback:', this.maxProductoresParticipantes, e);
      }
    });
  }

  cargarLocalidades(iCveEntidadFederativa: number, iCveMunicipio: number) {
    this._catalogosService.GetLocalidades(iCveEntidadFederativa, iCveMunicipio).subscribe(res => {
      if (res.status) { 
        this.listaLocalidades = (res.value || []).map((l: any) => ({
          ...l,
          NOM_LOC: `${this.padClave(l.CVE_LOC, 4)} - ${l.NOM_LOC}`
        })); 
        this.filteredLocalidades.next(this.listaLocalidades.slice());
        if (this.esEdicion) {
          const control = this.formIdentidad.get('cLocalidad');
          const val = control?.value || this.formIdentidad.getRawValue().cLocalidad;
          if (control?.disabled) {
            control.enable({ emitEvent: false });
            control.setValue(val, { emitEvent: false });
            control.disable({ emitEvent: false });
          } else if (val) {
            control?.setValue(val, { emitEvent: false });
          }
        }
      }
    });
  }

  cargarTecnicos(iCveEntidadFederativa?: number) {
    if (this.bEstecnico) return; // Si el usuario actual es técnico, no requiere seleccionar técnico acompañante
    const filtro: any = {};
    const entId = iCveEntidadFederativa || this.formIdentidad?.getRawValue()?.iCveEntidadFederativa;
    if (entId && Number(entId) > 0) {
      filtro.iCveEntidadFederativa = Number(entId);
    }
    this._tecnicosService.REDABI_Leer_Lista_V_DatosTecnico(filtro).subscribe(res => {
      if (res.status) { 
        this.listaTecnicos = res.value || []; 
        this.filteredTecnicos.next(this.listaTecnicos.slice()); 
      }
    });
  }

  cargarEstatus() {
    this._catalogosService.Leer_Lista_REDABI_CatEstatusOperacionCompleto().subscribe(res => {
      if (res.status) {


        this.listaEstatusComunidad = res.value.filter((e: any) => e.cTipoEstatusOperacion?.trim().toUpperCase() === 'COMUNIDAD');
        this.filteredEstatus.next(this.listaEstatusComunidad.slice());
      }
    });
  }

  cargarProductoresAsociados() {
    if (!this.comunidadId || Number(this.comunidadId) <= 0) return;
    this._productorService.lista(undefined, this.comunidadId).subscribe(res => {
      if (res.status && Array.isArray(res.value)) {
        const vinculados = res.value;

        let comp = 0;
        let incomp = 0;
        let obs = 0;
        let corr = 0;

        vinculados.forEach((p: any) => {
          const year = p.dFechaRegistro ? new Date(p.dFechaRegistro).getFullYear() : (p.dFechaIngreso ? new Date(p.dFechaIngreso).getFullYear() : new Date().getFullYear());
          const idStr = p.iCveProductor.toString().padStart(7, '0');
          p.identificadorProductor = `PROD-${year}-${idStr}`;

          const cargados = (p.iTotalCargados !== undefined && p.iTotalCargados !== null) ? Number(p.iTotalCargados) : ((p.totalDocumentos !== undefined && p.totalDocumentos !== null) ? Number(p.totalDocumentos) : 0);
          p.iTotalCargados = cargados;
          p.totalDocumentos = cargados;
          p.iTotalRequeridos = (p.iTotalRequeridos !== undefined && p.iTotalRequeridos !== null) ? Number(p.iTotalRequeridos) : 9;
          p.iTotalParcelas = (p.iTotalParcelas !== undefined && p.iTotalParcelas !== null) ? Number(p.iTotalParcelas) : (p.totalParcelas ? Number(p.totalParcelas) : 0);

          // Evaluar Estado según regla de 4 colores
          const evalEstado = this.evaluarEstadoProductor(p);
          p.estadoTarjeta = evalEstado.estado;
          p.estadoTarjetaColor = evalEstado.color;
          p.estadoTarjetaFondo = evalEstado.bg;
          p.estadoTarjetaClase = evalEstado.clase;
          p.pendientesTarjeta = evalEstado.pendientes;

          if (evalEstado.estado === 'Completo') comp++;
          else if (evalEstado.estado === 'Con observación') obs++;
          else if (evalEstado.estado === 'Corregido') corr++;
          else incomp++;
        });

        // Asignar de inmediato los productores a la tabla y contadores para respuesta instantánea
        this.listaProductores = vinculados;
        this.dataSourceProductores.data = vinculados;
        this.dataSourceProductores.paginator = this.paginatorProductores;
        this.dataSourceProductores.sort = this.sortProductores;
        this.configurarFilterPredicateProductores();

        this.totalProductores = vinculados.length;
        this.totalCompletos = comp;
        this.totalIncompletos = incomp;
        this.totalObservados = obs;
        this.totalCorregidos = corr;

        this.totalHombres = vinculados.filter((p: any) => {
          if (p.iCveSexo === 1) return true;
          if (!p.iCveSexo && p.cCURP && p.cCURP.length >= 11 && p.cCURP.substring(10, 11).toUpperCase() === 'H') return true;
          return false;
        }).length;

        this.totalMujeres = vinculados.filter((p: any) => {
          if (p.iCveSexo === 2) return true;
          if (!p.iCveSexo && p.cCURP && p.cCURP.length >= 11 && p.cCURP.substring(10, 11).toUpperCase() === 'M') return true;
          return false;
        }).length;
        this.actualizarListasProductores();
        this.cargarMapaProductoresYParcelas();
        this.aplicarEvaluacionTarjetaAProductores();
        this.consultarElegibilidadTarjeta();
        this.cargarProductoresInactivos();
      }
    });
  }

  aplicarEvaluacionTarjetaAProductores() {
    if (!this.listaProductores || this.listaProductores.length === 0) return;

    let comp = 0;
    let incomp = 0;
    let obs = 0;
    let corr = 0;

    this.listaProductores.forEach((p: any) => {
      const evalEstado = this.evaluarEstadoProductor(p);
      p.estadoTarjeta = evalEstado.estado;
      p.estadoTarjetaColor = evalEstado.color;
      p.estadoTarjetaFondo = evalEstado.bg;
      p.estadoTarjetaClase = evalEstado.clase;
      p.pendientesTarjeta = evalEstado.pendientes;

      if (evalEstado.estado === 'Completo') comp++;
      else if (evalEstado.estado === 'Con observación') obs++;
      else if (evalEstado.estado === 'Corregido') corr++;
      else incomp++;
    });

    this.totalCompletos = comp;
    this.totalIncompletos = incomp;
    this.totalObservados = obs;
    this.totalCorregidos = corr;

    this.dataSourceProductores.data = [...this.listaProductores];
  }

  evaluarEstadoProductor(p: any): { estado: string, color: string, bg: string, clase: string, pendientes: string[] } {
    const pendientes: string[] = [];

    // 1. Homologación directa con la auditoría oficial de elegibilidad de tarjeta (Stored Procedure)
    const auditProd = this.elegibilidadTarjeta?.productores?.find(
      (ep: any) => Number(ep.iCveProductor) === Number(p.iCveProductor)
    );

    if (auditProd) {
      if (!auditProd.bCumpleSader) {
        const fts = auditProd.faltantes || auditProd.Faltantes || [];
        fts.forEach((f: string) => {
          if (!pendientes.includes(f)) pendientes.push(f);
        });
      }
    } else {
      // Validación preliminar si aún no se recibe la respuesta de la auditoría:
      const tieneNombre = !!(p.cNombre && p.cNombre.trim() && p.cPrimerApellido && p.cPrimerApellido.trim());
      if (!tieneNombre) pendientes.push('Nombre y primer apellido');

      const tieneCurp = !!(p.cCURP && p.cCURP.trim().length === 18);
      if (!tieneCurp) pendientes.push('CURP inválida (18 caracteres oficiales)');

      const tieneTelefono = !!(p.cTelefonoMovil && p.cTelefonoMovil.trim().length === 10);
      if (!tieneTelefono) pendientes.push('Teléfono (10 dígitos)');

      const totalParcelas = p.iTotalParcelas !== undefined ? Number(p.iTotalParcelas) : (p.totalParcelas ? Number(p.totalParcelas) : 0);
      if (totalParcelas <= 0) pendientes.push('Sin parcela activa con sup > 0');
    }

    // 2. Validación para Presidente y Tesorero Titulares
    const cargo = this.obtenerCargoComite(p.iCveProductor);
    if (cargo && (cargo.includes('Presidente Propietario') || cargo.includes('Tesorero Propietario'))) {
      const esPresi = cargo.includes('Presidente');
      const titularAudit = esPresi ? this.elegibilidadTarjeta?.presidente : this.elegibilidadTarjeta?.tesorero;

      if (titularAudit) {
        if (!titularAudit.bCumple) {
          const titularFts = titularAudit.faltantes || titularAudit.Faltantes || [];
          titularFts.forEach((f: string) => {
            if (!pendientes.includes(f)) pendientes.push(f);
          });
        }
      } else {
        const email = p.cEmail || p.cCorreoElectronico || p.correoElectronico || p.email;
        if (!email || !email.trim()) {
          pendientes.push('Correo electrónico');
        }
        if (!p.cDomicilio && !p.cDireccion && !p.cMunicipio) {
          pendientes.push('Comprobante / Domicilio');
        }
      }
    }

    // 3. Regla de 4 estados visuales
    if (p.bTieneObservacion || p.bObservado || p.iTotalRechazados > 0) {
      return {
        estado: 'Con observación',
        color: '#dc2626',
        bg: '#fef2f2',
        clase: 'fila-productor-observado',
        pendientes: pendientes.length > 0 ? pendientes : ['Documentos o datos observados por revisor']
      };
    }

    if (p.bCorregido) {
      return {
        estado: 'Corregido',
        color: '#ea8a2e',
        bg: '#fffbeb',
        clase: 'fila-productor-corregido',
        pendientes: ['En espera de nueva revisión']
      };
    }

    if (pendientes.length > 0) {
      return {
        estado: 'Incompleto',
        color: '#94a3b8',
        bg: '#f8fafc',
        clase: 'fila-productor-incompleto',
        pendientes
      };
    }

    return {
      estado: 'Completo',
      color: '#1e7a46',
      bg: '#f8fdf9',
      clase: 'fila-productor-completo',
      pendientes: []
    };
  }

    obtenerCargoComite(idProductor: number): string | null {
    if (!this.formAcompanamiento) return null;
    const acomp = this.formAcompanamiento.getRawValue();
    const id = Number(idProductor);
    if (!id) return null;
    if (Number(acomp.iCveProductor_Presi_T) === id) return 'Presidente Propietario';
    if (Number(acomp.iCveProductor_Presi_S) === id) return 'Presidente Suplente';
    if (Number(acomp.iCveProductor_Secr_T) === id) return 'Secretario Propietario';
    if (Number(acomp.iCveProductor_Secr_S) === id) return 'Secretario Suplente';
    if (Number(acomp.iCveProductor_Teso_T) === id) return 'Tesorero Propietario';
    if (Number(acomp.iCveProductor_Teso_S) === id) return 'Tesorero Suplente';
    if (Number(acomp.iCveProductor_Voc1_T) === id) return 'Vocal 1 Propietario';
    if (Number(acomp.iCveProductor_Voc1_S) === id) return 'Vocal 1 Suplente';
    if (Number(acomp.iCveProductor_Voc2_T) === id) return 'Vocal 2 Propietario';
    if (Number(acomp.iCveProductor_Voc2_S) === id) return 'Vocal 2 Suplente';
    if (Number(acomp.iCveProductor_Guardian) === id) return 'Guardián del Maíz';
    return null;
  }

  borrarComunidadZonaPeligro() {
    const raw = this.formIdentidad.getRawValue();
    const nombre = raw.cNombreComunidad || this.identificadorComunidad || 'esta comunidad milpera';

    Swal.fire({
      title: '¿Eliminar Comunidad Milpera?',
      html: `
        <div style="text-align: left; font-size: 14px; line-height: 1.6; color: #1e293b;">
          <p style="margin-bottom: 4px;"><strong>Comunidad:</strong> ${nombre}</p>
          <p style="margin-bottom: 8px;"><strong>Productores registrados:</strong> ${this.totalProductores}</p>
          <p style="margin-bottom: 6px;">Para confirmar la eliminación, escriba:</p>
          <p style="background: #fee2e2; color: #991b1b; padding: 6px 10px; border-radius: 6px; font-weight: 700; font-family: monospace; font-size: 14px; margin-bottom: 0;">
            Borrar comunidad milpera
          </p>
        </div>
      `,
      input: 'text',
      inputPlaceholder: 'Escriba: Borrar comunidad milpera',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Borrar definitivamente',
      cancelButtonText: 'Cancelar',
      inputValidator: (value) => {
        if (!value || value.trim() !== 'Borrar comunidad milpera') {
          return 'Debe escribir exactamente: Borrar comunidad milpera';
        }
        return null;
      }
    }).then((res) => {
      if (res.isConfirmed) {
        this.cargando = true;
        this._comunidadesService.eliminar(this.comunidadId, this.idUsuario).subscribe({
          next: (resp) => {
            this.cargando = false;
            if (resp.status) {
              Swal.fire('Comunidad eliminada', 'La comunidad milpera ha sido eliminada con éxito.', 'success');
              this.router.navigate(['/pages/REDABI_ListaComunidades']);
            } else {
              this._utilidadService.mostrarAlerta(resp.msg || 'No se pudo eliminar la comunidad', 'error');
            }
          },
          error: () => {
            this.cargando = false;
            this._utilidadService.mostrarAlerta('Error al intentar eliminar la comunidad en el servidor', 'error');
          }
        });
      }
    });
  }

  cargarMapaProductoresYParcelas() {
    if (!this.comunidadId || Number(this.comunidadId) <= 0) return;
    this.cargandoMapaProductores = true;

    const coloresPalette = [
      '#2e5a44', '#d97706', '#0284c7', '#7c3aed', '#db2777', 
      '#059669', '#ca8a04', '#2563eb', '#9333ea', '#e11d48',
      '#0d9488', '#b45309', '#1d4ed8', '#6b21a8', '#9f1239'
    ];

    this._comunidadesService.obtenerParcelasProductoresComunidad(this.comunidadId).subscribe({
      next: (res: any) => {
        this.listaUbicacionesMap = [];
        this.totalProductoresMap = this.listaProductores ? this.listaProductores.length : 0;
        this.totalParcelasMap = 0;
        this.superficieTotalMap = 0;

        if (res && res.status && Array.isArray(res.value)) {
          const mapColores = new Map<number, string>();

          res.value.forEach((par: any, index: number) => {
            if (par.dLatitud && par.dLongitud && Number(par.dLatitud) !== 0 && Number(par.dLongitud) !== 0) {
              if (!mapColores.has(par.iCveProductor)) {
                mapColores.set(par.iCveProductor, coloresPalette[mapColores.size % coloresPalette.length]);
              }
              const colorProd = mapColores.get(par.iCveProductor) || '#2e5a44';

              this.totalParcelasMap++;
              this.superficieTotalMap += Number(par.dSuperficie || 0);
              this.listaUbicacionesMap.push({
                lat: Number(par.dLatitud),
                lng: Number(par.dLongitud),
                nombrePredio: par.cNombrePredio || 'Predio sin nombre',
                superficie: par.dSuperficie || 0,
                productor: par.cNombreProductor || 'Productor sin nombre',
                curp: par.cCURP || '-',
                localidad: par.cLocalidad || '-',
                maic: par.cClaveMAIC || '-',
                colorPin: colorProd
              });
            }
          });
        }

        this.cargandoMapaProductores = false;
        setTimeout(() => this.renderizarMapaProductoresYParcelas(), 150);
      },
      error: () => {
        this.cargandoMapaProductores = false;
      }
    });
  }

  renderizarMapaProductoresYParcelas() {
    const container = document.getElementById('mapaProductoresParcelasContainer');
    if (!container) return;

    if (!this.mapaProductoresParcelas) {
      this.mapaProductoresParcelas = L.map('mapaProductoresParcelasContainer', {
        scrollWheelZoom: false,
        attributionControl: false
      }).setView([19.4326, -99.1332], 12);

      container.addEventListener('wheel', (e: WheelEvent) => {
        if (e.ctrlKey) {
          this.mapaProductoresParcelas.scrollWheelZoom.enable();
        } else {
          this.mapaProductoresParcelas.scrollWheelZoom.disable();
        }
      });

      const tileOsm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 });
      const tileSat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 });

      tileOsm.addTo(this.mapaProductoresParcelas);
      L.control.layers({ "Mapa Normal": tileOsm, "Vista Satelital": tileSat }).addTo(this.mapaProductoresParcelas);
      
      if ((L as any).markerClusterGroup) {
        this.marcadoresGroupMapaProductores = (L as any).markerClusterGroup({
          chunkedLoading: true,
          spiderfyOnMaxZoom: true,
          showCoverageOnHover: false,
          zoomToBoundsOnClick: true,
          maxClusterRadius: 40
        }).addTo(this.mapaProductoresParcelas);
      } else {
        this.marcadoresGroupMapaProductores = L.featureGroup().addTo(this.mapaProductoresParcelas);
      }
    }

    if (this.marcadoresGroupMapaProductores) {
      this.marcadoresGroupMapaProductores.clearLayers();
    }

    let itemsAFiltrar = this.listaUbicacionesMap;
    if (this.filtroMapaProductores === 'productores') {
      const vistos = new Set<string>();
      itemsAFiltrar = this.listaUbicacionesMap.filter(item => {
        const key = item.curp || item.productor || '';
        if (!vistos.has(key)) {
          vistos.add(key);
          return true;
        }
        return false;
      });
    }

    itemsAFiltrar.forEach(item => {
      const lineaMaic = (item.maic && item.maic !== '-' && item.maic !== 'N/A')
        ? `<div><strong>Clave MAIC:</strong> ${item.maic}</div>`
        : '';

      const popupHtml = `
        <div style="min-width: 240px; font-family: 'Noto Sans', sans-serif; padding: 2px;">
          <div style="background: ${item.colorPin}; color: white; padding: 8px 12px; border-radius: 6px 6px 0 0; margin: -10px -10px 8px -10px;">
            <strong style="font-size: 13px;">Predio: ${item.nombrePredio}</strong><br/>
            <small style="opacity: 0.95; font-size: 11px;">Productor: ${item.productor}</small>
          </div>
          <div style="font-size: 11px; color: #334155; line-height: 1.6;">
            <div><strong>CURP:</strong> <code>${item.curp}</code></div>
            <div><strong>Superficie:</strong> ${item.superficie} ha</div>
            <div><strong>Localidad:</strong> ${item.localidad}</div>
            ${lineaMaic}
            <div><strong>Coordenadas:</strong> ${item.lat.toFixed(5)}, ${item.lng.toFixed(5)}</div>
          </div>
        </div>
      `;

      const marker = L.circleMarker([item.lat, item.lng], {
        radius: 8,
        color: '#ffffff',
        weight: 2,
        fillColor: item.colorPin,
        fillOpacity: 0.9
      }).bindPopup(popupHtml);
      this.marcadoresGroupMapaProductores.addLayer(marker);
    });

    if (this.marcadoresGroupMapaProductores && this.marcadoresGroupMapaProductores.getLayers().length > 0) {
      if (this.marcadoresGroupMapaProductores.getBounds && this.marcadoresGroupMapaProductores.getBounds().isValid()) {
        this.mapaProductoresParcelas.fitBounds(this.marcadoresGroupMapaProductores.getBounds().pad(0.1));
      }
    }
  }

  filtrarMapaProductores(tipo: 'todos' | 'productores' | 'parcelas') {
    this.filtroMapaProductores = tipo;
    this.renderizarMapaProductoresYParcelas();
  }

  cargarCaracteristicas() {
    if (this.comunidadId > 0) {
      this._comunidadesService.caracteristicas(this.comunidadId).subscribe(res => {
        if (res.status && res.value) {
          this.caracteristicasComunidad = res.value;
          const formValues = this.formIdentidad.getRawValue();
          if (!formValues.iNumeroClasesLocales && res.value.iNumeroClasesLocales) {
            this.formIdentidad.patchValue({ iNumeroClasesLocales: res.value.iNumeroClasesLocales });
          }
          if (!formValues.cNombresLocales && res.value.NombresLocales) {
            const razasStr = Array.isArray(res.value.NombresLocales) ? res.value.NombresLocales.join(', ') : res.value.NombresLocales;
            this.formIdentidad.patchValue({ cNombresLocales: razasStr });
          }
        }
      });
    }
  }


  actualizarListasProductores() {
    const list = this.listaProductores.slice();
    this.filteredPresiT.next(list);
    this.filteredPresiS.next(list);
    this.filteredSecrT.next(list);
    this.filteredSecrS.next(list);
    this.filteredTesoT.next(list);
    this.filteredTesoS.next(list);
    this.filteredVoc1T.next(list);
    this.filteredVoc1S.next(list);
    this.filteredVoc2T.next(list);
    this.filteredVoc2S.next(list);
    this.filteredGuardian.next(list);
  }

  private setupFilterListeners(): void {
    this.filterCtrlEstatus.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlEstatus, this.listaEstatusComunidad, this.filteredEstatus, 'cDescEstatusOperacion'); });
    this.filterCtrlEntidad.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlEntidad, this.listaEntidades, this.filteredEntidades, 'cDescEntidadFederativa'); });
    this.filterCtrlMunicipio.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlMunicipio, this.listaMunicipios, this.filteredMunicipios, 'cDescMunicipio'); });
    this.filterCtrlSistemaCultivo.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlSistemaCultivo, this.listaCultivoPredominante, this.filteredSistemasCultivo, 'cDescCultivoPredominante'); });
    this.filterCtrlLocalidad.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlLocalidad, this.listaLocalidades, this.filteredLocalidades, 'NOM_LOC'); });
    this.filterCtrlTecnico.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      const search = this.normalizeString(this.filterCtrlTecnico.value || '');
      this.filteredTecnicos.next(this.listaTecnicos.filter(t => {
        const val = `${t.cNombre || ''} ${t.cPrimerApellido || ''} ${t.cSegundoApellido || ''}`;
        return this.normalizeString(val).indexOf(search) > -1;
      }));
    });

    const bindProductorFilter = (control: FormControl, targetSubject: ReplaySubject<any[]>) => {
      control.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
        const search = this.normalizeString(control.value || '');
        targetSubject.next(this.listaProductores.filter(p => {
          const val = `${p.cNombre || ''} ${p.cPrimerApellido || ''} ${p.cCURP || ''}`;
          return this.normalizeString(val).indexOf(search) > -1;
        }));
      });
    };

    bindProductorFilter(this.filterCtrlPresiT, this.filteredPresiT);
    bindProductorFilter(this.filterCtrlPresiS, this.filteredPresiS);
    bindProductorFilter(this.filterCtrlSecrT, this.filteredSecrT);
    bindProductorFilter(this.filterCtrlSecrS, this.filteredSecrS);
    bindProductorFilter(this.filterCtrlTesoT, this.filteredTesoT);
    bindProductorFilter(this.filterCtrlTesoS, this.filteredTesoS);
    bindProductorFilter(this.filterCtrlVoc1T, this.filteredVoc1T);
    bindProductorFilter(this.filterCtrlVoc1S, this.filteredVoc1S);
    bindProductorFilter(this.filterCtrlVoc2T, this.filteredVoc2T);
    bindProductorFilter(this.filterCtrlVoc2S, this.filteredVoc2S);
    bindProductorFilter(this.filterCtrlGuardian, this.filteredGuardian);
  }

  private filterList(filterCtrl: FormControl, sourceList: any[], filteredList: ReplaySubject<any[]>, propertyName: string): void {
    if (!sourceList) return;
    let search = filterCtrl.value;
    if (!search) {
      filteredList.next(sourceList.slice());
      return;
    }
    search = this.normalizeString(search);
    filteredList.next(sourceList.filter(item => {
      const val = item[propertyName];
      return val && this.normalizeString(val.toString()).indexOf(search) > -1;
    }));
  }

  private normalizeString(str: string): string {
    return str.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  }

  // Mapa Modal Métodos
  abrirMapaModal() {
    this.mostrarMapaModal = true;
    this.listaResultadosBusqueda = [];
    this.textoBusquedaDireccion = '';

    setTimeout(() => {
      this.inicializarMapaGrandeModal();
    }, 300);
  }

  cerrarMapaModal() {
    this.mostrarMapaModal = false;
    this.actualizarMarcadorMiniatura();
  }

  inicializarMapaGrandeModal() {
    const lat = this.formIdentidad.get('dLatitud')?.value || 19.4326077;
    const lon = this.formIdentidad.get('dLongitud')?.value || -99.133208;

    try {
      if (this.mapaGrandeModal) {
        this.mapaGrandeModal.remove();
      }

      const mapaNormal = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap'
      });
      const mapaSatelite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
      });

      this.mapaGrandeModal = L.map('mapaGrandeModalContainer', {
        center: [lat, lon],
        zoom: 17,
        layers: [mapaNormal]
      });

      const baseMaps = {
        "Mapa Normal": mapaNormal,
        "Satelital": mapaSatelite
      };

      L.control.layers(baseMaps).addTo(this.mapaGrandeModal);


      const customIcon = L.icon({
        iconUrl: 'assets/marker-icon.png',
        shadowUrl: 'assets/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41]
      });

      this.marcadorGrandeModal = L.marker([lat, lon], { icon: customIcon, draggable: true }).addTo(this.mapaGrandeModal);

      this.marcadorGrandeModal.on('dragend', () => {
        const position = this.marcadorGrandeModal.getLatLng();
        this.formIdentidad.patchValue({
          dLatitud: Number(position.lat.toFixed(6)),
          dLongitud: Number(position.lng.toFixed(6))
        });
        this.actualizarMarcadorMiniatura();
      });

      this.mapaGrandeModal.on('click', (e: L.LeafletMouseEvent) => {
        const position = e.latlng;
        this.marcadorGrandeModal.setLatLng(position);
        this.formIdentidad.patchValue({
          dLatitud: Number(position.lat.toFixed(6)),
          dLongitud: Number(position.lng.toFixed(6))
        });
        this.actualizarMarcadorMiniatura();
      });

      // Forzar redraw de Leaflet al inicializarse en un modal oculto
      setTimeout(() => {
        this.mapaGrandeModal.invalidateSize();
      }, 100);

    } catch (e) {
      console.error("Error al inicializar mapa modal grande", e);
    }
  }

  buscarDireccion() {
    if (!this.textoBusquedaDireccion) return;

    const originalQuery = this.textoBusquedaDireccion.trim();

    // Lista para acumular resultados sin duplicados (basado en lat/lon aproximados)
    this.listaResultadosBusqueda = [];
    const idsAgregados = new Set<string>();

    const agregarResultados = (items: any[]) => {
      items.forEach(item => {
        const key = `${parseFloat(item.lat).toFixed(4)}_${parseFloat(item.lon).toFixed(4)}`;
        if (!idsAgregados.has(key)) {
          idsAgregados.add(key);
          this.listaResultadosBusqueda.push(item);
        }
      });
    };

    // 1. Primer intento: Búsqueda exacta limpia con sufijo país
    let query1 = originalQuery;
    if (!query1.toLowerCase().includes('mexico') && !query1.toLowerCase().includes('méxico')) {
      query1 += ', México';
    }

    this.http.get<any[]>(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query1)}&limit=10`)
      .subscribe({
        next: (res1) => {
          agregarResultados(res1);

          // Si no hay resultados o son muy pocos, iniciamos estrategias de fallback
          if (this.listaResultadosBusqueda.length < 3) {

            // Fallback 2: Limpieza de prefijos comunes y formateo
            // Reemplazar abreviaciones de número, colonia, etc. que a veces confunden al analizador de OSM
            let queryLimpia = originalQuery
              .replace(/colonia/gi, '')
              .replace(/col\./gi, '')
              .replace(/número/gi, '')
              .replace(/numero/gi, '')
              .replace(/num\./gi, '')
              .replace(/no\./gi, '')
              .replace(/\b(n|no)\b\s*\d+/gi, '') // Quita el "N 306" o "No 306"
              .replace(/\s+/g, ' ')
              .trim();

            if (!queryLimpia.toLowerCase().includes('mexico') && !queryLimpia.toLowerCase().includes('méxico')) {
              queryLimpia += ', México';
            }

            this.http.get<any[]>(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(queryLimpia)}&limit=8`)
              .subscribe(res2 => {
                agregarResultados(res2);

                // Fallback 3: Segmentación recursiva (Tomar primer y último fragmento)
                if (this.listaResultadosBusqueda.length === 0) {
                  const partes = originalQuery.split(',');
                  if (partes.length >= 2) {
                    // Combinación de calle principal + ciudad/estado
                    const callePrincipal = partes[0].trim();
                    const region = partes[partes.length - 1].trim();
                    const queryReducida = `${callePrincipal}, ${region}, México`;

                    this.http.get<any[]>(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(queryReducida)}&limit=5`)
                      .subscribe(res3 => {
                        agregarResultados(res3);
                      });
                  }
                }
              });
          }
        },
        error: () => {
          this._utilidadService.mostrarAlerta("Error al buscar dirección en el mapa", "Error");
        }
      });
  }

  seleccionarUbicacionBusqueda(res: any) {
    const lat = parseFloat(res.lat);
    const lon = parseFloat(res.lon);

    this.formIdentidad.patchValue({
      dLatitud: lat,
      dLongitud: lon
    });

    this.actualizarMarcadorMiniatura();

    if (this.mapaGrandeModal && this.marcadorGrandeModal) {
      const pos = L.latLng(lat, lon);
      this.marcadorGrandeModal.setLatLng(pos);
      this.mapaGrandeModal.setView(pos, 16);
      this.mapaGrandeModal.invalidateSize();
    }

    this._utilidadService.mostrarAlerta("Coordenadas actualizadas desde mapa", "Éxito");
  }


  configurarFilterPredicateProductores() {
    this.dataSourceProductores.filterPredicate = (prod: any, filter: string) => {
      // 1. Filtrado por tarjeta de estado
      if (this.filtroTarjetaEstado && prod.estadoTarjeta !== this.filtroTarjetaEstado) {
        return false;
      }
      // 2. Filtrado por texto
      if (!this.filtroTextoProductores) {
        return true;
      }
      const searchStr = `${prod.cNombre || ''} ${prod.cPrimerApellido || ''} ${prod.cSegundoApellido || ''} ${prod.cCURP || ''} ${prod.identificadorProductor || ''}`.toLowerCase();
      return searchStr.includes(this.filtroTextoProductores);
    };
  }

  filtrarPorTarjeta(estado: string | null) {
    if (this.filtroTarjetaEstado === estado) {
      this.filtroTarjetaEstado = null; // Toggle off si se pulsa la misma tarjeta activa
    } else {
      this.filtroTarjetaEstado = estado;
    }
    this.ejecutarFiltroCombinadoProductores();
  }

  aplicarFiltroProductores(event: Event) {
    this.filtroTextoProductores = (event.target as HTMLInputElement).value.trim().toLowerCase();
    this.ejecutarFiltroCombinadoProductores();
  }

  private ejecutarFiltroCombinadoProductores() {
    this.configurarFilterPredicateProductores();
    this.dataSourceProductores.filter = `${this.filtroTarjetaEstado || 'TODOS'}_${this.filtroTextoProductores}_${Date.now()}`;
    if (this.dataSourceProductores.paginator) {
      this.dataSourceProductores.paginator.firstPage();
    }
  }

  bComunidadCompleta: boolean = false;
  productorSeleccionadoModal: any = null;

  // ==================== PRIMERA REVISIÓN ====================
  // En revisión solo se edita lo observado: los datos generales y el cambio de presidente o
  // tesorero se bloquean igual que en el back (Revision/EdicionPermitida).
  edicionRevision: EdicionRevision = new EdicionRevision();
  bDatosBloqueadosRevision: boolean = false;
  cEtapaRevisionTexto: string = '';

  cargarEdicionRevision() {
    if (!this.comunidadId) return;
    this._revisionService.EdicionPermitida(this.comunidadId).subscribe({
      next: (res) => {
        if (!res || !res.status) return;
        this.edicionRevision = new EdicionRevision(res.value || []);
        this.cEtapaRevisionTexto = NOMBRE_ETAPA_REVISION[this.edicionRevision.cEtapa || ''] || '';
        this.bDatosBloqueadosRevision = this.edicionRevision.enRevision
          && !this.edicionRevision.puede('COMUNIDAD_DATOS', this.comunidadId);
        ['iCveProductor_Presi_T', 'iCveProductor_Teso_T'].forEach(c => {
          const control = this.formAcompanamiento.get(c);
          if (this.bDatosBloqueadosRevision) control?.disable({ emitEvent: false });
        });
        if (this.edicionRevision.enRevision) this.cargarAperturaPadron();
      }
    });
  }

  // Con el bloque Comunidad abierto se permiten altas y bajas aunque la comunidad esté completa:
  // un CURP equivocado se corrige dando de baja al productor y registrándolo de nuevo.
  bAltasBajasAbiertas: boolean = false;

  get bPadronBloqueado(): boolean {
    return (this.bComunidadCompleta || this.bExpedienteCompletoComunidad) && !this.bAltasBajasAbiertas;
  }

  cargarAperturaPadron() {
    this._revisionService.Aperturas(this.comunidadId).subscribe({
      next: (res) => {
        const datos: REDABIRevisionAperturasDTO | null = res && res.status ? res.value : null;
        this.bAltasBajasAbiertas = !!(datos?.bloques || []).find(b => b.cBloque === 'COMUNIDAD' && b.iCveAperturaVigente);
      }
    });
  }
  @ViewChild('dialogDocumentosProductor') dialogDocumentosProductor!: TemplateRef<any>;

  agregarProductor() {
    if (this.bPadronBloqueado) {
      this._utilidadService.mostrarAlerta('Esta comunidad ha sido declarada como COMPLETA. Se encuentra bloqueada para el registro de nuevos productores.', 'warning');
      return;
    }
    const nomCom = this.formIdentidad.getRawValue().cNombreComunidad;
    this.dialog.open(RedabiProductorDialogComponent, {
      disableClose: true,
      width: '90vw',
      maxWidth: '95vw',
      data: { 
        iCveComunidad: this.comunidadId, 
        cNombreComunidad: nomCom,        
        iCveEntidadFederativa: this.formIdentidad.getRawValue().iCveEntidadFederativa,
        bComunidadCompleta: this.bPadronBloqueado
      }
    }).afterClosed().subscribe(res => {
      if (res === 'true' || res === true) {
        this.refrescarEstadoCompletoComunidad();
      }
    });
  }

  verDocumentosProductor(productor: any, templateRef: TemplateRef<any>) {
    this.productorSeleccionadoModal = productor;
    this.dialog.open(templateRef, {
      width: '90vw',
      maxWidth: '95vw',
      disableClose: false,
      autoFocus: true
    }).afterClosed().subscribe(res => {
      //if (res === 'true' || res === true) {
        this.refrescarEstadoCompletoComunidad();
      //}
    });
  }

  editarProductor(productor: any) {
    const nomCom = this.formIdentidad.getRawValue().cNombreComunidad;
    this.dialog.open(RedabiProductorDialogComponent, {
      disableClose: true,
      width: '90vw',
      maxWidth: '95vw',
      data: { 
        iCveComunidad: this.comunidadId, 
        cNombreComunidad: nomCom,
        productor: productor 
      }
    }).afterClosed().subscribe(res => {
      if (res === 'true' || res === true) {
        this.refrescarEstadoCompletoComunidad();
      }
    });
  }

  eliminarProductor(productor: any) {
    const titulares = this.formAcompanamiento.getRawValue();
    if (this.edicionRevision.enRevision
        && [titulares.iCveProductor_Presi_T, titulares.iCveProductor_Teso_T].map(Number).includes(Number(productor.iCveProductor))) {
      this._utilidadService.mostrarAlerta('Es presidente o tesorero titular. Primero cambia la designación en Editar Comunidad (bloque Titulares) y después dalo de baja.', 'warning');
      return;
    }
    Swal.fire({
      title: '¿Dar de baja Productor?',
      input: 'text',
      inputPlaceholder: 'Escriba el motivo de la baja...',
      showCancelButton: true,
      confirmButtonText: 'Dar de baja',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#d33',
      inputValidator: (value) => {
        if (!value) {
          return 'Debe ingresar un motivo para registrar la baja';
        }
        return null;
      }
    }).then((result) => {
      if (result.isConfirmed) {
        this._productorService.eliminar(productor.iCveProductor, this.idUsuario, result.value).subscribe({
          next: (res) => {
            if (res.status) {
              this._utilidadService.mostrarAlerta("Productor dado de baja", "Baja");
              this.refrescarEstadoCompletoComunidad();
              this.cargarProductoresInactivos();
            } else {
              this._utilidadService.mostrarAlerta(res.msg || "No se pudo realizar la baja del productor", "Atención");
            }
          },
          error: () => {
            this._utilidadService.mostrarAlerta("Error al intentar procesar la baja en el servidor", "Error");
          }
        });
      }
    });
  }

  cambiarTabProductores(tab: 'activos' | 'inactivos') {
    if (tab === 'inactivos' && !this.esAdmin) {
      this._utilidadService.mostrarAlerta("Solo los roles autorizados (0 y 6) pueden gestionar la reincorporación de productores.", "Acceso denegado");
      return;
    }
    this.vistaProductoresTab = tab;
    if (tab === 'inactivos' && this.dataSourceProductoresBaja.data.length === 0) {
      this.cargarProductoresInactivos();
    }
  }

  cargarProductoresInactivos() {
    if (!this.comunidadId || this.comunidadId <= 0) return;
    this.cargandoBajas = true;
    this._productorService.lista(undefined, this.comunidadId, false).subscribe({
      next: (res) => {
        if (res.status && Array.isArray(res.value)) {
          this.totalProductoresBaja = res.value.length;
          this.dataSourceProductoresBaja.data = res.value;
          setTimeout(() => {
            if (this.paginatorProductoresBaja) {
              this.dataSourceProductoresBaja.paginator = this.paginatorProductoresBaja;
            }
            if (this.sortProductoresBaja) {
              this.dataSourceProductoresBaja.sort = this.sortProductoresBaja;
            }
          }, 100);
        } else {
          this.totalProductoresBaja = 0;
          this.dataSourceProductoresBaja.data = [];
        }
      },
      error: () => {
        this.totalProductoresBaja = 0;
        this.dataSourceProductoresBaja.data = [];
      },
      complete: () => {
        this.cargandoBajas = false;
      }
    });
  }

  aplicarFiltroProductoresBaja(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSourceProductoresBaja.filter = filterValue.trim().toLowerCase();
    if (this.dataSourceProductoresBaja.paginator) {
      this.dataSourceProductoresBaja.paginator.firstPage();
    }
  }

  reincorporarProductor(productor: any) {
    if (!this.esAdmin) {
      this._utilidadService.mostrarAlerta("Solo los roles autorizados (0 y 6) pueden reincorporar productores.", "Acceso denegado");
      return;
    }
    const nombre = `${productor.cNombre || ''} ${productor.cPrimerApellido || ''} ${productor.cSegundoApellido || ''}`.trim() || productor.cCURP;
    // CURP separada carácter por carácter: obliga a compararla contra el documento, no a leerla de corrido
    const curpCaracteres = (productor.cCURP || '').split('').map((c: string) =>
      `<span style="display:inline-block;min-width:20px;padding:4px 0;margin:1px;border:1px solid #cbd5e1;border-radius:4px;background:#f8fafc;font-family:monospace;font-size:16px;font-weight:700;">${c}</span>`
    ).join('');
    Swal.fire({
      title: '¿Reincorporar Productor?',
      width: '36em',
      html: `
        <div style="text-align: left; font-size: 14px; line-height: 1.6; color: #1e293b;">
          <p style="margin-bottom: 8px;">¿Está seguro de reactivar a <strong>${nombre}</strong> en esta comunidad?</p>
          <p style="background: #fef3c7; color: #92400e; padding: 6px 10px; border-radius: 6px; margin-bottom: 6px;">
            <strong>Verifique la CURP carácter por carácter</strong> contra el documento del productor
            (cuidado con 0/O, 1/I, 5/S, 8/B). Si no coincide, no lo reincorpore: la corrección de la CURP
            se hace dando de alta un nuevo productor, esta vez con la CURP correcta.
          </p>
          <div style="text-align: center; margin-bottom: 8px;">${curpCaracteres}</div>
          <label style="display: flex; gap: 8px; align-items: flex-start; cursor: pointer; margin-bottom: 8px;">
            <input type="checkbox" id="chkCurpReincorporar" style="margin-top: 4px;">
            <span>Verifiqué la CURP carácter por carácter y es correcta.</span>
          </label>
          <p style="margin-bottom: 0;">Motivo de la reincorporación (mínimo 20 caracteres):</p>
        </div>
      `,
      input: 'textarea',
      inputPlaceholder: 'Explique por qué se reincorpora a este productor',
      inputAttributes: { maxlength: '500' },
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#2e5a44',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, reincorporar',
      cancelButtonText: 'Cancelar',
      inputValidator: (value) => {
        if (!value || value.trim().length < 20) {
          return 'El motivo es obligatorio (mínimo 20 caracteres).';
        }
        return null;
      },
      preConfirm: (value) => {
        const chk = document.getElementById('chkCurpReincorporar') as HTMLInputElement;
        if (!chk?.checked) {
          Swal.showValidationMessage('Confirme que verificó la CURP carácter por carácter.');
          return false;
        }
        return value.trim();
      }
    }).then((result) => {
      if (result.isConfirmed) {
        this._productorService.reincorporar(productor.iCveProductor, this.idUsuario, result.value).subscribe({
          next: (res) => {
            if (res.status) {
              this._utilidadService.mostrarAlerta("Productor y parcelas reincorporados exitosamente", "Éxito");
              this.cargarProductoresAsociados();
              this.cargarProductoresInactivos();
              this.refrescarEstadoCompletoComunidad();
            } else {
              this._utilidadService.mostrarAlerta(res.msg || "No se pudo reincorporar al productor", "Atención");
            }
          },
          error: (err) => {
            const msg = err?.error?.msg || "Ocurrió un error al intentar reincorporar al productor.";
            this._utilidadService.mostrarAlerta(msg, "Error");
          }
        });
      }
    });
  }

  guardarComunidad(esBorrador: boolean = true) {
    if (this.bExpedienteCompletoComunidad) {
      esBorrador = false;
    }

    if (!esBorrador) {
      Swal.fire({
        title: '¿Estás seguro de esta acción?',
        text: 'Al finalizar el registro ya no podrás agregar o quitar productores a esta comunidad milpera, solo podrás cargar los documentos pendientes. Para poder imprimir el anexo V Acta de conformación es importante finalizar el registro.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Sí, Finalizar Registro',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#2e5a44',
        cancelButtonColor: '#6c757d'
      }).then((result) => {
        if (result.isConfirmed) {
          this.procesarGuardadoComunidad(esBorrador);
        }
      });
    } else {
      this.procesarGuardadoComunidad(esBorrador);
    }
  }

  private procesarGuardadoComunidad(esBorrador: boolean) {
    const rawForm = this.formIdentidad.getRawValue();
    if (this.formIdentidad.invalid) {
      this._utilidadService.mostrarAlerta("Todos los campos de la Sección 1 (Identidad y Ubicación Geográfica) son obligatorios.", "Advertencia");
      this.formIdentidad.markAllAsTouched();
      return;
    }

    if (!esBorrador) {
      const faltantes: string[] = [];
      if (!rawForm.cNombreComunidad) faltantes.push('Nombre de la Comunidad Milpera');
      if (!rawForm.dFechaConstitucion) faltantes.push('Fecha de Constitución');
      if (!rawForm.iTotalProductoresParticipantes) faltantes.push('Total de productores participantes');
      if (!rawForm.iNumeroClasesLocales) faltantes.push('Número aproximado de clases locales');
      if (!rawForm.iCveCultivoPredominante) faltantes.push('Sistema de cultivo predominante');
      if (!rawForm.cNombresLocales) faltantes.push('Nombres locales de los maíces nativos predominantes en la comunidad');
      if (!rawForm.iCveEntidadFederativa) faltantes.push('Entidad Federativa');
      if (!rawForm.iCveMunicipio) faltantes.push('Municipio');
      if (!rawForm.cLocalidad) faltantes.push('Localidad');
      if (rawForm.dLatitud == null || rawForm.dLongitud == null) faltantes.push('Coordenadas (Latitud y Longitud)');

      const acomp = this.formAcompanamiento.getRawValue();
      if (!acomp.iCveTecnico) faltantes.push('Técnico responsable');
      if (!acomp.iCveProductor_Presi_T) faltantes.push('Presidente');
      if (!acomp.iCveProductor_Teso_T) faltantes.push('Tesorero');

      if (this.totalProductores === 0) {
        faltantes.push('Al menos 1 productor activo registrado en la comunidad');
      }

      if (this.formIdentidad.invalid || this.formAcompanamiento.invalid || faltantes.length > 0) {
        const itemsHtml = faltantes.map(f => `<li style="margin-bottom:4px;">${f}</li>`).join('');
        Swal.fire({
          title: 'Expediente Incompleto',
          html: `<div style="text-align:left; font-size:14px;"><p>Para <strong>Finalizar Registro</strong> de la comunidad debe completar los siguientes campos obligatorios:</p><ul style="color:#9b2247; font-weight:600; padding-left:20px;">${itemsHtml}</ul></div>`,
          icon: 'warning',
          confirmButtonText: 'Entendido',
          confirmButtonColor: '#9b2247'
        });
        this.formIdentidad.markAllAsTouched();
        this.formAcompanamiento.markAllAsTouched();
        return;
      }
    }

    this.cargando = true;
    this.mensajeError = '';

    const formIdentidadValues = this.formIdentidad.getRawValue();
    if (!formIdentidadValues.iCveEntidadFederativa) {
      this._utilidadService.mostrarAlerta("La Entidad Federativa es obligatoria para registrar la comunidad.", "Advertencia");
      this.cargando = false;
      return;
    }

    if (this.formIdentidad.get('dLatitud')?.hasError('fueraDeEntidad') || this.formIdentidad.get('dLongitud')?.hasError('fueraDeEntidad')) {
      if (!this.estadoDetectado || this.estadoDetectado.includes('No detectado') || this.estadoDetectado.includes('Error')) {
        Swal.fire({
          title: 'Ubicación No Identificada',
          text: 'No se logró identificar ninguna entidad federativa en las coordenadas seleccionadas. Por favor seleccione una ubicación válida dentro del rango.',
          icon: 'error',
          confirmButtonText: 'Corregir'
        });
      } else {
        this._utilidadService.mostrarAlerta(`Las coordenadas seleccionadas (${this.formIdentidad.value.dLatitud}, ${this.formIdentidad.value.dLongitud}) corresponden a "${this.estadoDetectado}", lo cual no coincide con la Entidad Federativa seleccionada. Por favor ubique el punto dentro de la entidad.`, "Advertencia");
      }
      this.cargando = false;
      return;
    }

    if (this.formIdentidad.value.dLatitud == null || this.formIdentidad.value.dLongitud == null) {
      this._utilidadService.mostrarAlerta("La ubicación de Latitud y Longitud es obligatoria para registrar la comunidad. Por favor, seleccione un punto en el mapa.", "Advertencia");
      this.cargando = false;
      return;
    }

    const lat = Number(formIdentidadValues.dLatitud);
    const lon = Number(formIdentidadValues.dLongitud);
    if (!this._utilidadService.coordenadasEnMexico(lat, lon)) {
      Swal.fire({
        title: 'Coordenadas Fuera de México',
        text: 'Las coordenadas ingresadas se encuentran fuera del territorio de la República Mexicana (Latitud permitida: 14.0° a 33.5°, Longitud permitida: -119.0° a -86.0°). Por favor seleccione una ubicación válida dentro del país.',
        icon: 'error',
        confirmButtonText: 'Corregir'
      });
      this.cargando = false;
      return;
    }

    if (!this.estadoDetectado || this.estadoDetectado === 'No detectado / Fuera de rango' || this.estadoDetectado === 'Error de conexión' || this.estadoDetectado === 'Coordenadas fuera del territorio mexicano' || this.estadoDetectado.toLowerCase() === 'null') {
      Swal.fire({
        title: 'Ubicación No Identificada',
        text: 'No se logró identificar ninguna entidad federativa en las coordenadas seleccionadas. Por favor seleccione una ubicación válida dentro del rango.',
        icon: 'error',
        confirmButtonText: 'Corregir'
      });
      this.cargando = false;
      return;
    }

    let fechaFormateada = null;
    const rawFecha = this.formIdentidad.value.dFechaConstitucion;
    if (rawFecha) {
      const d = new Date(rawFecha);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      fechaFormateada = `${year}-${month}-${day}`;
    } else {
      fechaFormateada = '1900-01-01'; // Default value for non-null date in DB
    }

    const formAcompanamientoValues = this.formAcompanamiento.getRawValue();

    const modelo = {
      iCveComunidad: this.comunidadId,
      iCveTecnico: formAcompanamientoValues.iCveTecnico || this.idTecnico || this.idUsuario,
      cNombreComunidad: formIdentidadValues.cNombreComunidad ? formIdentidadValues.cNombreComunidad.toUpperCase() : 'BORRADOR',
      dFechaConstitucion: fechaFormateada,
      iCveEntidadFederativa: formIdentidadValues.iCveEntidadFederativa,
      iCveMunicipio: formIdentidadValues.iCveMunicipio || 1,
      cLocalidad: formIdentidadValues.cLocalidad ? String(formIdentidadValues.cLocalidad).toUpperCase() : 'BORRADOR',
      iCveEstatusOperacion: formIdentidadValues.iCveEstatusOperacion || 1,
      dSuperficieAproximada: formIdentidadValues.dSuperficieAproximada || 0,
      dLatitud: formIdentidadValues.dLatitud || 19.4326077,
      dLongitud: formIdentidadValues.dLongitud || -99.133208,
      bActivo: true,
      iCveUsuarioRegistro: this.idUsuario,

      // Technical Committee Members
      iCveProductor_Presi_T: formAcompanamientoValues.iCveProductor_Presi_T || null,
      iCveProductor_Presi_S: formAcompanamientoValues.iCveProductor_Presi_S || null,
      iCveProductor_Secr_T: formAcompanamientoValues.iCveProductor_Secr_T || null,
      iCveProductor_Secr_S: formAcompanamientoValues.iCveProductor_Secr_S || null,
      iCveProductor_Teso_T: formAcompanamientoValues.iCveProductor_Teso_T || null,
      iCveProductor_Teso_S: formAcompanamientoValues.iCveProductor_Teso_S || null,
      iCveProductor_Voc1_T: formAcompanamientoValues.iCveProductor_Voc1_T || null,
      iCveProductor_Voc1_S: formAcompanamientoValues.iCveProductor_Voc1_S || null,
      iCveProductor_Voc2_T: formAcompanamientoValues.iCveProductor_Voc2_T || null,
      iCveProductor_Voc2_S: formAcompanamientoValues.iCveProductor_Voc2_S || null,
      iCveProductor_Guardian: formAcompanamientoValues.iCveProductor_Guardian || null,
      iEstatusGuardian: formAcompanamientoValues.iEstatusGuardian || 1,
      bComunidadCompleta: esBorrador ? (this.bComunidadCompleta ? true : null) : true,
      bExpedienteCompletoTecnico: this.bExpedienteCompletoComunidad,
      cNombresLocales: formIdentidadValues.cNombresLocales || null,
      iCveCultivoPredominante: formIdentidadValues.iCveCultivoPredominante || null,
      iNumeroClasesLocales: formIdentidadValues.iNumeroClasesLocales || null,
      iTotalProductoresParticipantes: formIdentidadValues.iTotalProductoresParticipantes || null

    };

    // console.log("REDABI Payload Guardar Comunidad:", modelo);

    const entidadObj = this.listaEntidades.find(e => e.iCveEntidadFederativa === modelo.iCveEntidadFederativa);
    const municipioObj = this.listaMunicipios.find(m => m.iCveMunicipio === modelo.iCveMunicipio);

    const descEntidad = entidadObj ? entidadObj.cDescEntidadFederativa : 'No especificado';
    const descMunicipio = municipioObj ? municipioObj.cDescMunicipio : 'No especificado';

    const locCode = modelo.cLocalidad ? String(modelo.cLocalidad).padStart(4, '0') : '';
    const locObj = this.listaLocalidades.find(l => {
      const cveStr = String(l.CVE_LOC || l.cLocalidad || l.iCveLocalidad || '').padStart(4, '0');
      return cveStr === locCode || (l.NOM_LOC && l.NOM_LOC.includes(locCode));
    });
    let descLocalidad = modelo.cLocalidad || 'No especificado';
    if (locObj) {
      descLocalidad = locObj.NOM_LOC || locObj.cDescLocalidad || descLocalidad;
    }

    const modalHtml = `
      <div style="text-align: left; font-size: 14px; line-height: 1.6;">
        <p><strong>Comunidad:</strong> ${modelo.cNombreComunidad}</p>
        <p><strong>Estado:</strong> ${descEntidad}</p>
        <p><strong>Municipio:</strong> ${descMunicipio}</p>
        <p><strong>Localidad:</strong> ${descLocalidad}</p>
        <p><strong>Total Productores Participantes:</strong> ${modelo.iTotalProductoresParticipantes || this.totalProductores}</p>
        <p><strong>Productores Activos Registrados:</strong> ${this.totalProductores}</p>
      </div>
    `;

    Swal.fire({
      title: this.esEdicion ? '¿Guardar Cambios de la Comunidad?' : '¿Confirmar Registro de la Comunidad?',
      html: modalHtml,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, Guardar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#2e5a44'
    }).then((resultConfirm) => {
      if (resultConfirm.isConfirmed) {
        this.cargando = true;
        // Validar Coordenadas siempre (incluso borrador)
        this._comunidadesService.validarCoordenadas(modelo.dLatitud, modelo.dLongitud).subscribe(resValid => {
          let estadoResult = resValid.value ? String(resValid.value).replace(/['"]/g, '').trim() : null;
          const descEntidadMayus = descEntidad.toUpperCase();
          let estadoResultDesc = estadoResult;

          if (estadoResult) {
            const idDetectado = Number(estadoResult);
            if (!isNaN(idDetectado)) {
              const entDetectada = this.listaEntidades.find(e => Number(e.iCveEntidadFederativa) === idDetectado || String(e.iCveEntidadFederativa).padStart(2, '0') === estadoResult);
              if (entDetectada) {
                estadoResultDesc = entDetectada.cDescEntidadFederativa;
              }
            }
          }

          const estadoResultDescMayus = estadoResultDesc ? estadoResultDesc.toUpperCase() : null;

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

          if (estadoResultDescMayus && !descEntidadMayus.includes(estadoResultDescMayus) && !estadoResultDescMayus.includes(descEntidadMayus)) {
            Swal.fire({
              title: 'Coordenadas Inválidas',
              text: `Las coordenadas ingresadas corresponden a ${estadoResultDesc}, pero la comunidad pertenece a la entidad ${descEntidad}. Por favor corrija la ubicación en el mapa.`,
              icon: 'error',
              confirmButtonText: 'Corregir'
            });
            this.cargando = false;
            return;
          } else {
            this.ejecutarGuardado(modelo, esBorrador);
          }
        }, error => {
          this.cargando = false;
          this.mensajeError = "Error al validar las coordenadas.";
        });
      } else {
        this.cargando = false;
      }
    });
  }

  ejecutarGuardado(modelo: any, esBorrador: boolean) {
    const operacion = this.comunidadId === 0
      ? this._comunidadesService.crear(modelo)
      : this._comunidadesService.editar(modelo);

    operacion.subscribe({
      next: (res) => {
        if (res.status) {
          const msg = esBorrador
            ? "Comunidad guardada con éxito"
            : "Comunidad guardada y completada";
          this._utilidadService.mostrarAlerta(msg, "Éxito");

          // Mantener al usuario en la pantalla actual y recargar datos frescos del backend
          if (res.value && res.value.iCveComunidad) {
            this.comunidadId = Number(res.value.iCveComunidad);
          }
          if (this.comunidadId > 0) {
            this._comunidadesService.detalle(this.comunidadId, true).subscribe(resDet => {
              if (resDet.status && resDet.value) {
                this.cargarComunidadParaEdicion(resDet.value);
              }
            });
          }
        } else {
          this.mensajeError = res.msg || "Error al procesar la solicitud";
          this._utilidadService.mostrarAlerta(this.mensajeError, "Error");
        }
      },
      error: (e) => {
        this.mensajeError = e.error?.msg || e.message || "Error de comunicación con el servidor";
        this._utilidadService.mostrarAlerta(this.mensajeError, "Error");
        this.cargando = false;
      },
      complete: () => this.cargando = false
    });
  }

  // Métodos de catálogos para Módulos de Innovación
  cargarTiposSuelo() {
    this._catalogosService.Leer_Lista_REDABI_CatTipoSuelo().subscribe(res => {
      if (res.status && res.value && res.value.length > 0) {
        this.listaTiposSuelo = res.value;
      } else {
        this.listaTiposSuelo = [
          { iCveTipoSuelo: 1, cDescTipoSuelo: 'Arenoso' },
          { iCveTipoSuelo: 2, cDescTipoSuelo: 'Franco' },
          { iCveTipoSuelo: 3, cDescTipoSuelo: 'Arcilloso' },
          { iCveTipoSuelo: 4, cDescTipoSuelo: 'Limoso' },
          { iCveTipoSuelo: 5, cDescTipoSuelo: 'Pedregoso' },
          { iCveTipoSuelo: 6, cDescTipoSuelo: 'Somero/Delgado' }
        ];
      }
    }, () => {
      this.listaTiposSuelo = [
        { iCveTipoSuelo: 1, cDescTipoSuelo: 'Arenoso' },
        { iCveTipoSuelo: 2, cDescTipoSuelo: 'Franco' },
        { iCveTipoSuelo: 3, cDescTipoSuelo: 'Arcilloso' },
        { iCveTipoSuelo: 4, cDescTipoSuelo: 'Limoso' },
        { iCveTipoSuelo: 5, cDescTipoSuelo: 'Pedregoso' },
        { iCveTipoSuelo: 6, cDescTipoSuelo: 'Somero/Delgado' }
      ];
    });
  }

  cargarRegimenes() {
    this._catalogosService.Leer_Lista_REDABI_CatRegimenHidrico().subscribe(res => {
      if (res.status && res.value && res.value.length > 0) {
        this.listaRegimenes = res.value;
      } else {
        this.listaRegimenes = [
          { iCveRegimenHidrico: 1, cDescRegimenHidrico: 'N/A' },
          { iCveRegimenHidrico: 2, cDescRegimenHidrico: 'RIEGO' },
          { iCveRegimenHidrico: 3, cDescRegimenHidrico: 'TEMPORAL' }
        ];
      }
    }, () => {
      this.listaRegimenes = [
        { iCveRegimenHidrico: 1, cDescRegimenHidrico: 'N/A' },
        { iCveRegimenHidrico: 2, cDescRegimenHidrico: 'RIEGO' },
        { iCveRegimenHidrico: 3, cDescRegimenHidrico: 'TEMPORAL' }
      ];
    });
  }

  obtenerTipoSuelo(id: number): string {
    const suelo = this.listaTiposSuelo.find(s => s.iCveTipoSuelo === id);
    return suelo ? suelo.cDescTipoSuelo : 'No especificado';
  }

  obtenerRegimenHidrico(id: number): string {
    const reg = this.listaRegimenes.find(r => r.iCveRegimenHidrico === id);
    return reg ? reg.cDescRegimenHidrico : 'No especificado';
  }

  obtenerSistemaCultivo(id: number): string {
    const sis = this.listaSistemasCultivo.find((s: any) => s.iCveSistemaCultivo === id);
    return sis ? sis.cDescSistemaCultivo : 'No especificado';
  }

  cargarSistemasCultivo() {
    this.listaSistemasCultivo = [
      { iCveSistemaCultivo: 1, cDescSistemaCultivo: 'MILPA' },
      { iCveSistemaCultivo: 2, cDescSistemaCultivo: 'POLICULTIVO' },
      { iCveSistemaCultivo: 3, cDescSistemaCultivo: 'MONOCULTIVO' }
    ];
  }

  // ── Parcela de la Comunidad ──────────────────────────────────
  cargarParcelaComunidad() {
    this.http.get<any>(`${environment.endpoint}Parcelas/ListaPorComunidad/${this.comunidadId}`).subscribe({
      next: (res) => {
        if (res.status && res.value) {
          this.parcelaComunidad = res.value;
        } else {
          this.parcelaComunidad = null;
        }
      },
      error: () => { this.parcelaComunidad = null; }
    });
  }

  guardarParcelaComunidad() {
    const rawIdentidad = this.formIdentidad.getRawValue();
    if (!rawIdentidad.iCveEntidadFederativa) {
      this._utilidadService.mostrarAlerta("Debe seleccionar la Entidad Federativa de la Comunidad antes de registrar la parcela.", "Advertencia");
      return;
    }
    this.dialog.open(RedabiModuloDialogComponent, {
      disableClose: true,
      width: '900px',
      maxWidth: '98vw',
      data: { 
        iCveComunidad: this.comunidadId, 
        esParcela: true,
        iCveEntidadFederativa: rawIdentidad.iCveEntidadFederativa,
        iCveMunicipio: rawIdentidad.iCveMunicipio,
        cLocalidad: rawIdentidad.cLocalidad,
        dLatitud: rawIdentidad.dLatitud,
        dLongitud: rawIdentidad.dLongitud
      }
    }).afterClosed().subscribe(res => {
      if (res === 'true') {
        this.cargarParcelaComunidad();
      }
    });
  }

  editarParcelaComunidad() {
    this.dialog.open(RedabiModuloDialogComponent, {
      disableClose: true,
      width: '900px',
      maxWidth: '98vw',
      data: { iCveComunidad: this.comunidadId, esParcela: true, ...this.parcelaComunidad }
    }).afterClosed().subscribe(res => {
      if (res === 'true') {
        this.cargarParcelaComunidad();
      }
    });
  }

  // CRUD de Módulos de Innovación
  cargarModulos() {
    this._comunidadesService.listaModulos(this.comunidadId).subscribe(res => {
      if (res.status) {
        const modulos = res.value || [];
        modulos.forEach((m: any) => {
          const year = m.dFechaRegistro ? new Date(m.dFechaRegistro).getFullYear() : new Date().getFullYear();
          const idStr = m.iCveModulo.toString().padStart(5, '0');
          m.identificadorModulo = `MOD-${year}-${idStr}`;
        });
        this.dataSourceModulos.data = modulos;
        this.dataSourceModulos.paginator = this.paginatorModulos;
        this.dataSourceModulos.sort = this.sortModulos;
      }
    });
  }

  agregarModulo() {
    const rawIdentidad = this.formIdentidad.getRawValue();
    if (!rawIdentidad.iCveEntidadFederativa) {
      this._utilidadService.mostrarAlerta("Debe seleccionar la Entidad Federativa de la Comunidad antes de registrar un módulo.", "Advertencia");
      return;
    }
    this.dialog.open(RedabiModuloDialogComponent, {
      disableClose: true,
      width: '900px',
      data: { 
        iCveComunidad: this.comunidadId,
        iCveEntidadFederativa: rawIdentidad.iCveEntidadFederativa,
        iCveMunicipio: rawIdentidad.iCveMunicipio,
        cLocalidad: rawIdentidad.cLocalidad
      }
    }).afterClosed().subscribe(res => {
      if (res === 'true') {
        this.cargarModulos();
      }
    });
  }

  editarModulo(modulo: any) {
    this.dialog.open(RedabiModuloDialogComponent, {
      disableClose: true,
      width: '900px',
      data: { iCveComunidad: this.comunidadId, ...modulo }
    }).afterClosed().subscribe(res => {
      if (res === 'true') {
        this.cargarModulos();
      }
    });
  }

  eliminarModulo(modulo: any) {
    Swal.fire({
      title: '¿Eliminar Módulo de Innovación?',
      text: `¿Está seguro de eliminar el módulo "${modulo.cNombreModulo}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, Eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#d33'
    }).then((result) => {
      if (result.isConfirmed) {
        this._comunidadesService.eliminarModulo(modulo.iCveModulo, this.idUsuario).subscribe(res => {
          if (res.status) {
            this._utilidadService.mostrarAlerta("Módulo eliminado con éxito", "Éxito");
            this.cargarModulos();
          }
        });
      }
    });
  }

  actualizarVistaPreviaClave() {
    if (this.esEdicion) return;

    const values = this.formIdentidad.getRawValue();
    const entidad = values.iCveEntidadFederativa;
    const municipio = values.iCveMunicipio;
    const localidad = values.cLocalidad;

    if (entidad && municipio && localidad) {
      this._comunidadesService.obtenerSiguienteClave(entidad, municipio, localidad).subscribe({
        next: (res) => {
          if (res.status && res.value) {
            this.formIdentidad.get('cClaveComunidad')?.setValue(res.value, { emitEvent: false });
          }
        }
      });
    } else {
      this.formIdentidad.get('cClaveComunidad')?.setValue('', { emitEvent: false });
    }
  }

  descargarAnexo3(iCveParcela?: number) {
    const parcelaId = iCveParcela || (this.parcelaComunidad ? this.parcelaComunidad.iCveParcela : 0);
    if (!parcelaId || parcelaId === 0) {
      this._utilidadService.mostrarAlerta('Debe registrar y guardar la parcela antes de generar el Anexo III (Word).', 'warning');
      return;
    }
    this.cargando = true;
    this._comunidadesService.generarValidacionTerritorialParcelaAnexoIII(parcelaId).subscribe({
      next: (blob: Blob) => {
        saveAs(blob, `Validacion_Territorial_Parcela_AnexoIII_${parcelaId}.docx`);
        this._utilidadService.mostrarAlerta('Anexo III (Validación Territorial de Parcela Word) generado con éxito.', 'exito');
        this.cargando = false;
      },
      error: (err) => {
        console.error(err);
        this.cargando = false;
        this._utilidadService.mostrarAlerta('Error al generar la Validación Territorial de Parcela (Anexo III)', 'error');
      }
    });
  }

  esProductorDatosCompletos(p: any): boolean {
    if (!p) return false;

    // 1. Identificación y Domicilio
    const tieneCurpValida = p.cCURP && p.cCURP.trim().length === 18;
    const tieneNombre = p.cNombre && p.cNombre.trim() !== '';
    const tienePrimerApellido = p.cPrimerApellido && p.cPrimerApellido.trim() !== '';
    const tieneTelefono = p.cTelefonoMovil && p.cTelefonoMovil.trim().length === 10;
    const tieneUbicacion = !!(p.cMunicipio || p.iCveMunicipio) && !!p.cLocalidad;

    if (!tieneCurpValida || !tieneNombre || !tienePrimerApellido || !tieneTelefono || !tieneUbicacion) {
      return false;
    }

    // 2. Debe tener al menos 1 parcela registrada
    const totalParcelas = p.iTotalParcelas !== undefined ? Number(p.iTotalParcelas) : (p.totalParcelas !== undefined ? Number(p.totalParcelas) : (p.listaParcelas ? p.listaParcelas.length : 0));
    if (totalParcelas <= 0) {
      return false;
    }

    // 3. Debe tener el 100% de los documentos requeridos cargados
    const totalCargados = p.iTotalCargados !== undefined ? Number(p.iTotalCargados) : (p.totalDocumentos !== undefined ? Number(p.totalDocumentos) : 0);
    const totalRequeridos = p.iTotalRequeridos !== undefined ? Number(p.iTotalRequeridos) : 9;
    if (totalRequeridos > 0 && totalCargados < totalRequeridos) {
      return false;
    }

    return true;
  }

  descargarAnexo4Productor(element: any) {
    const idProductor = element.iCveProductor;
    if (!idProductor) return;

    if (!this.esProductorDatosCompletos(element)) {
      const faltantes: string[] = [];
      if (!element.cCURP || element.cCURP.trim().length !== 18) faltantes.push('CURP válida (18 caracteres)');
      if (!element.cNombre || !element.cPrimerApellido) faltantes.push('Nombre y primer apellido');
      if (!element.cTelefonoMovil || element.cTelefonoMovil.trim().length !== 10) faltantes.push('Teléfono móvil a 10 dígitos');
      if (!element.cMunicipio && !element.iCveMunicipio) faltantes.push('Municipio de domicilio');
      if (!element.cLocalidad) faltantes.push('Localidad de domicilio');

      const totalParcelas = element.iTotalParcelas !== undefined ? Number(element.iTotalParcelas) : (element.totalParcelas !== undefined ? Number(element.totalParcelas) : 0);
      if (totalParcelas <= 0) faltantes.push('Al menos 1 parcela registrada');

      const totalCargados = element.iTotalCargados !== undefined ? Number(element.iTotalCargados) : (element.totalDocumentos || 0);
      const totalRequeridos = element.iTotalRequeridos !== undefined ? Number(element.iTotalRequeridos) : 9;
      if (totalCargados < totalRequeridos) faltantes.push(`Expediente documental completo (Actualmente tiene ${totalCargados} de ${totalRequeridos} documentos)`);

      const itemsHtml = faltantes.map(f => `<li style="margin-bottom:4px;">${f}</li>`).join('');
      Swal.fire({
        title: 'Requisitos Incompletos para Anexo IV',
        html: `<div style="text-align:left; font-size:14px;"><p>Para descargar la <strong>Constancia de Registro del Productor (Anexo IV)</strong> se debe cumplir con:</p><ul style="color:#9b2247; font-weight:600; padding-left:20px;">${itemsHtml}</ul></div>`,
        icon: 'warning',
        confirmButtonText: 'Entendido',
        confirmButtonColor: '#9b2247'
      });
      return;
    }

    this.cargando = true;
    this.http.get(`${environment.endpoint}Productor/DescargarConstanciaProductor/${idProductor}`, {
      responseType: 'blob',
      observe: 'response'
    }).subscribe({
      next: async (res: any) => {
        try {
          const contentType = res.headers?.get('content-type') || res.body?.type || '';
          if (contentType.includes('application/json')) {
            const text = await res.body.text();
            const json = JSON.parse(text);
            if (json.status && json.value && json.value.fileContents) {
              const byteCharacters = atob(json.value.fileContents);
              const byteNumbers = new Array(byteCharacters.length);
              for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
              }
              const byteArray = new Uint8Array(byteNumbers);
              const blob = new Blob([byteArray], { type: 'application/pdf' });
              const fileName = `Anexo_${element.cCURP || idProductor}.pdf`;
              saveAs(blob, fileName);
            } else {
              this._utilidadService.mostrarAlerta(json.msg || 'No se pudo generar la constancia.', 'error');
            }
          } else {
            const fileName = `Anexo_${element.cCURP || idProductor}.pdf`;
            saveAs(res.body, fileName);
          }
        } catch (e) {
          console.error(e);
          this._utilidadService.mostrarAlerta('Error al procesar el archivo recibido.', 'error');
        }
        this.cargando = false;
      },
      error: async (err: any) => {
        console.error(err);
        this.cargando = false;
        let mensaje = 'Error de comunicación al descargar el anexo.';
        if (err.error instanceof Blob) {
          try {
            const txt = await err.error.text();
            const json = JSON.parse(txt);
            mensaje = json.msg || json.message || mensaje;
          } catch {
            // No era JSON legible
          }
        } else if (err.error?.msg) {
          mensaje = err.error.msg;
        } else if (err.status === 401) {
          mensaje = 'Su sesión ha expirado. Por favor, vuelva a iniciar sesión.';
        } else if (err.status === 403) {
          mensaje = 'Acceso denegado: el productor no pertenece a su ámbito territorial.';
        } else if (err.status === 404) {
          mensaje = 'Productor no encontrado.';
        }
        this._utilidadService.mostrarAlerta(mensaje, 'error');
      }
    });
  }

  descargarAnexo5() {
    if (!this.comunidadId || this.comunidadId === 0) {
      this._utilidadService.mostrarAlerta('Debe guardar la comunidad antes de generar el Anexo V (Acta de Integración).', 'warning');
      return;
    }

    // 0. Validar integrantes del Comité Técnico Milpero completos
    const acomp = this.formAcompanamiento.getRawValue();
    const comiteFaltantes: string[] = [];
    if (!acomp.iCveTecnico) comiteFaltantes.push('Técnico Asignado');
    if (!acomp.iCveProductor_Presi_T) comiteFaltantes.push('Presidente Propietario');
    if (!acomp.iCveProductor_Presi_S) comiteFaltantes.push('Presidente Suplente');
    if (!acomp.iCveProductor_Secr_T) comiteFaltantes.push('Secretario Propietario');
    if (!acomp.iCveProductor_Secr_S) comiteFaltantes.push('Secretario Suplente');
    if (!acomp.iCveProductor_Teso_T) comiteFaltantes.push('Tesorero Propietario');
    if (!acomp.iCveProductor_Teso_S) comiteFaltantes.push('Tesorero Suplente');
    if (!acomp.iCveProductor_Voc1_T) comiteFaltantes.push('Vocal 1 Propietario');
    if (!acomp.iCveProductor_Voc1_S) comiteFaltantes.push('Vocal 1 Suplente');
    if (!acomp.iCveProductor_Voc2_T) comiteFaltantes.push('Vocal 2 Propietario');
    if (!acomp.iCveProductor_Voc2_S) comiteFaltantes.push('Vocal 2 Suplente');

    if (comiteFaltantes.length > 0) {
      const itemsHtml = comiteFaltantes.map(f => `<li>${f}</li>`).join('');
      Swal.fire({
        title: 'Comité Milpero Incompleto',
        html: `<div style="text-align:left; font-size:14px;"><p>Para poder imprimir el Anexo V, es obligatorio asignar todos los cargos del Comité Técnico Milpero:</p><ul style="color:#9b2247; font-weight:600; padding-left:20px; max-height: 150px; overflow-y: auto;">${itemsHtml}</ul></div>`,
        icon: 'warning',
        confirmButtonText: 'Entendido',
        confirmButtonColor: '#9b2247'
      });
      return;
    }

    // 1. Validar campos obligatorios de cada uno de los productores
    const productoresIncompletos: string[] = [];
    this.listaProductores.forEach((p: any) => {
      const nombre = `${p.cNombre || ''} ${p.cPrimerApellido || ''}`.trim();
      const curpValid = p.cCURP && p.cCURP.length === 18;
      const localidadValid = !!(p.cLocalidad || p.cLocalidadDesc || p.iCveLocalidad);
      const municipioValid = !!(p.cMunicipio || p.iCveMunicipio);
      
      if (!p.cNombre || !p.cPrimerApellido || !curpValid || !localidadValid || !municipioValid) {
        productoresIncompletos.push(nombre || `Productor ID: ${p.iCveProductor}`);
      }
    });

    if (productoresIncompletos.length > 0) {
      const itemsHtml = productoresIncompletos.map(name => `<li>${name}</li>`).join('');
      Swal.fire({
        title: 'Datos de Productores Incompletos',
        html: `<div style="text-align:left; font-size:14px;"><p>Para poder imprimir el Anexo V, todos los productores deben tener llenados sus campos obligatorios (Nombre, Apellidos, CURP válida de 18 caracteres, Municipio y Localidad):</p><ul style="color:#9b2247; font-weight:600; padding-left:20px; max-height: 150px; overflow-y: auto;">${itemsHtml}</ul></div>`,
        icon: 'warning',
        confirmButtonText: 'Entendido',
        confirmButtonColor: '#9b2247'
      });
      return;
    }

    this.cargando = true;

    // 2. Validar que cada productor tenga al menos 1 parcela completa
    this._comunidadesService.obtenerParcelasProductoresComunidad(this.comunidadId).subscribe({
      next: (res: any) => {
        const parcelas = (res && res.status && Array.isArray(res.value)) ? res.value : [];

        // Agrupar parcelas válidas por productor
        const parcelasPorProductor = new Map<number, any[]>();
        parcelas.forEach((par: any) => {
          const latValid = par.dLatitud != null && Number(par.dLatitud) !== 0;
          const lngValid = par.dLongitud != null && Number(par.dLongitud) !== 0;
          const supValid = par.dSuperficie != null && Number(par.dSuperficie) > 0;
          const predioValid = !!par.cNombrePredio;

          if (latValid && lngValid && supValid && predioValid) {
            if (!parcelasPorProductor.has(par.iCveProductor)) {
              parcelasPorProductor.set(par.iCveProductor, []);
            }
            parcelasPorProductor.get(par.iCveProductor)!.push(par);
          }
        });

        const productoresSinParcela: string[] = [];
        this.listaProductores.forEach((p: any) => {
          const count = (parcelasPorProductor.get(p.iCveProductor) || []).length;
          if (count === 0) {
            const nombre = `${p.cNombre || ''} ${p.cPrimerApellido || ''}`.trim() || `Productor ID: ${p.iCveProductor}`;
            productoresSinParcela.push(nombre);
          }
        });

        if (productoresSinParcela.length > 0) {
          this.cargando = false;
          const itemsHtml = productoresSinParcela.map(name => `<li>${name}</li>`).join('');
          Swal.fire({
            title: 'Parcelas Incompletas',
            html: `<div style="text-align:left; font-size:14px;"><p>Para poder imprimir el Anexo V, cada uno de los productores registrados debe contar con al menos 1 parcela georreferenciada completa (con nombre de predio, superficie y coordenadas válidas):</p><ul style="color:#9b2247; font-weight:600; padding-left:20px; max-height: 150px; overflow-y: auto;">${itemsHtml}</ul></div>`,
            icon: 'warning',
            confirmButtonText: 'Entendido',
            confirmButtonColor: '#9b2247'
          });
          return;
        }

        // Si todas las validaciones corresponden, proceder con la descarga del Anexo V
        this._comunidadesService.generarActaComite(this.comunidadId).subscribe({
          next: (blob: Blob) => {
            saveAs(blob, `Acta_Comite_Comunidad_${this.comunidadId}.docx`);
            this._utilidadService.mostrarAlerta('Anexo V (Acta de Integración Word) generado con éxito.', 'exito');
            this.cargando = false;
          },
          error: (err) => {
            console.error(err);
            this.cargando = false;
            this._utilidadService.mostrarAlerta('Error al generar el Acta de Integración de la Comunidad (Anexo V)', 'error');
          }
        });
      },
      error: (err) => {
        console.error(err);
        this.cargando = false;
        this._utilidadService.mostrarAlerta('Error al consultar las parcelas de los productores para la validación del Anexo V.', 'error');
      }
    });
  }

  descargarAnexo7() {
    if (!this.comunidadId || this.comunidadId === 0) {
      this._utilidadService.mostrarAlerta('Debe guardar la comunidad antes de generar el Anexo VII (Convenio de Concertación Milpateca).', 'warning');
      return;
    }
    this.cargando = true;
    this._comunidadesService.generarConvenioConcertacionAnexoVII(this.comunidadId).subscribe({
      next: (blob: Blob) => {
        saveAs(blob, `Convenio_Concertacion_Milpateca_AnexoVII_${this.comunidadId}.docx`);
        this._utilidadService.mostrarAlerta('Anexo VII (Convenio de Concertación Milpateca Word) generado con éxito.', 'exito');
        this.cargando = false;
      },
      error: (err) => {
        console.error(err);
        this.cargando = false;
        this._utilidadService.mostrarAlerta('Error al generar el Convenio de Concertación Milpateca (Anexo VII)', 'error');
      }
    });
  }

  descargarAnexo7Pdf() {
    this.cargando = true;
    const comId = this.comunidadId || 0;
    this._comunidadesService.generarConvenioConcertacionAnexoVIIPdf(comId).subscribe({
      next: (blob: Blob) => {
        saveAs(blob, `Convenio_Concertacion_Milpateca_AnexoVII_${comId > 0 ? comId : 'Formato'}.docx`);
        this._utilidadService.mostrarAlerta('Convenio de Concertación Milpateca (Anexo VII) generado con éxito.', 'exito');
        this.cargando = false;
      },
      error: (err) => {
        console.error(err);
        this.cargando = false;
        this._utilidadService.mostrarAlerta('Error al generar el Convenio de Concertación Milpateca', 'error');
      }
    });
  }

  cargarAnexo7() {
    if (!this.comunidadId || this.comunidadId === 0) return;
    this._comunidadesService.obtenerDatosAnexoVII(this.comunidadId).subscribe({
      next: (res) => {
        if (res.status && res.value) {
          const d = res.value;
          this.formAnexo7.patchValue({
            cFolioConvenio: d.cFolioConvenio || '',
            dFechaConvenio: d.dFechaConvenio ? new Date(d.dFechaConvenio) : new Date(),
            cRepresentanteEstatal: d.cRepresentanteEstatal || '',
            cOficioAcreditacion: d.cOficioAcreditacion || '',
            cDomicilioNotificaciones: d.cDomicilioNotificaciones || '',
            dMontoSubsidio: d.dMontoSubsidio || 150000.00,
            cMontoSubsidioLetra: d.cMontoSubsidioLetra || 'CIENTO CINCUENTA MIL PESOS 00/100 M.N.',
            cBanco: d.cBanco || '',
            cClabeInterbancaria: d.cClabeInterbancaria || ''
          });
        }
      },
      error: (err) => console.error(err)
    });
  }

  guardarAnexo7() {
    if (!this.comunidadId || this.comunidadId === 0) {
      this._utilidadService.mostrarAlerta('Debe guardar la comunidad antes de registrar los datos del Convenio Anexo VII.', 'warning');
      return;
    }
    this.cargando = true;
    const req = {
      iCveComunidad: this.comunidadId,
      ...this.formAnexo7.value
    };
    this._comunidadesService.guardarAnexoVII(req).subscribe({
      next: (res) => {
        this.cargando = false;
        if (res.status) {
          this._utilidadService.mostrarAlerta('Datos del Convenio de Concertación (Anexo VII) guardados con éxito.', 'exito');
        } else {
          this._utilidadService.mostrarAlerta(res.msg || 'No se pudieron guardar los datos del Convenio Anexo VII.', 'error');
        }
      },
      error: (err) => {
        console.error(err);
        this.cargando = false;
        this._utilidadService.mostrarAlerta('Error al guardar los datos del Convenio Anexo VII.', 'error');
      }
    });
  }

  onAnalisisCurpCompletado(resumen: ResumenAnalisis): void {
    const correctas = resumen.analizadas - resumen.conError;

    Swal.fire({
      icon: resumen.conError > 0 ? 'warning' : 'success',
      title: 'Análisis de constancias terminado',
      html: `
        <div style="text-align: left; font-size: 14px; line-height: 1.6; color: #1e293b;">
          <p style="margin-bottom: 8px;"><strong>Constancias analizadas:</strong> ${correctas} de ${resumen.total}</p>
          ${resumen.conError > 0
            ? `<p style="margin-bottom: 0;"><strong>Con error:</strong> ${resumen.conError}. Revise el detalle en la tabla.</p>`
            : '<p style="margin-bottom: 0;">Revise los datos extraídos en la tabla antes de registrarlos.</p>'}
        </div>
      `,
      confirmButtonText: 'Aceptar',
      confirmButtonColor: '#1e3d2f'
    });
  }

  onProductoresRegistrados(productores: any[]): void {
    if (this.comunidadId && Number(this.comunidadId) > 0) {
      this.cargarProductoresAsociados();
      if (this.ineRepartoComponent) {
        this.ineRepartoComponent.cargarPadron();
      }
    }
  }


  refrescarEstadoCompletoComunidad(callback?: () => void) {
    if (!this.comunidadId || Number(this.comunidadId) <= 0) return;

    // 1. Recargar detalle completo de la comunidad para sincronizar acompañamiento y comité
    this._comunidadesService.detalle(this.comunidadId, true).subscribe({
      next: (resDet) => {
        if (resDet && resDet.status && resDet.value) {
          const com = resDet.value;
          this.comunidadData = com;
          this.formAcompanamiento.patchValue({
            iCveTecnico: com.iCveTecnico,
            iCveProductor_Presi_T: com.iCveProductor_Presi_T,
            iCveProductor_Presi_S: com.iCveProductor_Presi_S,
            iCveProductor_Secr_T: com.iCveProductor_Secr_T,
            iCveProductor_Secr_S: com.iCveProductor_Secr_S,
            iCveProductor_Teso_T: com.iCveProductor_Teso_T,
            iCveProductor_Teso_S: com.iCveProductor_Teso_S,
            iCveProductor_Voc1_T: com.iCveProductor_Voc1_T,
            iCveProductor_Voc1_S: com.iCveProductor_Voc1_S,
            iCveProductor_Voc2_T: com.iCveProductor_Voc2_T,
            iCveProductor_Voc2_S: com.iCveProductor_Voc2_S,
            iCveProductor_Guardian: com.iCveProductor_Guardian,
            iEstatusGuardian: com.iEstatusGuardian
          }, { emitEvent: false });
        }
      }
    });

    // 2. Recargar productores vinculados (actualiza listas y mapa) y re-auditar tarjeta
    this.cargarProductoresAsociados();
    this.consultarElegibilidadTarjeta(callback);
  }

  consultarElegibilidadTarjeta(callback?: () => void) {
    if (!this.comunidadId || Number(this.comunidadId) <= 0) return;
    this.cargandoElegibilidad = true;
    this._comunidadesService.validarElegibilidadTarjeta(this.comunidadId).subscribe({
      next: (res) => {
        this.cargandoElegibilidad = false;
        if (res && res.status && res.value) {
          this.elegibilidadTarjeta = res.value;

          // Sincronizar inmediatamente los titulares Presidente y Tesorero en el formulario principal
          // para reflejar los datos actualizados sin requerir refrescar la pantalla:
          const presiId = this.elegibilidadTarjeta.presidente?.iCveProductor;
          if (presiId && presiId > 0) {
            this.formAcompanamiento.get('iCveProductor_Presi_T')?.setValue(presiId, { emitEvent: false });
          }
          const tesoId = this.elegibilidadTarjeta.tesorero?.iCveProductor;
          if (tesoId && tesoId > 0) {
            this.formAcompanamiento.get('iCveProductor_Teso_T')?.setValue(tesoId, { emitEvent: false });
          }

          this.aplicarEvaluacionTarjetaAProductores();
        }
        if (callback) callback();
      },
      error: (err) => {
        this.cargandoElegibilidad = false;
        console.error('Error al consultar elegibilidad para tarjeta:', err);
        if (callback) callback();
      }
    });
  }

  abrirDialogComiteTitular(cargo: 'PRESIDENTE' | 'TESORERO') {
    // Abrir directamente el diálogo maestro de elegibilidad en la pestaña 2 (Comité Titular)
    this.abrirDialogElegibilidadTarjeta(1);
  }

  toggleFiltroSoloPendientesTarjeta() {
    this.filtroSoloPendientesTarjeta = !this.filtroSoloPendientesTarjeta;
    this.ejecutarFiltroCombinadoProductores();
  }

  abrirDialogElegibilidadTarjeta(pestañaInicial: number = 0) {
    if (!this.comunidadId || Number(this.comunidadId) <= 0) {
      this._utilidadService.mostrarAlerta('Debe guardar la comunidad antes de consultar la elegibilidad para tarjeta.', 'warning');
      return;
    }

    const rawForm = this.formIdentidad.getRawValue();

    this.dialog.open(RedabiElegibilidadTarjetaDialogComponent, {
      width: '95vw',
      maxWidth: '1250px',
      maxHeight: '92vh',
      disableClose: true,
      data: {
        iCveComunidad: this.comunidadId,
        cNombreComunidad: rawForm.cNombreComunidad,
        cClaveComunidad: rawForm.cClaveComunidad || this.identificadorComunidad,
        iTotalProductoresParticipantes: rawForm.iTotalProductoresParticipantes,
        listaProductores: this.listaProductores,
        pestañaInicial: pestañaInicial
      }
    }).afterClosed().subscribe((res) => {
      // 1. Reflejo inmediato de la auditoría y titulares retornados
      if (res && res.elegibilidad) {
        this.elegibilidadTarjeta = res.elegibilidad;
        const presiId = this.elegibilidadTarjeta.presidente?.iCveProductor;
        if (presiId && presiId > 0) {
          this.formAcompanamiento.get('iCveProductor_Presi_T')?.setValue(presiId, { emitEvent: false });
        }
        const tesoId = this.elegibilidadTarjeta.tesorero?.iCveProductor;
        if (tesoId && tesoId > 0) {
          this.formAcompanamiento.get('iCveProductor_Teso_T')?.setValue(tesoId, { emitEvent: false });
        }
        this.aplicarEvaluacionTarjetaAProductores();
      }
      // 2. Sincronización completa con el backend
      this.refrescarEstadoCompletoComunidad();
    });
  }

  volver(): void {
    this.router.navigate(['/pages/REDABI_ListaComunidades']);
  }
}
