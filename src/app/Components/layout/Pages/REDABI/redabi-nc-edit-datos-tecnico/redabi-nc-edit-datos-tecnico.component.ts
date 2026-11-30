import { Component, OnInit, OnDestroy, Inject, ViewChild, TemplateRef } from '@angular/core';
import { FormGroup, FormBuilder, Validators, FormControl } from '@angular/forms';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { lastValueFrom, firstValueFrom, ReplaySubject, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { CatEntidadFederativaDTO } from 'src/app/Interfaces/cat-entidad-federativa-dto';
import { CatMunicipioDTO } from 'src/app/Interfaces/cat-municipio-dto';
import { CatPerfilAcademicoDTO } from 'src/app/Interfaces/cat-perfil-academico-dto';
import { REDABICatCargoTecnicoDTO } from 'src/app/Interfaces/REDABI-cat-cargo-tecnico-dto';
import { REDABICatCategoriaCultivoDTO } from 'src/app/Interfaces/REDABI-cat-categoria-cultivo-dto';
import { REDABICatCultivoSistemaDTO } from 'src/app/Interfaces/REDABI-cat-cultivo-sistema-dto';
import { REDABICatGrupoIndigenaDTO } from 'src/app/Interfaces/REDABI-cat-grupo-indigena-dto';
import { REDABICatLenguaIndigenaDTO } from 'src/app/Interfaces/REDABI-cat-lengua-indigena-dto';
import { VDatosTecnicoDTO } from 'src/app/Interfaces/v-datos-tecnico-dto';
import { REDABITecnicoUbicacionAdicionalDTO } from 'src/app/Interfaces/redabi-tecnico-ubicacion-adicional-dto';
import { REDABICatUniversidadDTO } from 'src/app/Interfaces/REDABI-cat-universidad-dto';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { MIGService } from 'src/app/Services/mig.service';
import { TecnicosService } from 'src/app/Services/tecnicos.service';
import { CatalogosService } from 'src/app/Services/catalogos.service';
// import { ECASService } from 'src/app/Services/ecas.service'; // TODO: Crear servicio
import { UnidadesService } from 'src/app/Services/unidades.service';
import Swal from 'sweetalert2';
// import { ModalSeleccionECAComponent } from '../Modales/modal-seleccion-eca/modal-seleccion-eca.component'; // TODO: Crear modal
import { ActivatedRoute, Router } from '@angular/router';
import * as moment from 'moment';
import { MAT_DATE_FORMATS } from '@angular/material/core';
import { MY_DATE_FORMATS } from 'src/app/Reutilizable/date-format';
// import { AnalyticsService } from 'src/app/Services/analytics.service'; // TODO: Crear servicio

@Component({
  selector: 'app-redabi-nc-edit-datos-tecnico',
  templateUrl: './redabi-nc-edit-datos-tecnico.component.html',
  styleUrl: './redabi-nc-edit-datos-tecnico.component.css',
  providers: [
    { provide: MAT_DATE_FORMATS, useValue: MY_DATE_FORMATS }
  ],
  standalone: false
})
export class REDABINCEditDatosTecnicoComponent implements OnInit, OnDestroy {

  tecnicoForm: FormGroup;
  loading: boolean = false;
  curpValida: boolean = true;
  formEnviado: boolean = false;
  esPerfilPropio: boolean = false;
  puedeEditar: boolean = false;
  esAdmin: boolean = false;

  minDateIngreso: Date = new Date(2026, 5, 27);
  maxDateIngreso: Date = new Date();

  // Catalog lists
  lista_CatCargoTecnico: REDABICatCargoTecnicoDTO[] = [];
  lista_CatPuesto: any[] = [];
  lista_CatCategoriaCultivo: REDABICatCategoriaCultivoDTO[] = [];
  lista_CatCultivoSistema: REDABICatCultivoSistemaDTO[] = [];
  lista_CatEntidadFederativa: CatEntidadFederativaDTO[] = [];
  lista_CatMunicipio: CatMunicipioDTO[] = [];
  lista_CatPerfilAcademico: CatPerfilAcademicoDTO[] = [];
  // Filtered lists
  lista_CatCultivoSistemaFiltrados: REDABICatCultivoSistemaDTO[] = [];
  lista_CatMunicipioFiltrados: CatMunicipioDTO[] = [];

  listaGrupoIndigena: REDABICatGrupoIndigenaDTO[] = [];
  listaLenguaIndigena: REDABICatLenguaIndigenaDTO[] = [];

  // New catalogs
  lista_CatUniversidad: REDABICatUniversidadDTO[] = [];
  lista_CatUniversidadFiltrados: REDABICatUniversidadDTO[] = [];

  // New catalogs
  listaCatGradoAcademico: any[] = [];
  listaCatEstatusAcademico: any[] = [];
  listaEntidadesNacimiento: CatEntidadFederativaDTO[] = [];

  // Search filter controls
  public filterCtrlEntidadNacimiento: FormControl = new FormControl();
  public filterCtrlLenguaIndigena: FormControl = new FormControl();
  public filterCtrlGrupoIndigena: FormControl = new FormControl();
  public filterCtrlGradoAcademico: FormControl = new FormControl();
  public filterCtrlEstatusAcademico: FormControl = new FormControl();
  public filterCtrlPerfilAcademico: FormControl = new FormControl();
  public filterCtrlEntidadUniv: FormControl = new FormControl();
  public filterCtrlUniversidad: FormControl = new FormControl();
  public filterCtrlCargoTecnico: FormControl = new FormControl();
  public filterCtrlPuesto: FormControl = new FormControl();
  public filterCtrlCategoriaCultivo: FormControl = new FormControl();
  public filterCtrlCultivoSistema: FormControl = new FormControl();
  public filterCtrlEntidad: FormControl = new FormControl();
  public filterCtrlMunicipio: FormControl = new FormControl();

  // Filtered lists using ReplaySubject
  public filteredEntidadNacimiento: ReplaySubject<CatEntidadFederativaDTO[]> = new ReplaySubject<CatEntidadFederativaDTO[]>(1);
  public filteredLenguaIndigena: ReplaySubject<REDABICatLenguaIndigenaDTO[]> = new ReplaySubject<REDABICatLenguaIndigenaDTO[]>(1);
  public filteredGrupoIndigena: ReplaySubject<REDABICatGrupoIndigenaDTO[]> = new ReplaySubject<REDABICatGrupoIndigenaDTO[]>(1);
  public filteredGradoAcademico: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredEstatusAcademico: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredPerfilAcademico: ReplaySubject<CatPerfilAcademicoDTO[]> = new ReplaySubject<CatPerfilAcademicoDTO[]>(1);
  public filteredEntidadUniv: ReplaySubject<CatEntidadFederativaDTO[]> = new ReplaySubject<CatEntidadFederativaDTO[]>(1);
  public filteredUniversidad: ReplaySubject<REDABICatUniversidadDTO[]> = new ReplaySubject<REDABICatUniversidadDTO[]>(1);
  public filteredCargoTecnico: ReplaySubject<REDABICatCargoTecnicoDTO[]> = new ReplaySubject<REDABICatCargoTecnicoDTO[]>(1);
  public filteredPuesto: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredCategoriaCultivo: ReplaySubject<REDABICatCategoriaCultivoDTO[]> = new ReplaySubject<REDABICatCategoriaCultivoDTO[]>(1);
  public filteredCultivoSistema: ReplaySubject<REDABICatCultivoSistemaDTO[]> = new ReplaySubject<REDABICatCultivoSistemaDTO[]>(1);
  public filteredEntidad: ReplaySubject<CatEntidadFederativaDTO[]> = new ReplaySubject<CatEntidadFederativaDTO[]>(1);
  public filteredMunicipio: ReplaySubject<CatMunicipioDTO[]> = new ReplaySubject<CatMunicipioDTO[]>(1);

  protected _onDestroy = new Subject<void>();

  // Ubicaciones adicionales (Comunidades Milperas)
  ubicacionesAdicionales: REDABITecnicoUbicacionAdicionalDTO[] = [];
  comunidadForm: FormGroup;
  lista_CatMunicipioAdicionales: CatMunicipioDTO[] = [];
  puedeEditarMilperas: boolean = true;
  editandoUbicacion: REDABITecnicoUbicacionAdicionalDTO | null = null;

  @ViewChild('dialogComunidad') dialogComunidadTemplate!: TemplateRef<any>;
  dialogRefComunidad: MatDialogRef<any> | null = null;

  iCveTecnicoRecibido: number = 0;

  constructor(
    private fb: FormBuilder,
    private _utilidadService: UtilidadService,
    private _tecnicosService: TecnicosService,
    private _catalogosService: CatalogosService,
    // private _ecasService: ECASService, // TODO: Crear servicio
    @Inject(UnidadesService) private _unidadesService: UnidadesService,
    private _migService: MIGService,
    private dialog: MatDialog,
    private route: ActivatedRoute,
    private router: Router,
    // private analytics: AnalyticsService // TODO: Crear servicio


  ) { }


  async ngOnInit() {
    const rutaActual = this.router.url;

    // Verificar permisos de edición según el rol del usuario
    const sesion = this._utilidadService.obtenerSesionUsuarioStorage();
    this.esAdmin = sesion && [0, 6].includes(Number(sesion.iCveRol));
    this.puedeEditar = sesion && [0, 1, 6].includes(Number(sesion.iCveRol));

    // Obtener iCveTecnico del state de navegación
    const navigation = this.router.getCurrentNavigation();
    if (navigation?.extras?.state) {
      this.iCveTecnicoRecibido = navigation.extras.state['iCveTecnico'];
    } else {
      // Fallback: intentar obtener del state actual del router
      const state = history.state;
      if (state && state.iCveTecnico !== undefined) {
        this.iCveTecnicoRecibido = state.iCveTecnico;
      }
    }

    // Si no viene ID por state (posible acceso desde "Mis Datos"), 
    // intentar obtenerlo del usuario en sesión si es técnico.
    if (!this.iCveTecnicoRecibido || this.iCveTecnicoRecibido === 0) {
      if (sesion && sesion.iCveTecnico) {
        this.iCveTecnicoRecibido = sesion.iCveTecnico;
        this.esPerfilPropio = true;
      }
    }

    this.loading = true;
    await this.inicializarFormulario();
    this.setupFormListeners();

    if (this.iCveTecnicoRecibido > 0) {
      const esAdmin = sesion && [0, 6].includes(Number(sesion.iCveRol));

      if (!esAdmin || this.esPerfilPropio || (sesion && sesion.iCveTecnico > 0)) {
        this.tecnicoForm.get('cCURP')?.disable();
        this.tecnicoForm.get('cEmail')?.disable();
        this.tecnicoForm.get('iCveEntidadFederativa')?.disable();
        this.tecnicoForm.get('iCveTecnicoCargo')?.disable();
      }

      await this.cargarDatosTecnico();

      // Si el usuario no puede editar, deshabilitar todo el formulario
      if (!this.puedeEditar) {
        this.tecnicoForm.disable();
        this.comunidadForm.disable();
        this.puedeEditarMilperas = false;
      } else {
        // Si tiene permisos y es un técnico existente, permitir gestión de comunidades y edición de municipio
        this.puedeEditarMilperas = true;
        this.tecnicoForm.get('iCveMunicipio')?.enable();
      }
    } else {
        // Es un técnico nuevo (aún no guardado), tiene permisos para crear
        this.puedeEditar = true;
        this.puedeEditarMilperas = false;
    }
    this.loading = false;
  }

  async inicializarFormulario(): Promise<void> {
    // Verificar si el usuario es Admin Nacional (0) o Admin (6)
    const sesion = this._utilidadService.obtenerSesionUsuarioStorage();
    const esAdmin = sesion && [0, 6].includes(Number(sesion.iCveRol));
    
    this.tecnicoForm = this.fb.group({
      iCveTecnico: [0],
      cNombre: ['', [Validators.required, Validators.pattern(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/)]],
      cPrimerApellido: ['', [Validators.required, Validators.pattern(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/)]],
      cSegundoApellido: ['', [Validators.pattern(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/)]],
      cCURP: ['', [Validators.required, Validators.minLength(18), Validators.maxLength(18)]],
      cEmail: ['', [Validators.required, Validators.email]],
      cTelefono: ['', esAdmin ? [] : [Validators.required, Validators.pattern(/^\d{10}$/)]],
      iCvePuesto: [null],
      iCveUniversidad: [{ value: null, disabled: true }, esAdmin ? [] : Validators.required],
      iCveEntidadFederativa_Univ: [null, esAdmin ? [] : Validators.required],
      iCveEntidadFederativa: [null, esAdmin ? [] : Validators.required],
      iCveMunicipio: [null, esAdmin ? [] : Validators.required],
      cLocalidad: [''],
      cSedeLaboral: ['', esAdmin ? [] : Validators.required],
      iCveTecnicoCargo: [null, esAdmin ? [] : Validators.required],
      iCvePerfilAcademico: [null],
      iCveGradoAcademico: [null, esAdmin ? [] : Validators.required],
      iCveEstatusAcademico: [null, esAdmin ? [] : Validators.required],
      dFechaIngreso: [null, esAdmin ? [] : Validators.required],
      bHablaLenguaIndigena: [false],
      iCveLenguaIndigena: [null],
      iCveGrupoIndigena: [null],
      cVarianteLengua: [''],
      iCveEntidadFederativa_Nacimiento: [null, esAdmin ? [] : Validators.required],
      iCveUsuarioRegistro: [0],
      iCveUsuarioUltimaActualizacion: [0]
    });

    this.comunidadForm = this.fb.group({
      iCveEntidadFederativa: [{ value: null, disabled: true }],
      iCveMunicipio: [null, Validators.required],
      cLocalidad: [''],
      cNombreComunidadMilpera: ['', Validators.required],
      iNumeroProductores: [null, [Validators.min(1), Validators.max(120)]]
    });

    // Solo permitir edición de comunidades milperas si:
    // 1. El usuario tiene permisos de edición (puedeEditar)
    // 2. Estamos editando un técnico existente (no creando uno nuevo)
    this.puedeEditarMilperas = false; // Se actualizará después de verificar si hay un técnico existente

    try {
      const results = await Promise.allSettled([
        lastValueFrom(this._unidadesService.Leer_CatEntidadFederativa()),
        lastValueFrom(this._catalogosService.Leer_Lista_REDABI_CatCargoTecnico()),
        lastValueFrom(this._catalogosService.Leer_Lista_REDABI_CatEstatusAcademico()),
        lastValueFrom(this._migService.Leer_Cat_PerfilAcademico()),
        lastValueFrom(this._catalogosService.Leer_Lista_REDABI_CatLenguaIndigena()),
        lastValueFrom(this._catalogosService.Leer_Lista_REDABI_CatGrupoIndigena()),
        lastValueFrom(this._tecnicosService.REDABI_Leer_Lista_CatGradoAcademico()),
        lastValueFrom(this._tecnicosService.REDABI_Leer_Lista_CatEstatusAcademico()),
        Promise.resolve({ status: true, value: [] }), // Se cargan dinámicamente al seleccionar entidad federativa
        lastValueFrom(this._catalogosService.Leer_Lista_REDABI_CatPuesto(true))
      ]);

      const getValue = (idx: number) => {
        if (results[idx].status === 'fulfilled') {
          const val = (results[idx] as PromiseFulfilledResult<any>).value;
          return (val && val.value) ? val.value : [];
        }
        return [];
      };

      this.lista_CatEntidadFederativa = getValue(0);
      this.listaEntidadesNacimiento = getValue(0);
      this.lista_CatCargoTecnico = getValue(1);
      this.lista_CatCategoriaCultivo = getValue(2);
      this.lista_CatPerfilAcademico = getValue(3);
      this.listaLenguaIndigena = getValue(4);
      this.listaGrupoIndigena = getValue(5);
      this.listaCatGradoAcademico = getValue(6);
      this.listaCatEstatusAcademico = getValue(7);
      this.lista_CatUniversidad = getValue(8);
      this.lista_CatPuesto = getValue(9);

      // Initialize filtered lists
      this.filteredEntidadNacimiento.next(this.listaEntidadesNacimiento.slice());
      this.filteredLenguaIndigena.next(this.listaLenguaIndigena.slice());
      this.filteredGrupoIndigena.next(this.listaGrupoIndigena.slice());
      this.filteredGradoAcademico.next(this.listaCatGradoAcademico.slice());
      this.filteredEstatusAcademico.next(this.listaCatEstatusAcademico.slice());
      this.filteredPerfilAcademico.next(this.lista_CatPerfilAcademico.slice());
      this.filteredEntidadUniv.next(this.lista_CatEntidadFederativa.slice());
      this.filteredUniversidad.next(this.lista_CatUniversidad.slice());
      this.filteredCargoTecnico.next(this.lista_CatCargoTecnico.slice());
      this.filteredPuesto.next(this.lista_CatPuesto.slice());
      this.filteredCategoriaCultivo.next(this.lista_CatCategoriaCultivo.slice());
      this.filteredEntidad.next(this.lista_CatEntidadFederativa.slice());

      // Setup filter listeners
      this.setupFilterListeners();

    } catch (error) {
      this._utilidadService.mostrarAlerta('Error al cargar catálogos', 'error');
      console.error('Error loading catalogs:', error);
    }
  }

  async filtrarUniversidadesPorEstado(entidadId: number | null): Promise<void> {
    const universidadControl = this.tecnicoForm.get('iCveUniversidad');

    this.loading = true;
    try {
      // Si hay entidad, filtra por esa entidad. Si no hay, carga todas (idParaBuscar = undefined)
      const idParaBuscar = entidadId ? entidadId : undefined;
      const resp = await firstValueFrom(this._catalogosService.Leer_Lista_REDABI_CatUniversidad(idParaBuscar, true));
      if (resp.status) {
        this.lista_CatUniversidadFiltrados = resp.value || [];
        this.filteredUniversidad.next(this.lista_CatUniversidadFiltrados.slice());
        
        // Solo habilitar si el usuario tiene permisos de edición
        if (this.puedeEditar) {
          universidadControl?.enable();
        }

        // Reset university if not in filtered list
        const univId = universidadControl?.value;
        if (univId && !this.lista_CatUniversidadFiltrados.some(u => u.iCveUniversidad === univId)) {
          universidadControl?.reset();
        }
      }
    } catch (error) {
      console.error('Error al cargar universidades por estado:', error);
      this._utilidadService.mostrarAlerta('Error al cargar universidades', 'error');
    } finally {
      this.loading = false;
    }
  }

  private setupFilterListeners(): void {
    // Entidad Nacimiento filter
    this.filterCtrlEntidadNacimiento.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => {
        this.filterList(this.filterCtrlEntidadNacimiento, this.listaEntidadesNacimiento, this.filteredEntidadNacimiento, 'cDescEntidadFederativa');
      });

    // Lengua Indigena filter
    this.filterCtrlLenguaIndigena.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => {
        this.filterList(this.filterCtrlLenguaIndigena, this.listaLenguaIndigena, this.filteredLenguaIndigena, 'cDescLenguaIndigena');
      });

    // Grupo Indigena filter
    this.filterCtrlGrupoIndigena.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => {
        this.filterList(this.filterCtrlGrupoIndigena, this.listaGrupoIndigena, this.filteredGrupoIndigena, 'cDescGrupoIndigena');
      });

    // Grado Academico filter
    this.filterCtrlGradoAcademico.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => {
        this.filterList(this.filterCtrlGradoAcademico, this.listaCatGradoAcademico, this.filteredGradoAcademico, 'cDescGradoAcademico');
      });

    // Estatus Academico filter
    this.filterCtrlEstatusAcademico.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => {
        this.filterList(this.filterCtrlEstatusAcademico, this.listaCatEstatusAcademico, this.filteredEstatusAcademico, 'cDescEstatusAcademico');
      });

    // Perfil Academico filter
    this.filterCtrlPerfilAcademico.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => {
        this.filterList(this.filterCtrlPerfilAcademico, this.lista_CatPerfilAcademico, this.filteredPerfilAcademico, 'cDescPerfilAcademico');
      });

    // Entidad Univ filter
    this.filterCtrlEntidadUniv.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => {
        this.filterList(this.filterCtrlEntidadUniv, this.lista_CatEntidadFederativa, this.filteredEntidadUniv, 'cDescEntidadFederativa');
      });

    // Universidad filter
    this.filterCtrlUniversidad.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => {
        this.filterList(this.filterCtrlUniversidad, this.lista_CatUniversidadFiltrados, this.filteredUniversidad, 'cDescUniversidad');
      });

    // Cargo Tecnico filter
    this.filterCtrlCargoTecnico.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => {
        this.filterList(this.filterCtrlCargoTecnico, this.lista_CatCargoTecnico, this.filteredCargoTecnico, 'cDescCargoTecnico');
      });

    // Puesto filter
    this.filterCtrlPuesto.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => {
        this.filterList(this.filterCtrlPuesto, this.lista_CatPuesto, this.filteredPuesto, 'cDescPuesto');
      });

    // Categoria Cultivo filter
    this.filterCtrlCategoriaCultivo.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => {
        this.filterList(this.filterCtrlCategoriaCultivo, this.lista_CatCategoriaCultivo, this.filteredCategoriaCultivo, 'cDescCategoriaCultivo');
      });

    // Cultivo Sistema filter
    this.filterCtrlCultivoSistema.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => {
        this.filterList(this.filterCtrlCultivoSistema, this.lista_CatCultivoSistemaFiltrados, this.filteredCultivoSistema, 'cDescCultivoSistema');
      });

    // Entidad filter
    this.filterCtrlEntidad.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => {
        this.filterList(this.filterCtrlEntidad, this.lista_CatEntidadFederativa, this.filteredEntidad, 'cDescEntidadFederativa');
      });

    // Municipio filter
    this.filterCtrlMunicipio.valueChanges
      .pipe(takeUntil(this._onDestroy))
      .subscribe(() => {
        this.filterList(this.filterCtrlMunicipio, this.lista_CatMunicipioFiltrados, this.filteredMunicipio, 'cDescMunicipio');
      });
  }

  private filterList(filterCtrl: FormControl, sourceList: any[], filteredList: ReplaySubject<any[]>, propertyName: string): void {
    if (!sourceList) {
      return;
    }

    let search = filterCtrl.value;
    if (!search) {
      filteredList.next(sourceList.slice());
      return;
    }

    // Normalize search string: lowercase and remove accents
    search = this.normalizeString(search);

    filteredList.next(
      sourceList.filter(item => {
        const value = item[propertyName];
        if (!value) return false;

        // Normalize item value for comparison
        const normalizedValue = this.normalizeString(value);
        return normalizedValue.indexOf(search) > -1;
      })
    );
  }

  private normalizeString(str: string): string {
    if (!str) return '';
    return str
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, ''); // Remove diacritics/accents
  }

  private setupFormListeners(): void {
    // CURP validation listener
    this.tecnicoForm.get('cCURP')?.valueChanges.subscribe(curp => {
      if (curp && curp.length === 18) {
        const resVal = this._utilidadService.validarCURPCompleta(curp);
        this.curpValida = resVal.valido;
        if (!resVal.valido) {
          this._utilidadService.mostrarAlerta(resVal.mensaje, 'error');
        } else if (resVal.esAdvertencia) {
          this._utilidadService.mostrarAlerta(resVal.mensaje, 'warning');
        }
      } else {
        this.curpValida = false;
      }
    });

    // State change
    this.tecnicoForm.get('iCveEntidadFederativa')?.valueChanges.subscribe(async (val) => {
      await this.cargarMunicipiosPorEstado();
      // Update default for secondary locations
      if (!this.comunidadForm.get('iCveEntidadFederativa')?.value) {
        this.comunidadForm.get('iCveEntidadFederativa')?.setValue(val);
      }
      // Autofill Estado de la Universidad para que cargue la lista automáticamente
      if (val && !this.tecnicoForm.get('iCveEntidadFederativa_Univ')?.value) {
        this.tecnicoForm.get('iCveEntidadFederativa_Univ')?.setValue(val);
      }
      await this.onEntidadAdicionalChange(val);
    });

    // University State change
    this.tecnicoForm.get('iCveEntidadFederativa_Univ')?.valueChanges.subscribe(async (entidadId) => {
      await this.filtrarUniversidadesPorEstado(entidadId);
    });
  }



  async cargarDatosTecnico(): Promise<void> {
    try {
      if (!this.iCveTecnicoRecibido || this.iCveTecnicoRecibido <= 0 || (this.iCveTecnicoRecibido as any) === 'null') {
        console.warn('⚠️ No hay iCveTecnicoRecibido válido para cargar');
        return;
      }

      const respuesta = await firstValueFrom(
        this._tecnicosService.Leer_V_DatosTecnico(this.iCveTecnicoRecibido)
      );

      if (!respuesta || !respuesta.status || !respuesta.value) {
        this._utilidadService.mostrarAlerta(
          respuesta?.msg || 'No se encontró la información del técnico',
          'error'
        );
        return;
      }

      const datosTecnico: VDatosTecnicoDTO = respuesta.value;

      // Conversión segura de fechas
      if (datosTecnico.dFechaIngreso) datosTecnico.dFechaIngreso = new Date(datosTecnico.dFechaIngreso);
      if (datosTecnico.dFechaRegistro) datosTecnico.dFechaRegistro = new Date(datosTecnico.dFechaRegistro);
      if (datosTecnico.dFechaUltimaActualizacion) datosTecnico.dFechaUltimaActualizacion = new Date(datosTecnico.dFechaUltimaActualizacion);

      // Desactivar temporalmente los listeners para evitar disparos en cascada descontrolados
      // al parchar valores iniciales
      this.tecnicoForm.patchValue(datosTecnico);
      this.curpValida = this._utilidadService.validarCURPCompleta(datosTecnico.cCURP || '').valido;

      // Cargar dependencias de forma secuencial y controlada
      if (datosTecnico.iCveEntidadFederativa) {
        await this.cargarMunicipiosPorEstado();
        this.tecnicoForm.get('iCveMunicipio')?.setValue(datosTecnico.iCveMunicipio);
        if (this.puedeEditar) {
          this.tecnicoForm.get('iCveMunicipio')?.enable();
        }
      }

      if (datosTecnico.iCveEntidadFederativa_Univ || datosTecnico.iCveUniversidad) {
        await this.filtrarUniversidadesPorEstado(datosTecnico.iCveEntidadFederativa_Univ || null);
        this.tecnicoForm.get('iCveUniversidad')?.setValue(datosTecnico.iCveUniversidad);
      }

      await this.cargarUbicacionesAdicionales();

    } catch (error) {
      console.error('Error loading technician data:', error);
      this._utilidadService.mostrarAlerta('Error al cargar datos del técnico', 'error');
    }
  }

  async cargarUbicacionesAdicionales() {
    if (this.iCveTecnicoRecibido > 0) {
      try {
        const resp = await firstValueFrom(this._tecnicosService.REDABI_Leer_Lista_UbicacionesAdicionales(this.iCveTecnicoRecibido));
        if (resp.status) {
          this.ubicacionesAdicionales = resp.value;
        }
      } catch (e) { console.error(e); }
    }
  }

  abrirModalNuevaComunidad() {
    this.resetNuevaUbicacion();
    if (this.dialogComunidadTemplate) {
      this.dialogRefComunidad = this.dialog.open(this.dialogComunidadTemplate, {
        width: '640px',
        maxWidth: '95vw',
        disableClose: true,
        panelClass: 'custom-dialog-container'
      });
    }
  }

  cerrarModalComunidad() {
    if (this.dialogRefComunidad) {
      this.dialogRefComunidad.close();
      this.dialogRefComunidad = null;
    }
    this.resetNuevaUbicacion();
  }

  async agregarUbicacionAdicional() {
    if (this.comunidadForm.invalid) {
      this._utilidadService.mostrarAlerta('Por favor complete los datos de la comunidad correctamente', 'warning');
      return;
    }

    const formValues = this.comunidadForm.getRawValue();

    // Check if name already exists in local list (excluyendo la que estamos editando)
    const nombreDuplicado = this.ubicacionesAdicionales.some(u => 
      u.cNombreComunidadMilpera?.toLowerCase() === formValues.cNombreComunidadMilpera.toLowerCase() &&
      (!this.editandoUbicacion || u.iCveTecnicoUbicacion !== this.editandoUbicacion.iCveTecnicoUbicacion)
    );
    
    if (nombreDuplicado) {
      this._utilidadService.mostrarAlerta('El nombre de la comunidad milpera ya está registrado para este técnico', 'warning');
      return;
    }

    if (this.iCveTecnicoRecibido <= 0) {
      this._utilidadService.mostrarAlerta('Primero debe guardar el registro del técnico antes de gestionar comunidades milperas', 'info');
      return;
    }

    this.loading = true;
    try {
      const item: REDABITecnicoUbicacionAdicionalDTO = {
        iCveTecnicoUbicacion: this.editandoUbicacion?.iCveTecnicoUbicacion || 0,
        iCveTecnico: this.iCveTecnicoRecibido,
        iCveEntidadFederativa: formValues.iCveEntidadFederativa,
        iCveMunicipio: formValues.iCveMunicipio,
        cLocalidad: formValues.cLocalidad,
        cNombreComunidadMilpera: formValues.cNombreComunidadMilpera,
        iNumeroProductores: formValues.iNumeroProductores,
        bActivo: true,
        iCveUsuario: this._utilidadService.obtenerSesionUsuarioStorage().iCveUsuario
      };

      const resp = await firstValueFrom(this._tecnicosService.REDABI_Upsert_UbicacionAdicional(item));
      if (resp.status) {
        const mensaje = this.editandoUbicacion ? 'Comunidad milpera actualizada correctamente' : 'Comunidad milpera añadida correctamente';
        this._utilidadService.mostrarAlerta(mensaje, 'success');
        this.cerrarModalComunidad();
        await this.cargarUbicacionesAdicionales();
      }
    } catch (error: any) {
      console.error(error);
      this._utilidadService.mostrarAlerta(error.error?.msg || 'Error al guardar la comunidad', 'error');
    } finally {
      this.loading = false;
    }
  }

  async editarUbicacionAdicional(ubicacion: REDABITecnicoUbicacionAdicionalDTO) {
    this.editandoUbicacion = ubicacion;
    
    // Cargar municipios del estado de la ubicación
    if (ubicacion.iCveEntidadFederativa) {
      await this.onEntidadAdicionalChange(ubicacion.iCveEntidadFederativa);
    }
    
    // Establecer valores en el formulario
    this.comunidadForm.patchValue({
      iCveEntidadFederativa: ubicacion.iCveEntidadFederativa,
      iCveMunicipio: ubicacion.iCveMunicipio,
      cLocalidad: ubicacion.cLocalidad || '',
      cNombreComunidadMilpera: ubicacion.cNombreComunidadMilpera,
      iNumeroProductores: ubicacion.iNumeroProductores
    });

    if (this.dialogComunidadTemplate) {
      this.dialogRefComunidad = this.dialog.open(this.dialogComunidadTemplate, {
        width: '640px',
        maxWidth: '95vw',
        disableClose: true,
        panelClass: 'custom-dialog-container'
      });
    }
  }

  cancelarEdicionUbicacion() {
    this.cerrarModalComunidad();
  }

  resetNuevaUbicacion() {
    this.editandoUbicacion = null;
    const currentEntidad = this.tecnicoForm.get('iCveEntidadFederativa')?.value;
    this.comunidadForm.reset({
      iCveEntidadFederativa: currentEntidad,
      iCveMunicipio: null,
      cLocalidad: '',
      cNombreComunidadMilpera: '',
      iNumeroProductores: null
    });
    if (currentEntidad) {
      this.onEntidadAdicionalChange(currentEntidad);
    } else {
      this.lista_CatMunicipioAdicionales = [];
    }
  }

  async eliminarUbicacionAdicional(id: number) {
    const result = await Swal.fire({
      title: '¿Esta seguro que quiere eliminar la comunidad milpera?',
      text: 'Esta acción no se puede deshacer',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    });

    if (result.isConfirmed) {
      this.loading = true;
      try {
        const resp = await firstValueFrom(this._tecnicosService.REDABI_Eliminar_UbicacionAdicional(id));
        if (resp.status) {
          this._utilidadService.mostrarAlerta('Ubicación eliminada', 'success');
          await this.cargarUbicacionesAdicionales();
        }
      } catch (e) {
        console.error(e);
      } finally {
        this.loading = false;
      }
    }
  }

  async onEntidadAdicionalChange(entidadId: number) {
    if (!entidadId) {
      this.lista_CatMunicipioAdicionales = [];
      return;
    }
    const resp = await firstValueFrom(this._unidadesService.Leer_CatMunicipios(entidadId));
    if (resp.status) {
      this.lista_CatMunicipioAdicionales = resp.value;
    }
  }


  async cargarMunicipiosPorEstado(): Promise<void> {
    const estadoId = this.tecnicoForm.get('iCveEntidadFederativa')?.value;
    const municipioControl = this.tecnicoForm.get('iCveMunicipio');

    if (!estadoId) {
      this.lista_CatMunicipioFiltrados = [];
      municipioControl?.reset();
      municipioControl?.disable();
      return;
    }

    this.loading = true;

    try {


      const municipios = await firstValueFrom(this._unidadesService.Leer_CatMunicipios(estadoId));


      this.lista_CatMunicipio = municipios.value;
      this.lista_CatMunicipioFiltrados = this.lista_CatMunicipio;
      this.filteredMunicipio.next(this.lista_CatMunicipioFiltrados.slice());
      
      // Solo habilitar si el usuario tiene permisos de edición
      if (this.puedeEditar) {
        municipioControl?.enable();
      }

      // Check if current municipality belongs to the new state
      const municipioActual = municipioControl?.value;
      if (municipioActual && !this.lista_CatMunicipioFiltrados.some(m => m.iCveMunicipio === municipioActual)) {
        municipioControl?.reset();
      }
    } catch (error) {
      this._utilidadService.mostrarAlerta('Error al cargar municipios', 'error');
      console.error('Error loading municipalities:', error);
    } finally {
      this.loading = false;
    }
  }

  async cargarCultivosPorCategoria(): Promise<void> {
    const categoriaId = this.tecnicoForm.get('iCveCategoriaCultivo')?.value;
    const cultivoControl = this.tecnicoForm.get('iCveCultivoSistema');

    if (!categoriaId) {
      this.lista_CatCultivoSistemaFiltrados = [];
      cultivoControl?.reset();
      cultivoControl?.disable();
      return;
    }

    this.loading = true;

    try {


      const cultivos = await firstValueFrom(this._catalogosService.Leer_Lista_REDABI_CatCultivoSistema(categoriaId));


      this.lista_CatCultivoSistema = cultivos.value;
      this.lista_CatCultivoSistemaFiltrados = this.lista_CatCultivoSistema;
      this.filteredCultivoSistema.next(this.lista_CatCultivoSistemaFiltrados.slice());
      
      // Solo habilitar si el usuario tiene permisos de edición
      if (this.puedeEditar) {
        cultivoControl?.enable();
      }

      // Check if current municipality belongs to the new state
      const cultivoActual = cultivoControl?.value;
      if (cultivoActual && !this.lista_CatCultivoSistemaFiltrados.some(m => m.iCveCultivoSistema === cultivoActual)) {
        cultivoControl?.reset();
      }
    } catch (error) {
      this._utilidadService.mostrarAlerta('Error al cargar cultivos', 'error');
      console.error('Error loading cultivos:', error);
    } finally {
      this.loading = false;
    }
  }



  marcarCamposComoTouched(): void {
    this.tecnicoForm.markAllAsTouched();

    if (this.tecnicoForm.invalid) {
      this.MostrarAlertaErrores()
    }
  }
  async MostrarAlertaErrores() {
    const result = await Swal.fire({
      title: 'Errores',
      text: 'No se puede continuar con el guardado porque presenta errores. Verifique los campos marcados en rojo.',
      icon: 'error',
      showCancelButton: true,
      showConfirmButton: false,
      cancelButtonColor: '#d33',
      cancelButtonText: 'Cerrar',
    });

    // Aquí puedes hacer algo después de que el usuario cierre la alerta si es necesario
  }


  async guardarDatos(): Promise<void> {
    this.formEnviado = true;
    this.marcarCamposComoTouched();

    if (this.tecnicoForm.invalid) {
      this._utilidadService.mostrarAlerta('Por favor complete todos los campos requeridos', 'warning');
      return;
    }

    const curp = this.tecnicoForm.getRawValue().cCURP || '';
    const resVal = this._utilidadService.validarCURPCompleta(curp);
    if (!resVal.valido) {
      this._utilidadService.mostrarAlerta(resVal.mensaje, 'error');
      return;
    }
    if (resVal.esAdvertencia) {
      this._utilidadService.mostrarAlerta(resVal.mensaje, 'warning');
    }

    this.loading = true;

    try {

      //console.log(this.tecnicoForm.value)

      let datosGuardadoTecnico: VDatosTecnicoDTO = this.tecnicoForm.getRawValue(); // Usar getRawValue para incluir deshabilitados
      let usuario = this._utilidadService.obtenerSesionUsuarioStorage();
      datosGuardadoTecnico.iCveUsuarioUltimaActualizacion = usuario.iCveUsuario;
      
      // Para nuevos técnicos, también establecer el usuario de registro
      if (this.iCveTecnicoRecibido === 0) {
        datosGuardadoTecnico.iCveUsuarioRegistro = usuario.iCveUsuario;
      }

      const observable = this.iCveTecnicoRecibido > 0
        ? this._tecnicosService.REDABI_Editar_V_DatosTecnico(datosGuardadoTecnico)
        : this._tecnicosService.REDABI_ADD_V_DatosTecnico(datosGuardadoTecnico);

      observable.subscribe({
        next: async (data: any) => {
          if (data.status) {
            this._utilidadService.mostrarAlerta(
              this.iCveTecnicoRecibido > 0 ? 'Registro actualizado correctamente' : 'Técnico registrado correctamente',
              'success'
            );
            
            // Si es un nuevo técnico, actualizar el ID recibido
            if (this.iCveTecnicoRecibido === 0 && data.value) {
              this.iCveTecnicoRecibido = data.value;
              // Habilitar la gestión de comunidades milperas ahora que el técnico está guardado
              // if (this.puedeEditar) {
              //   this.puedeEditarMilperas = true;
              // }
            }
            
            // Refrescar los datos en lugar de redirigir
            this.formEnviado = false;
            await this.cargarDatosTecnico();
          } else {
            this._utilidadService.mostrarAlerta(data.msg || 'No se pudo procesar el registro', 'error');
          }
        },
        error: (e) => {
          this._utilidadService.mostrarAlerta(e.error?.msg || 'Error en el servidor', 'error');
        }
      });

    } catch (error) {
      this._utilidadService.mostrarAlerta('Error al guardar los datos', 'error');
      console.error('Error saving data:', error);
    } finally {
      this.loading = false;
    }
  }

  async cancelarEdicion(): Promise<void> {
    const result = await Swal.fire({
      title: 'Cancelación',
      text: '¿Está seguro que desea cancelar? Los cambios no guardados se perderán.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Continuar editando',
      cancelButtonText: 'Sí, cancelar',
    });

    if (result.dismiss === Swal.DismissReason.cancel) {
      if (this.esPerfilPropio) {
        this.router.navigate(['/pages/Inicio']);
      } else {
        this.router.navigate(['/pages/REDABI_ListaTecnicos']);
      }
    }
  }
  ngOnDestroy(): void {
    this._onDestroy.next();
    this._onDestroy.complete();
  }
}