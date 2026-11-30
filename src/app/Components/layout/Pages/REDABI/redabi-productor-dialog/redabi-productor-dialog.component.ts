import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, FormControl } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ProductorService } from 'src/app/Services/productor.service';
import { ComunidadesService } from 'src/app/Services/comunidades.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { HttpClient } from '@angular/common/http';
import { EdicionRevision, RevisionService } from 'src/app/Services/revision.service';
import { saveAs } from 'file-saver';
import { ResponseApi } from 'src/app/Interfaces/response-api';
import Swal from 'sweetalert2';
import * as L from 'leaflet';
import { Observable, forkJoin, of, ReplaySubject, Subject, take } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, takeUntil } from 'rxjs/operators';
import { DateAdapter, MAT_DATE_FORMATS } from '@angular/material/core';
import { MY_DATE_FORMATS } from 'src/app/Reutilizable/date-format';

@Component({
  selector: 'app-redabi-productor-dialog',
  templateUrl: './redabi-productor-dialog.component.html',
  styleUrls: ['./redabi-productor-dialog.component.css'],
  standalone: false,
  providers: [
    { provide: MAT_DATE_FORMATS, useValue: MY_DATE_FORMATS }
  ]
})
export class RedabiProductorDialogComponent implements OnInit {
  formIdentificacion: FormGroup;
  formDomicilio: FormGroup;
  formProgramas: FormGroup;

  dFechaSolicitud: Date | null = null;
  dFechaCarta: Date | null = null;

  listaComunidades: any[] = [];
  listaEntidades: any[] = [];
  listaMunicipios: any[] = [];
  listaLocalidades: any[] = [];
  listaPueblos: any[] = [];
  listaLenguas: any[] = [];
  listaParcelas: any[] = [];

  // Catálogos adicionales para Parcelas
  listaRegimenes: any[] = [];
  listaPosesion: any[] = [];
  listaInstrumentosAcreditaPosesion: any[] = [];
  listaEstadosTerreno: any[] = [];
  listaTiposCultivo: any[] = [];
  listaTopoforma: any[] = [];
  listaTiposSuelo: any[] = [];
  listaCiclos: any[] = [];
  listaSistemas: any[] = [];
  listaHabitos: any[] = [];
  listaColorCalabaza: any[] = [];
  listaRazaCalabaza: any[] = [];
  listaOtrosCultivos: any[] = [];
  listaPersonasDependen: any[] = [];
  listaMesesProduccion: any[] = [];
  listaRazasMaiz: any[] = [];

  cargando = false;
  subiendoDocumento = false;
  idUsuario = 0;
  generoCalculado = '';
  comunidadBloqueada = false;

  onEstadoSubiendoChange(subiendo: boolean) {
    this.subiendoDocumento = subiendo;
    if (this.dialogoReferencia) {
      this.dialogoReferencia.disableClose = subiendo;
    }
  }
  nombreComunidadActual = '';
  curpValida: boolean = false;
  mostrarcultivos: boolean = true;
  // Bandera para alternar validación al guardar:
  // false = Modo Flexible (solo mínimos obligatorios para registrar/editar productor y parcela)
  // true = Modo Estricto (exige todos los campos agronómicos y técnicos)
  public modoEstricto: boolean = false;
  public filteredEntidades: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);

  // Filter controls
  public filterCtrlComunidad: FormControl = new FormControl();
  public filterCtrlPueblo: FormControl = new FormControl();
  public filterCtrlLengua: FormControl = new FormControl();
  public filterCtrlEntidad: FormControl = new FormControl();
  public filterCtrlMunicipio: FormControl = new FormControl();
  public filterCtrlLocalidad: FormControl = new FormControl();
  public filterCtrlPosesion: FormControl = new FormControl();
  public filterCtrlInstrumentosAcreditaPosesion: FormControl = new FormControl();
  public filterCtrlTopoforma: FormControl = new FormControl();
  public filterCtrlTipoSuelo: FormControl = new FormControl();
  public filterCtrlRegimenHidrico: FormControl = new FormControl();
  public filterCtrlCiclo: FormControl = new FormControl();
  public filterCtrlSistema: FormControl = new FormControl();
  public filterCtrlHabito: FormControl = new FormControl();
  public filterCtrlColorCalabaza: FormControl = new FormControl();
  public filterCtrlRazaCalabaza: FormControl = new FormControl();
  public filterCtrlOtrosCultivos: FormControl = new FormControl();
  public filterCtrlPersonasDependen: FormControl = new FormControl();
  public filterCtrlMesesProduccion: FormControl = new FormControl();
  public filterCtrlRazaMaiz: FormControl = new FormControl();

  // Filtered lists
  public filteredComunidades: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredPueblos: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredLenguas: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredMunicipios: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredLocalidades: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredPosesion: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredInstrumentosAcreditaPosesion: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredTopoforma: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredTiposSuelo: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredRegimenes: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredEstadosTerreno: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredTiposCultivo: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredCiclos: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredSistemas: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredHabitos: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredColorCalabaza: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredRazaCalabaza: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredOtrosCultivos: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredPersonasDependen: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredMesesProduccion: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredRazasMaiz: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);

  // Mapa Modal Integrado para Parcela
  mostrarMapaModal = false;
  textoBusquedaDireccion = '';
  private mapaGrandeModal!: L.Map;
  private marcadorGrandeModal!: L.Marker;
  parcelaSeleccionadaParaMapa: any = null;
  parcelaSelectedIndex: number = -1;
  listaResultadosBusqueda: any[] = [];

  private nextParcelaUid = 0;
  mapasMiniaturas: { [key: number]: L.Map } = {};
  marcadoresMiniaturas: { [key: number]: L.Marker } = {};
  private coordsSubjects: { [key: number]: Subject<{ lat: number, lon: number }> } = {};

  protected _onDestroy = new Subject<void>();

  get productorIdLocal(): number {
    return this.data && this.data.productor ? this.data.productor.iCveProductor : 0;
  }

  get curpLocal(): string {
    return this.data && this.data.productor ? this.data.productor.cCURP : '';
  }

  get numeroIdentificacion(): number | null {
    return this.formIdentificacion.get('cNumIdentificacion')?.value || null;
  }

  get fechaIngresoPrograma(): Date | null {
    //convertir a tipo Date si es string
    if (typeof this.formIdentificacion.get('dFechaIngreso')?.value === 'string') {
      return new Date(this.formIdentificacion.get('dFechaIngreso')?.value);
    }
    return this.formIdentificacion.get('dFechaIngreso')?.value || null;
  }

  get domicilio(): string | null {
    return this.formDomicilio.get('cDomicilio')?.value || null;
  }

  get numeroDomicilio(): string | null {
    return this.formDomicilio.get('cNumero')?.value || null;
  }

  get codigoPostal(): string | null {
    return this.formDomicilio.get('iCP')?.value || null;
  }



  constructor(
    private dialogoReferencia: MatDialogRef<RedabiProductorDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private fb: FormBuilder,
    private _utilidadService: UtilidadService,
    private _productorService: ProductorService,
    private _comunidadesService: ComunidadesService,
    private _unidadesService: UnidadesService,
    private _catalogosService: CatalogosService,
    private http: HttpClient,
    private _revisionService: RevisionService
  ) {
    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    this.idUsuario = usuario.iCveUsuario;
    const entTecnico = usuario && usuario.iCveEntidadFederativa ? Number(usuario.iCveEntidadFederativa) : null;

    this.formIdentificacion = this.fb.group({
      cCURP: ['', [Validators.required, Validators.minLength(18), Validators.maxLength(18)]],
      cNombre: ['', Validators.required],
      cPrimerApellido: ['', Validators.required],
      cSegundoApellido: [''],
      iCveSexo: [null],
      iCveComunidad: [null, Validators.required],
      dFechaIngreso: [null, Validators.required],
      bPuebloIndigena: [false],
      iCvePuebloIndigena: [null],
      bHablaLengua: [false],
      iCveLenguaIndigena: [null],
      bDatosVerificados: [false],
      cNumIdentificacion: [''],
    }, { validators: this.validarFechaIngresoConComunidad.bind(this) });

    this.formDomicilio = this.fb.group({
      iCveEntidadFederativa: [entTecnico, Validators.required],
      iCveMunicipio: [null, Validators.required],
      cLocalidad: ['', Validators.required],
      cClaveGeo: [{ value: '', disabled: true }],
      cTelefonoMovil: ['', [Validators.pattern(/^\d{10}$/)]],
      cEmail: ['', [Validators.email]],
      cDomicilio: [''],
      cNumero: [''],
      iCP: [null, [Validators.pattern(/^\d{5}$/)]]
    });

    if (entTecnico) {
      this.formDomicilio.get('iCveEntidadFederativa')?.disable();
    }

    this.formProgramas = this.fb.group({
      bFertilizantes: [false],
      bProduccion: [false],
      bEstatal: [false],
      bCredito: [false],
      bSemilla: [false],
      bOtros: [false],
      cDescripcionOtro: ['']
    });

    // Si viene la comunidad pre-seleccionada o productor en la data
    const cveComData = this.data ? (this.data.iCveComunidad || (this.data.productor ? this.data.productor.iCveComunidad : null)) : null;
    if (cveComData) {
      this.formIdentificacion.patchValue({ iCveComunidad: cveComData });
      this.formIdentificacion.get('iCveComunidad')?.disable();
      this.comunidadBloqueada = true;
      if (this.data && this.data.cNombreComunidad) {
        this.nombreComunidadActual = this.data.cNombreComunidad;
      }
    }

    if (this.data && typeof this.data.modoEstricto === 'boolean') {
      this.modoEstricto = this.data.modoEstricto;
    }
  }

  ngOnDestroy(): void {
    if (this.mapasMiniaturas) {
      Object.keys(this.mapasMiniaturas).forEach(k => {
        try { this.mapasMiniaturas[Number(k)]?.remove(); } catch (e) {}
      });
      this.mapasMiniaturas = {};
    }
    if (this.mapaGrandeModal) {
      try { this.mapaGrandeModal.remove(); } catch (e) {}
    }
    if (this.coordsSubjects) {
      Object.keys(this.coordsSubjects).forEach(k => {
        try { this.coordsSubjects[Number(k)]?.complete(); } catch (e) {}
      });
      this.coordsSubjects = {};
    }
    this._onDestroy.next();
    this._onDestroy.complete();
  }

  // Primera revisión: los datos de presidente y tesorero se bloquean salvo lo observado.
  bDatosBloqueadosRevision: boolean = false;

  cargarEdicionRevision() {
    const idComunidad = Number(this.formIdentificacion?.get('iCveComunidad')?.value) || 0;
    const idProductor = Number(this.productorIdLocal) || 0;
    if (!idComunidad || !idProductor) return;
    this._revisionService.EdicionPermitida(idComunidad).subscribe({
      next: (res) => {
        if (!res || !res.status) return;
        const edicion = new EdicionRevision(res.value || []);
        this.bDatosBloqueadosRevision = edicion.enRevision && !edicion.puede('PRODUCTOR_DATOS', idProductor);
      }
    });
  }

  ngOnInit(): void {
    this.cargarEdicionRevision();
    this.cargarComunidades();
    this.cargarEntidades();
    this.cargarPueblos();
    this.cargarLenguas();

    // Catálogos adicionales para Parcelas
    this.cargarRegimenes();
    this.cargarPosesiones();
    this.cargarInstrumentosAcreditaPosesion();
    this.cargarEstadosTerreno();
    this.cargarTipoCultivo();
    this.cargarTopoformas();
    this.cargarTiposSuelo();
    this.cargarCiclos();
    //this.cargarSistemas();
    this.cargarHabitos();
    this.cargarColorCalabaza();
    this.setupFilterListeners();
    this.setupConditionalValidators();

    this.formIdentificacion.get('bPuebloIndigena')?.valueChanges.subscribe(val => {
      if (!val && this.formIdentificacion.get('bPuebloIndigena')?.dirty) {
        this.formIdentificacion.patchValue({ iCvePuebloIndigena: null });
      }
    });

    this.formIdentificacion.get('bHablaLengua')?.valueChanges.subscribe(val => {
      if (!val && this.formIdentificacion.get('bHablaLengua')?.dirty) {
        this.formIdentificacion.patchValue({ iCveLenguaIndigena: null });
      }
    });

    this.formProgramas.get('bOtros')?.valueChanges.subscribe(val => {
      if (!val) this.formProgramas.patchValue({ cDescripcionOtro: '' });
    });

    // Listeners para CURP
    this.formIdentificacion.get('cCURP')?.valueChanges.subscribe(val => {
      if (val && val.length === 18) {
        const resVal = this._utilidadService.validarCURPCompleta(val);
        this.curpValida = resVal.valido;
        if (!resVal.valido) {
          this.generoCalculado = '';
          this.formIdentificacion.patchValue({ iCveSexo: null }, { emitEvent: false });
          this._utilidadService.mostrarAlerta(resVal.mensaje, 'error');
        } else {
          this.calcularGenero(val);
          if (resVal.esAdvertencia) {
            this._utilidadService.mostrarAlerta(resVal.mensaje, 'warning');
          }
        }
      } else {
        this.curpValida = false;
        this.generoCalculado = '';
        this.formIdentificacion.patchValue({ iCveSexo: null }, { emitEvent: false });
      }
    });

    // Listeners para domicilio encadenado
    this.formDomicilio.get('iCveEntidadFederativa')?.valueChanges.subscribe(val => {
      if (this.formDomicilio.get('iCveEntidadFederativa')?.dirty) {
        this.listaMunicipios = [];
        this.filteredMunicipios.next([]);
        this.formDomicilio.patchValue({ iCveMunicipio: null, cClaveGeo: '' });
      }
      if (val) {
        this.cargarMunicipios(val);
        const numVal = Number(val);
        if (this.listaParcelas && this.listaParcelas.length > 0) {
          this.listaParcelas.forEach(parc => {
            if (parc.iCveEntidadFederativa !== numVal) {
              parc.iCveEntidadFederativa = numVal;
              this.cargarMunicipiosParcela(parc);
            }
          });
        }
      }
    });

    this.formDomicilio.get('iCveMunicipio')?.valueChanges.subscribe(val => {
      const ent = this.formDomicilio.getRawValue().iCveEntidadFederativa;
      if (ent && val) {
        this.cargarLocalidades(ent, val);
      }
    });

    this.formIdentificacion.get('iCveComunidad')?.valueChanges.subscribe(val => {
      if (val && this.listaComunidades.length > 0) {
        this.sincronizarEntidadComunidad(val);
      }
      this.formIdentificacion.get('dFechaIngreso')?.updateValueAndValidity();
    });

    this.formDomicilio.valueChanges.subscribe(() => {
      this.actualizarClaveGeo();
    });

    // Si viene productor en la data para edición
    if (this.data && this.data.productor) {
      const p = this.data.productor;
      // cCURP se mantiene habilitado para permitir solventar observaciones de CURP incorrecta
      this.formIdentificacion.get('iCveComunidad')?.disable();
      this.comunidadBloqueada = true;
      this.dFechaSolicitud = p.dFechaSolicitud;
      this.dFechaCarta = p.dFechaCarta;

      // Detección robusta de Pueblo Indígena y Lengua Indígena (si tiene catálogo o bandera 1/true)
      const esPueblo = p.bPuebloIndigena === true || p.bPuebloIndigena === 1 || (!!p.iCvePuebloIndigena && p.iCvePuebloIndigena > 0);
      const esLengua = p.bHablaLengua === true || p.bHablaLengua === 1 || (!!p.iCveLenguaIndigena && p.iCveLenguaIndigena > 0);

      this.formIdentificacion.patchValue({
        cCURP: p.cCURP,
        cNombre: p.cNombre,
        cPrimerApellido: p.cPrimerApellido,
        cSegundoApellido: p.cSegundoApellido,
        iCveSexo: p.iCveSexo,
        iCveComunidad: p.iCveComunidad,
        dFechaIngreso: p.dFechaIngreso,
        bPuebloIndigena: esPueblo,
        iCvePuebloIndigena: p.iCvePuebloIndigena,
        bHablaLengua: esLengua,
        iCveLenguaIndigena: p.iCveLenguaIndigena,
        bDatosVerificados: p.bDatosVerificados,
        cNumIdentificacion: p.cNumIdentificacion
      });

      if (p.cCURP) {
        this.calcularGenero(p.cCURP);
        const resVal = this._utilidadService.validarCURPCompleta(p.cCURP);
        this.curpValida = resVal.valido;
      }

      // Parchear inmediatamente los datos de domicilio que no dependen de la llamada asíncrona a municipios
      this.formDomicilio.patchValue({
        cTelefonoMovil: p.cTelefonoMovil || '',
        cEmail: p.cEmail || '',
        cDomicilio: p.cDomicilio || '',
        cNumero: p.cNumero || '',
        iCP: p.iCP || null,
        cLocalidad: p.cLocalidad || '',
        cClaveGeo: p.cClaveGeo || ''
      });

      // Primero cargamos los municipios y localidades para poder mostrar el seleccionado
      if (p.iCveEntidadFederativa) {
        this.formDomicilio.get('iCveEntidadFederativa')?.disable(); // Lock as per requirements
        this._unidadesService.Leer_CatMunicipios(p.iCveEntidadFederativa).subscribe(res => {
          if (res.status) {
            this.listaMunicipios = (res.value || []).map((m: any) => this.formatearMunicipio(m));
            this.filteredMunicipios.next(this.listaMunicipios.slice());
            if (p.iCveMunicipio) {
              this.cargarLocalidades(p.iCveEntidadFederativa, p.iCveMunicipio);
            }
            this.formDomicilio.patchValue({
              iCveEntidadFederativa: p.iCveEntidadFederativa,
              iCveMunicipio: p.iCveMunicipio
            });
          }
        });
      }

      // Cargar las parcelas del productor con sus variedades y cultivos asociados
      this._productorService.listaParcelas(p.iCveProductor).subscribe(res => {
        if (res.status) {
          const parcelas = res.value || [];
          parcelas.forEach((parc: any) => {
            parc._uid = ++this.nextParcelaUid;
            parc.listaMunicipios = [];
            parc.listaLocalidades = [];
            if (!parc.listaComercializacion) parc.listaComercializacion = [];
            this.prepararFiltrosParcela(parc);

            // Re-alinear si la parcela se guardó históricamente con Entidad=1 (Aguascalientes) por el default erróneo
            const entDomicilio = Number(p.iCveEntidadFederativa || this.formDomicilio.getRawValue().iCveEntidadFederativa);
            if (entDomicilio && Number(parc.iCveEntidadFederativa) === 1 && entDomicilio !== 1) {
              parc.iCveEntidadFederativa = entDomicilio;
              const munDomicilio = Number(p.iCveMunicipio || this.formDomicilio.getRawValue().iCveMunicipio);
              if (Number(parc.iCveMunicipio) === 1 && munDomicilio && munDomicilio !== 1) {
                parc.iCveMunicipio = munDomicilio;
              }
            }

            if (parc.iCveEntidadFederativa) {
              parc.iCveEntidadFederativa = Number(parc.iCveEntidadFederativa);
              this._unidadesService.Leer_CatMunicipios(parc.iCveEntidadFederativa).subscribe(resM => {
                if (resM.status) {
                  parc.listaMunicipios = (resM.value || []).map((m: any) => this.formatearMunicipio(m));
                  if (parc.filteredMunicipios) {
                    parc.filteredMunicipios.next(parc.listaMunicipios.slice());
                  }
                }
              });
            }
            if (parc.iCveEntidadFederativa && parc.iCveMunicipio) {
              parc.iCveMunicipio = Number(parc.iCveMunicipio);
              this.cargarLocalidadesParcela(parc);
            }

            parc.listaVariedades = [];
            parc.cultivosAsociados = {
              iCveParcelaCultivoAsociado: 0,
              iCveParcela: parc.iCveParcela,
              bFrijol: false,
              cNombreLocalFrijol: '',
              cColorGranoFrijol: '',
              iCveHabitoCrecimientoFrijol: null,
              bCalabaza: false,
              cNombreLocalCalabaza: '',
              iCveColorCalabaza: null,
              bChile: false,
              cNombreLocalChile: '',
              bOtros: false
            };

            // Cargar variedades
            this._productorService.listaVariedades(parc.iCveParcela).subscribe(vRes => {
              if (vRes.status) {
                parc.listaVariedades = vRes.value || [];
                // Load listaRazasMaiz per parcela for the multi-select
                parc.listaRazasMaiz = parc.listaRazasMaiz || [];
              }
            });

            // Cargar cultivos asociados
            this._productorService.listaCultivosAsociados(parc.iCveParcela).subscribe(cRes => {
              if (cRes.status && cRes.value && cRes.value.length > 0) {
                parc.cultivosAsociados = cRes.value[0];
                if (!parc.cultivosAsociados.listaOtrosCultivos) parc.cultivosAsociados.listaOtrosCultivos = [];
              }
            });
          });
          this.listaParcelas = parcelas;
          this.listaParcelas.forEach((parc: any) => {
            this.inicializarMapaMiniatura(parc);
            this.onCoordenadasChange(parc);
          });
          this.listaParcelas.forEach((parc: any) => this.actualizarContadorEvidencias(parc));
        }
      });

      // Cargar los programas del productor
      this._productorService.obtenerProductorProgramas(p.iCveProductor).subscribe(res => {
        if (res.status && res.value) {
          const programasActivos = res.value;
          this.formProgramas.patchValue({
            bFertilizantes: programasActivos.some((prog: any) => prog.iCvePrograma === 1),
            bProduccion: programasActivos.some((prog: any) => prog.iCvePrograma === 2),
            bEstatal: programasActivos.some((prog: any) => prog.iCvePrograma === 3),
            bCredito: programasActivos.some((prog: any) => prog.iCvePrograma === 4),
            bSemilla: programasActivos.some((prog: any) => prog.iCvePrograma === 5),
            bOtros: programasActivos.some((prog: any) => prog.iCvePrograma === 6),
            cDescripcionOtro: programasActivos.find((prog: any) => prog.iCvePrograma === 6)?.cDescripcionOtro || ''
          });
        }
      });
    } else {
      this.formDomicilio.get('iCveEntidadFederativa')?.setValue(this.data.iCveEntidadFederativa);
      this.formDomicilio.get('iCveEntidadFederativa')?.disable();
    }
  }

  getNombreComunidadSeleccionada(): string {
    if (this.nombreComunidadActual) {
      return this.nombreComunidadActual;
    }
    const cve = Number(this.formIdentificacion.getRawValue().iCveComunidad);
    if (!cve) return '';
    const com = this.listaComunidades.find(c => Number(c.iCveComunidad) === cve);
    if (com) {
      this.nombreComunidadActual = com.cNombreComunidad;
      return com.cNombreComunidad;
    }
    return '';
  }

  sincronizarEntidadComunidad(iCveComunidad: number) {
    const com = this.listaComunidades.find(c => c.iCveComunidad === iCveComunidad);
    if (com && com.iCveEntidadFederativa) {
      const entCom = Number(com.iCveEntidadFederativa);
      this.formDomicilio.patchValue({ iCveEntidadFederativa: entCom });
      this.formDomicilio.get('iCveEntidadFederativa')?.disable();
      this.cargarMunicipios(entCom);
    }
  }

  validarFechaIngresoConComunidad(group: FormGroup) {
    const iCveComunidad = group.get('iCveComunidad')?.value;
    const dFechaIngresoRaw = group.get('dFechaIngreso')?.value;

    if (!iCveComunidad || !dFechaIngresoRaw) {
      return null;
    }

    const com = this.listaComunidades.find(c => c.iCveComunidad === iCveComunidad);
    if (!com || !com.dFechaConstitucion) {
      return null;
    }

    const fechaIngreso = new Date(dFechaIngresoRaw);
    const fechaConstitucion = new Date(com.dFechaConstitucion);

    // Normalize dates to midnight to prevent time zone offset mismatches
    fechaIngreso.setHours(0, 0, 0, 0);
    fechaConstitucion.setHours(0, 0, 0, 0);

    if (fechaIngreso > fechaConstitucion) {
      setTimeout(() => {
        group.get('dFechaIngreso')?.setErrors({ fechaInvalidaComunidad: true });
      });
      return { fechaInvalidaComunidad: true };
    } else {
      const control = group.get('dFechaIngreso');
      if (control && control.hasError('fechaInvalidaComunidad')) {
        setTimeout(() => {
          const errors = { ...control.errors };
          delete errors['fechaInvalidaComunidad'];
          control.setErrors(Object.keys(errors).length ? errors : null);
        });
      }
      return null;
    }
  }

  padClave(num: any, size: number): string {
    let s = num + "";
    while (s.length < size) s = "0" + s;
    return s;
  }

  formatearMunicipio(m: any): any {
    if (!m) return m;
    const cve = m.iCveMunicipio !== undefined && m.iCveMunicipio !== null ? this.padClave(m.iCveMunicipio, 3) : '';
    let desc = (m.cDescMunicipio || '').trim();
    if (cve && desc.startsWith(cve + ' -')) {
      return { ...m, cDescMunicipio: desc };
    }
    return {
      ...m,
      cDescMunicipio: cve ? `${cve} - ${desc}` : desc
    };
  }

  formatearLocalidad(l: any): any {
    if (!l) return l;
    const cve = l.CVE_LOC !== undefined && l.CVE_LOC !== null ? this.padClave(l.CVE_LOC, 4) : '';
    let nom = (l.NOM_LOC || '').trim();
    let soloNom = nom;
    if (cve && nom.startsWith(cve + ' -')) {
      soloNom = nom.substring(cve.length + 3).trim();
      return { ...l, CVE_LOC: cve, NOM_LOC: nom, NOM_LOC_RAW: soloNom };
    }
    return {
      ...l,
      CVE_LOC: cve,
      NOM_LOC: cve ? `${cve} - ${nom}` : nom,
      NOM_LOC_RAW: soloNom
    };
  }

  emparejarLocalidad(valorGuardado: string, listaLocalidades: any[]): string {
    if (!valorGuardado || !listaLocalidades || listaLocalidades.length === 0) return valorGuardado;
    const valTrim = valorGuardado.trim();
    if (!valTrim) return valorGuardado;

    // 1. Coincidencia exacta con NOM_LOC (ej. '0045 - CARMEN PATATE NUEVO' o 'CARMEN PATATE NUEVO')
    const matchExacto = listaLocalidades.find(l => l.NOM_LOC === valTrim);
    if (matchExacto) return matchExacto.NOM_LOC;

    // Extraer posible nombre sin clave si venía con formato 'XXXX - NOMBRE'
    let nomGuardado = valTrim;
    const guionIdx = valTrim.indexOf(' - ');
    if (guionIdx > -1 && /^\d+$/.test(valTrim.substring(0, guionIdx).trim())) {
      nomGuardado = valTrim.substring(guionIdx + 3).trim();
    }
    const nomGuardadoNorm = this.normalizeString(nomGuardado);

    // 2. Coincidencia normalizada por nombre limpio
    const matchNombre = listaLocalidades.find(l => {
      const raw = l.NOM_LOC_RAW || (l.NOM_LOC ? l.NOM_LOC.replace(/^\d+\s*-\s*/, '') : '');
      return this.normalizeString(raw) === nomGuardadoNorm;
    });
    if (matchNombre) return matchNombre.NOM_LOC;

    // 3. Coincidencia por clave si el valor es numérico (ej. '0045' o '45')
    if (/^\d+$/.test(valTrim)) {
      const cvePadded = this.padClave(valTrim, 4);
      const matchClave = listaLocalidades.find(l => this.padClave(l.CVE_LOC, 4) === cvePadded);
      if (matchClave) return matchClave.NOM_LOC;
    }

    // 4. Coincidencia parcial (subcadena)
    if (nomGuardadoNorm.length >= 3) {
      const matchParcial = listaLocalidades.find(l => {
        const rawNorm = this.normalizeString(l.NOM_LOC_RAW || l.NOM_LOC || '');
        return rawNorm.includes(nomGuardadoNorm) || nomGuardadoNorm.includes(rawNorm);
      });
      if (matchParcial) return matchParcial.NOM_LOC;
    }

    // 5. Fallback para localidades históricas no catalogadas:
    // Agregar la opción a la lista para que Angular Material pueda seleccionarla y mostrarla
    const locSintetica = {
      CVE_LOC: '0000',
      NOM_LOC: valTrim,
      NOM_LOC_RAW: nomGuardado
    };
    listaLocalidades.unshift(locSintetica);
    return locSintetica.NOM_LOC;
  }

  // Carga de catálogos
  cargarComunidades() {
    const cve = this.formIdentificacion.get('iCveComunidad')?.value;
    if (this.comunidadBloqueada && cve) {
      const nom = this.nombreComunidadActual || 'Comunidad Seleccionada';
      this.listaComunidades = [{ iCveComunidad: Number(cve), cNombreComunidad: nom }];
      this.filteredComunidades.next(this.listaComunidades.slice());
      return;
    }
    this._comunidadesService.lista().subscribe(res => {
      if (res.status) {
        this.listaComunidades = res.value; this.filteredComunidades.next(this.listaComunidades.slice());
        if (cve) this.sincronizarEntidadComunidad(cve);
      }
    });
  }
  cargarEntidades() {
    this._unidadesService.Leer_CatEntidadFederativa().subscribe(res => {
      if (res.status) {
        this.listaEntidades = (res.value || []).map((e: any) => ({
          ...e,
          cDescEntidadFederativa: `${this.padClave(e.iCveEntidadFederativa, 2)} - ${e.cDescEntidadFederativa}`
        }));
        this.filteredEntidades.next(this.listaEntidades.slice());

        const entActual = Number(this.formDomicilio.getRawValue().iCveEntidadFederativa);
        if (entActual && entActual > 0) {
          this.formDomicilio.get('iCveEntidadFederativa')?.disable();
          if (this.listaMunicipios.length === 0) {
            this.cargarMunicipios(entActual);
          }
        }
      }
    });
  }
  cargarMunicipios(iCveEntidad: number) {
    this._unidadesService.Leer_CatMunicipios(iCveEntidad).subscribe(res => {
      if (res.status) {
        this.listaMunicipios = (res.value || []).map((m: any) => this.formatearMunicipio(m));
        this.filteredMunicipios.next(this.listaMunicipios.slice());
      }
    });
  }

  cargarLocalidades(iCveEntidad: number, iCveMunicipio: number) {
    this._catalogosService.GetLocalidades(iCveEntidad, iCveMunicipio).subscribe(res => {
      if (res.status) {
        this.listaLocalidades = (res.value || []).map((l: any) => this.formatearLocalidad(l));
        const locActual = this.formDomicilio.get('cLocalidad')?.value;
        if (locActual) {
          const locMatched = this.listaLocalidades.find((l: any) => 
            this.padClave(l.CVE_LOC, 4) === this.padClave(locActual, 4) ||
            l.CVE_LOC == locActual ||
            l.NOM_LOC === locActual ||
            this.normalizeString(l.NOM_LOC_RAW || '') === this.normalizeString(locActual)
          );
          if (locMatched) {
            this.formDomicilio.get('cLocalidad')?.setValue(locMatched.CVE_LOC, { emitEvent: false });
          } else {
            this.listaLocalidades.unshift({
              CVE_LOC: locActual,
              NOM_LOC: locActual,
              NOM_LOC_RAW: locActual
            });
          }
        }
        this.filteredLocalidades.next(this.listaLocalidades.slice());
      }
    });
  }

  cargarPueblos() {
    this._catalogosService.Leer_Lista_REDABI_CatGrupoIndigena().subscribe(res => {
      if (res.status && res.value) {
        this.listaPueblos = res.value;
        const existeAfro = this.listaPueblos.some((p: any) =>
          p.cDescGrupoIndigena?.toUpperCase().includes('AFRO')
        );
        if (!existeAfro) {
          const maxId = this.listaPueblos.length > 0 ? Math.max(...this.listaPueblos.map((p: any) => p.iCveGrupoIndigena || 0)) : 0;
          this.listaPueblos.push({
            iCveGrupoIndigena: maxId + 1,
            cDescGrupoIndigena: 'AFROMEXICANO'
          });
        }
        this.filteredPueblos.next(this.listaPueblos.slice());
      }
    });
  }
  cargarLenguas() {
    this._catalogosService.Leer_Lista_REDABI_CatLenguaIndigena().subscribe(res => {
      if (res.status) { this.listaLenguas = res.value; this.filteredLenguas.next(this.listaLenguas.slice()); }
    });
  }
  cargarRegimenes() {
    this._catalogosService.Leer_Lista_REDABI_CatRegimenHidrico().subscribe(res => {
      if (res.status && res.value && res.value.length > 0) {
        this.listaRegimenes = res.value; this.filteredRegimenes.next(this.listaRegimenes.slice()); this.filteredRegimenes.next(this.listaRegimenes.slice());
      } else {
        this.filteredRegimenes.next(this.listaRegimenes.slice());
        this.listaRegimenes = [
          { iCveRegimenHidrico: 1, cDescRegimenHidrico: 'N/A' },
          { iCveRegimenHidrico: 2, cDescRegimenHidrico: 'RIEGO' },
          { iCveRegimenHidrico: 3, cDescRegimenHidrico: 'TEMPORAL' }
        ];
      }
    }, () => {
      this.filteredRegimenes.next(this.listaRegimenes.slice());
      this.listaRegimenes = [
        { iCveRegimenHidrico: 1, cDescRegimenHidrico: 'N/A' },
        { iCveRegimenHidrico: 2, cDescRegimenHidrico: 'RIEGO' },
        { iCveRegimenHidrico: 3, cDescRegimenHidrico: 'TEMPORAL' }
      ];
    });
  }
  cargarPosesiones() {
    this._catalogosService.Leer_Lista_REDABI_CatPosesion().subscribe(res => {
      let list = (res.status && res.value && res.value.length > 0) ? res.value.slice() : [
        { iCvePosesion: 1, cDescPosesion: 'Propiedad Privada' },
        { iCvePosesion: 2, cDescPosesion: 'Ejidal' },
        { iCvePosesion: 3, cDescPosesion: 'Comunal' }
      ];
      const tieneNoDueno = list.some((p: any) =>
        p.cDescPosesion?.toUpperCase().includes('ARREND') ||
        p.cDescPosesion?.toUpperCase().includes('RENT') ||
        p.cDescPosesion?.toUpperCase().includes('PREST') ||
        p.cDescPosesion?.toUpperCase().includes('NO DUE')
      );
      if (!tieneNoDueno) {
        list.push(
          { iCvePosesion: 4, cDescPosesion: 'Arrendatario / Renta (No Dueño)' },
          { iCvePosesion: 5, cDescPosesion: 'Prestada / Comodato (No Dueño)' }
        );
      }
      this.listaPosesion = list.filter((p: any) => !p.cDescPosesion?.toUpperCase().includes('OTR'));
      this.filteredPosesion.next(this.listaPosesion.slice());
    }, () => {
      this.listaPosesion = [
        { iCvePosesion: 1, cDescPosesion: 'Propiedad Privada' },
        { iCvePosesion: 2, cDescPosesion: 'Ejidal' },
        { iCvePosesion: 3, cDescPosesion: 'Comunal' },
        { iCvePosesion: 4, cDescPosesion: 'Arrendatario / Renta (No Dueño)' },
        { iCvePosesion: 5, cDescPosesion: 'Prestada / Comodato (No Dueño)' }
      ];
      this.filteredPosesion.next(this.listaPosesion.slice());
    });
  }

  cargarInstrumentosAcreditaPosesion() {
    this._catalogosService.Leer_Lista_REDABI_CatInstrumentoAcreditaPosesion().subscribe(res => {
      if (res.status && res.value && res.value.length > 0) {
        this.listaInstrumentosAcreditaPosesion = res.value.filter((i: any) => !i.cDescInstrumentoAcreditaPosesion?.toUpperCase().includes('OTR'));
        this.filteredInstrumentosAcreditaPosesion.next(this.listaInstrumentosAcreditaPosesion.slice());
      }
    });
  }

  cargarMunicipiosParcela(parc: any) {
    if (!parc) return;
    if (!parc.filterCtrlMunicipio) {
      this.prepararFiltrosParcela(parc);
    }
    if (parc.filterCtrlMunicipio) {
      parc.filterCtrlMunicipio.setValue('', { emitEvent: false });
    }
    if (parc.filterCtrlLocalidad) {
      parc.filterCtrlLocalidad.setValue('', { emitEvent: false });
    }
    if (!parc.iCveEntidadFederativa) {
      parc.listaMunicipios = [];
      parc.listaLocalidades = [];
      if (parc.filteredMunicipios) parc.filteredMunicipios.next([]);
      if (parc.filteredLocalidades) parc.filteredLocalidades.next([]);
      return;
    }
    this._unidadesService.Leer_CatMunicipios(parc.iCveEntidadFederativa).subscribe(res => {
      if (res.status) {
        parc.listaMunicipios = (res.value || []).map((m: any) => this.formatearMunicipio(m));
        if (parc.filteredMunicipios) {
          parc.filteredMunicipios.next(parc.listaMunicipios.slice());
        }
      }
    });
  }

  onMunicipioParcelaChange(parc: any) {
    if (!parc) return;
    parc.cLocalidad = null;
    this.cargarLocalidadesParcela(parc);
  }

  cargarLocalidadesParcela(parc: any) {
    if (!parc) return;
    if (!parc.filterCtrlLocalidad) {
      this.prepararFiltrosParcela(parc);
    }
    if (parc.filterCtrlLocalidad) {
      parc.filterCtrlLocalidad.setValue('', { emitEvent: false });
    }
    if (!parc.iCveEntidadFederativa || !parc.iCveMunicipio) {
      parc.listaLocalidades = [];
      if (parc.filteredLocalidades) parc.filteredLocalidades.next([]);
      return;
    }
    this._catalogosService.GetLocalidades(parc.iCveEntidadFederativa, parc.iCveMunicipio).subscribe(res => {
      if (res.status) {
        parc.listaLocalidades = (res.value || []).map((l: any) => this.formatearLocalidad(l));
        if (parc.cLocalidad) {
          parc.cLocalidad = this.emparejarLocalidad(parc.cLocalidad, parc.listaLocalidades);
        }
        if (parc.filteredLocalidades) {
          parc.filteredLocalidades.next(parc.listaLocalidades.slice());
        }
      }
    });
  }

  prepararFiltrosParcela(parc: any): void {
    if (!parc) return;
    if (!parc.filterCtrlMunicipio) {
      Object.defineProperty(parc, 'filterCtrlMunicipio', {
        value: new FormControl(),
        writable: true,
        enumerable: false,
        configurable: true
      });
    }
    if (!parc.filterCtrlLocalidad) {
      Object.defineProperty(parc, 'filterCtrlLocalidad', {
        value: new FormControl(),
        writable: true,
        enumerable: false,
        configurable: true
      });
    }
    if (!parc.filteredMunicipios) {
      Object.defineProperty(parc, 'filteredMunicipios', {
        value: new ReplaySubject<any[]>(1),
        writable: true,
        enumerable: false,
        configurable: true
      });
    }
    if (!parc.filteredLocalidades) {
      Object.defineProperty(parc, 'filteredLocalidades', {
        value: new ReplaySubject<any[]>(1),
        writable: true,
        enumerable: false,
        configurable: true
      });
    }

    if (parc.filteredMunicipios) {
      parc.filteredMunicipios.next(parc.listaMunicipios ? parc.listaMunicipios.slice() : []);
    }
    if (parc.filteredLocalidades) {
      parc.filteredLocalidades.next(parc.listaLocalidades ? parc.listaLocalidades.slice() : []);
    }

    parc.filterCtrlMunicipio.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      this.filterList(parc.filterCtrlMunicipio, parc.listaMunicipios, parc.filteredMunicipios, 'cDescMunicipio');
    });

    parc.filterCtrlLocalidad.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      this.filterList(parc.filterCtrlLocalidad, parc.listaLocalidades, parc.filteredLocalidades, 'NOM_LOC');
    });
  }

  cargarEstadosTerreno() {
    this._catalogosService.Leer_Lista_REDABI_CatEstadosTerreno().subscribe(res => {
      if (res.status && res.value && res.value.length > 0) {
        this.listaEstadosTerreno = res.value; this.filteredEstadosTerreno.next(this.listaEstadosTerreno.slice());
      }
    }, () => {

    });
  }

  cargarTipoCultivo() {
    this._catalogosService.Leer_Lista_REDABI_CatTipoCultivo().subscribe(res => {
      if (res.status && res.value && res.value.length > 0) {
        this.listaTiposCultivo = res.value; this.filteredTiposCultivo.next(this.listaTiposCultivo.slice());
      }
    }, () => {

    });
  }

  cargarTopoformas() {
    this._catalogosService.Leer_Lista_REDABI_CatTopoforma().subscribe(res => {
      if (res.status && res.value && res.value.length > 0) {
        this.listaTopoforma = res.value; this.filteredTopoforma.next(this.listaTopoforma.slice());
      } else {
        this.listaTopoforma = [
          { iCveTopoforma: 1, cDescTopoforma: 'Sierra' },
          { iCveTopoforma: 2, cDescTopoforma: 'Valle' },
          { iCveTopoforma: 3, cDescTopoforma: 'Llanura' }
        ]; this.filteredTopoforma.next(this.listaTopoforma.slice());
      }
    }, () => {
      this.listaTopoforma = [
        { iCveTopoforma: 1, cDescTopoforma: 'Sierra' },
        { iCveTopoforma: 2, cDescTopoforma: 'Valle' },
        { iCveTopoforma: 3, cDescTopoforma: 'Llanura' }
      ]; this.filteredTopoforma.next(this.listaTopoforma.slice());
    });
  }
  cargarTiposSuelo() {
    this._catalogosService.Leer_Lista_REDABI_CatTipoSuelo().subscribe(res => {
      if (res.status && res.value && res.value.length > 0) {
        this.listaTiposSuelo = res.value; this.filteredTiposSuelo.next(this.listaTiposSuelo.slice());
      } else {
        this.listaTiposSuelo = [
          { iCveTipoSuelo: 1, cDescTipoSuelo: 'Arenoso' },
          { iCveTipoSuelo: 2, cDescTipoSuelo: 'Franco' },
          { iCveTipoSuelo: 3, cDescTipoSuelo: 'Arcilloso' },
          { iCveTipoSuelo: 4, cDescTipoSuelo: 'Limoso' },
          { iCveTipoSuelo: 5, cDescTipoSuelo: 'Pedregoso' },
          { iCveTipoSuelo: 6, cDescTipoSuelo: 'Somero/Delgado' }
        ]; this.filteredTiposSuelo.next(this.listaTiposSuelo.slice());
      }
    }, () => {
      this.listaTiposSuelo = [
        { iCveTipoSuelo: 1, cDescTipoSuelo: 'Arenoso' },
        { iCveTipoSuelo: 2, cDescTipoSuelo: 'Franco' },
        { iCveTipoSuelo: 3, cDescTipoSuelo: 'Arcilloso' },
        { iCveTipoSuelo: 4, cDescTipoSuelo: 'Limoso' },
        { iCveTipoSuelo: 5, cDescTipoSuelo: 'Pedregoso' },
        { iCveTipoSuelo: 6, cDescTipoSuelo: 'Somero/Delgado' }
      ]; this.filteredTiposSuelo.next(this.listaTiposSuelo.slice());
    });
  }
  cargarCiclos() {
    /*
    this._catalogosService.Leer_Lista_REDABI_CatCicloProductivo().subscribe(res => {
      if (res.status && res.value && res.value.length > 0) {
        this.listaCiclos = res.value; this.filteredCiclos.next(this.listaCiclos.slice());
      } else {
        this.listaCiclos = [
          { iCveCicloProductivo: 1, cDescCicloProductivo: 'Primavera-Verano' },
          { iCveCicloProductivo: 2, cDescCicloProductivo: 'Otoño-Invierno' }
        ]; this.filteredCiclos.next(this.listaCiclos.slice());
      }
    }, () => {
      this.listaCiclos = [
        { iCveCicloProductivo: 1, cDescCicloProductivo: 'Primavera-Verano' },
        { iCveCicloProductivo: 2, cDescCicloProductivo: 'Otoño-Invierno' }
      ]; this.filteredCiclos.next(this.listaCiclos.slice());
    });
    */

    this.listaCiclos = [
      { iCveCicloProductivo: 1, cDescCicloProductivo: 'Primavera-Verano' },
      { iCveCicloProductivo: 2, cDescCicloProductivo: 'Otoño-Invierno' }
    ]; this.filteredCiclos.next(this.listaCiclos.slice());
  }
  /*
  cargarSistemas() {
    this._catalogosService.Leer_Lista_REDABI_CatCultivoSistemaCompleto().subscribe(res => {
      if (res.status && res.value && res.value.length > 0) {
        this.listaSistemas = res.value; this.filteredSistemas.next(this.listaSistemas.slice());
      } else {
        this.listaSistemas = [
          { iCveCultivoSistema: 1, cDescCultivoSistema: 'Sistema Milpa' },
          { iCveCultivoSistema: 2, cDescCultivoSistema: 'Monocultivo' },
        ]; this.filteredSistemas.next(this.listaSistemas.slice());
      }
    }, () => {
      this.listaSistemas = [
        { iCveCultivoSistema: 1, cDescCultivoSistema: 'Sistema Milpa' },
        { iCveCultivoSistema: 2, cDescCultivoSistema: 'Monocultivo' },
      ]; this.filteredSistemas.next(this.listaSistemas.slice());
    });
  }
  */
  cargarHabitos() {
    this._catalogosService.Leer_Lista_REDABI_CatHabitoCrecimiento().subscribe(res => {
      if (res.status && res.value && res.value.length > 0) {
        this.listaHabitos = res.value; this.filteredHabitos.next(this.listaHabitos.slice());
      } else {
        this.listaHabitos = [
          { iCveHabitoCrecimiento: 1, cDescHabitoCrecimiento: 'Determinado' },
          { iCveHabitoCrecimiento: 2, cDescHabitoCrecimiento: 'Indeterminado' }
        ]; this.filteredHabitos.next(this.listaHabitos.slice());
      }
    }, () => {
      this.listaHabitos = [
        { iCveHabitoCrecimiento: 1, cDescHabitoCrecimiento: 'Determinado' },
        { iCveHabitoCrecimiento: 2, cDescHabitoCrecimiento: 'Indeterminado' }
      ]; this.filteredHabitos.next(this.listaHabitos.slice());
    });
  }

  cargarColorCalabaza() {
    this._catalogosService.GetCatColorCalabaza().subscribe(res => {
      if (res.status) { this.listaColorCalabaza = res.value; this.filteredColorCalabaza.next(this.listaColorCalabaza.slice()); }
    });
    this._catalogosService.GetCatRazaCalabaza().subscribe(res => {
      if (res.status) { this.listaRazaCalabaza = res.value; this.filteredRazaCalabaza.next(this.listaRazaCalabaza.slice()); }
    });
    this._catalogosService.GetCatOtrosCultivos().subscribe(res => {
      if (res.status) { this.listaOtrosCultivos = res.value; this.filteredOtrosCultivos.next(this.listaOtrosCultivos.slice()); }
    });
    this._catalogosService.GetCatPersonasDependen().subscribe(res => {
      if (res.status) { this.listaPersonasDependen = res.value; this.filteredPersonasDependen.next(this.listaPersonasDependen.slice()); }
    });
    this._catalogosService.GetCatMesesProduccion().subscribe(res => {
      if (res.status) { this.listaMesesProduccion = res.value; this.filteredMesesProduccion.next(this.listaMesesProduccion.slice()); }
    });
    this._catalogosService.Leer_Lista_REDABI_CatRazaMaiz(true).subscribe(res => {
      if (res.status) { this.listaRazasMaiz = res.value; this.filteredRazasMaiz.next(this.listaRazasMaiz.slice()); }
    });
  }


  private setupFilterListeners(): void {
    this.filterCtrlComunidad.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlComunidad, this.listaComunidades, this.filteredComunidades, 'cNombreComunidad'); });
    this.filterCtrlPueblo.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlPueblo, this.listaPueblos, this.filteredPueblos, 'cDescGrupoIndigena'); });
    this.filterCtrlLengua.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlLengua, this.listaLenguas, this.filteredLenguas, 'cDescLenguaIndigena'); });
    this.filterCtrlEntidad.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlEntidad, this.listaEntidades, this.filteredEntidades, 'cDescEntidadFederativa'); });
    this.filterCtrlMunicipio.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlMunicipio, this.listaMunicipios, this.filteredMunicipios, 'cDescMunicipio'); });
    this.filterCtrlLocalidad.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlLocalidad, this.listaLocalidades, this.filteredLocalidades, 'NOM_LOC'); });
    this.filterCtrlPosesion.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlPosesion, this.listaPosesion, this.filteredPosesion, 'cDescPosesion'); });
    this.filterCtrlInstrumentosAcreditaPosesion.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlInstrumentosAcreditaPosesion, this.listaInstrumentosAcreditaPosesion, this.filteredInstrumentosAcreditaPosesion, 'cDescInstrumentoAcreditaPosesion'); });
    this.filterCtrlTopoforma.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlTopoforma, this.listaTopoforma, this.filteredTopoforma, 'cDescTopoforma'); });
    this.filterCtrlTipoSuelo.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlTipoSuelo, this.listaTiposSuelo, this.filteredTiposSuelo, 'cDescTipoSuelo'); });
    this.filterCtrlRegimenHidrico.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlRegimenHidrico, this.listaRegimenes, this.filteredRegimenes, 'cDescRegimenHidrico'); });
    this.filterCtrlCiclo.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlCiclo, this.listaCiclos, this.filteredCiclos, 'cDescCicloProductivo'); });
    this.filterCtrlSistema.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlSistema, this.listaSistemas, this.filteredSistemas, 'cDescCultivoSistema'); });
    this.filterCtrlHabito.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlHabito, this.listaHabitos, this.filteredHabitos, 'cDescHabitoCrecimiento'); });
    this.filterCtrlColorCalabaza.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlColorCalabaza, this.listaColorCalabaza, this.filteredColorCalabaza, 'cDescColorCalabaza'); });
    this.filterCtrlRazaCalabaza.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlRazaCalabaza, this.listaRazaCalabaza, this.filteredRazaCalabaza, 'cDescRazaCalabaza'); });
    this.filterCtrlOtrosCultivos.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlOtrosCultivos, this.listaOtrosCultivos, this.filteredOtrosCultivos, 'cDescCultivo'); });
    this.filterCtrlPersonasDependen.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlPersonasDependen, this.listaPersonasDependen, this.filteredPersonasDependen, 'cDescPersonasDependen'); });
    this.filterCtrlMesesProduccion.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlMesesProduccion, this.listaMesesProduccion, this.filteredMesesProduccion, 'cDescMesesProduccion'); });
    this.filterCtrlRazaMaiz.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => { this.filterList(this.filterCtrlRazaMaiz, this.listaRazasMaiz, this.filteredRazasMaiz, 'cDescRazaMaiz'); });
  }

  private setupConditionalValidators(): void {
    const cNumIdentificacionCtrl = this.formIdentificacion.get('cNumIdentificacion');
    if (cNumIdentificacionCtrl) {
      cNumIdentificacionCtrl.setValidators([
        Validators.minLength(13),
        Validators.maxLength(13),
        Validators.pattern(/^\d{13}$/)
      ]);
      cNumIdentificacionCtrl.updateValueAndValidity();
    }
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

  calcularGenero(curp: string) {
    const char = curp.substring(10, 11).toUpperCase();
    if (char === 'H') {
      this.generoCalculado = 'Hombre';
      this.formIdentificacion.patchValue({ iCveSexo: 1 });
    } else if (char === 'M') {
      this.generoCalculado = 'Mujer';
      this.formIdentificacion.patchValue({ iCveSexo: 2 });
    } else {
      this.generoCalculado = '';
      this.formIdentificacion.patchValue({ iCveSexo: null });
    }
  }

  actualizarClaveGeo() {
    const est = this.formDomicilio.getRawValue().iCveEntidadFederativa || '';
    const mun = this.formDomicilio.value.iCveMunicipio || '';
    const loc = this.formDomicilio.value.cLocalidad || '';

    const pad = (val: any, len: number) => {
      const s = String(val);
      return s.length >= len ? s.substring(0, len) : s.padStart(len, '0');
    };

    if (est && mun) {
      const geo = pad(est, 2) + pad(mun, 3) + pad(loc, 4);
      this.formDomicilio.get('cClaveGeo')?.setValue(geo, { emitEvent: false });
    }
  }

  agregarParcela() {
    let est = this.formDomicilio.getRawValue().iCveEntidadFederativa || this.data?.iCveEntidadFederativa || (this.data?.productor ? this.data.productor.iCveEntidadFederativa : null);
    let mun = this.formDomicilio.value.iCveMunicipio;

    if (est) est = Number(est);
    if (mun) mun = Number(mun);

    if (!est) {
      this._utilidadService.mostrarAlerta("Debe seleccionar primero la Entidad Federativa en el Domicilio del productor antes de agregar una parcela.", "Advertencia");
      return;
    }

    const loc = this.formDomicilio.value.cLocalidad || 'No especificada';

    const nueva: any = {
      _uid: ++this.nextParcelaUid,
      iCveParcela: 0,
      iCveProductor: this.data && this.data.productor ? this.data.productor.iCveProductor : 0,
      cNombrePredio: `Parcela ${this.listaParcelas.length + 1}`,
      dSuperficie: 1.0,
      iCveEntidadFederativa: est,
      iCveMunicipio: mun || null,
      cLocalidad: loc,
      cClaveGeo: this.formDomicilio.getRawValue().cClaveGeo || '',
      dLatitud: null,
      dLongitud: null,
      dAltitud: null,
      iCvePosesion: null,
      iCveTopoforma: null,
      iCveTipoSuelo: null,
      iCveRegimenHidrico: null,
      iCveCicloAgricola: null,
      iCveSistemaCultivo: null,
      iPorcentajeMaizNativo: null,
      iPorcentajeMaizHibrido: null,
      iCveEstadoTerreno: null,
      iCveUsuarioRegistro: this.idUsuario,
      bActivo: true,
      dFechaVisita: null,
      dFechaPresencia: null,

      iCvePersonasDependen: null,
      iCveMesesProduccion: null,
      bVendeProduccion: false,
      listaComercializacion: [],

      listaMunicipios: [],
      listaLocalidades: [],

      // Nested lists and structures
      listaRazasMaiz: [],
      listaVariedades: [],
      cultivosAsociados: {
        iCveParcelaCultivoAsociado: 0,
        iCveParcela: 0,
        bFrijol: false,
        cNombreLocalFrijol: '',
        cColorGranoFrijol: '',
        iCveHabitoCrecimientoFrijol: null,
        bCalabaza: false,
        cNombreLocalCalabaza: '',
        iCveColorCalabaza: null,
        iCveRazaCalabaza: null,
        bQuelites: false,
        cNombreComunQuelite: '',
        bChile: false,
        cNombreLocalChile: '',
        bOtros: false,
        listaOtrosCultivos: []
      }
    };

    this.prepararFiltrosParcela(nueva);

    if (nueva.iCveEntidadFederativa) {
      if (this.listaMunicipios && this.listaMunicipios.length > 0) {
        nueva.listaMunicipios = this.listaMunicipios.map((m: any) => this.formatearMunicipio(m));
        if (nueva.filteredMunicipios) {
          nueva.filteredMunicipios.next(nueva.listaMunicipios.slice());
        }
        if (!nueva.iCveMunicipio && mun) {
          nueva.iCveMunicipio = mun;
        }
        if (nueva.iCveMunicipio) {
          this.cargarLocalidadesParcela(nueva);
        }
      } else {
        this._unidadesService.Leer_CatMunicipios(nueva.iCveEntidadFederativa).subscribe(resM => {
          if (resM.status) {
            nueva.listaMunicipios = (resM.value || []).map((m: any) => this.formatearMunicipio(m));
            if (nueva.filteredMunicipios) {
              nueva.filteredMunicipios.next(nueva.listaMunicipios.slice());
            }

            if (!nueva.iCveMunicipio && mun) {
              nueva.iCveMunicipio = mun;
            }

            if (nueva.iCveMunicipio) {
              this.cargarLocalidadesParcela(nueva);
            }
          }
        });
      }
    }

    this.listaParcelas.push(nueva);
    this.inicializarMapaMiniatura(nueva);
    this.onCoordenadasChange(nueva);
  }

  eliminarParcela(index: number) {
    const parcela = this.listaParcelas[index];
    if (!parcela) return;

    const cleanupLocal = () => {
      const uid = parcela._uid;
      if (uid != null) {
        if (this.mapasMiniaturas[uid]) {
          try { this.mapasMiniaturas[uid].remove(); } catch (e) {}
          delete this.mapasMiniaturas[uid];
        }
        if (this.marcadoresMiniaturas[uid]) {
          delete this.marcadoresMiniaturas[uid];
        }
        if (this.coordsSubjects[uid]) {
          try { this.coordsSubjects[uid].complete(); } catch (e) {}
          delete this.coordsSubjects[uid];
        }
      }
      this.listaParcelas.splice(index, 1);
    };

    if (parcela.iCveParcela > 0) {
      this.cargando = true;
      this._productorService.eliminarParcela(parcela.iCveParcela, this.idUsuario).subscribe({
        next: (res) => {
          this.cargando = false;
          if (res && res.status) {
            cleanupLocal();
            this._utilidadService.mostrarAlerta('Parcela eliminada exitosamente.', 'exito');
          } else {
            this._utilidadService.mostrarAlerta(res?.msg || 'Error al eliminar la parcela.', 'error');
          }
        },
        error: (err) => {
          this.cargando = false;
          console.error(err);
          this._utilidadService.mostrarAlerta('Error de comunicación al eliminar la parcela.', 'error');
        }
      });
    } else {
      cleanupLocal();
      this._utilidadService.mostrarAlerta('Parcela removida.', 'exito');
    }
  }

  onPosesionChange(parc: any) {
    if (parc.iCvePosesion === 1 || parc.iCvePosesion === 2 || parc.iCvePosesion === 3) {
      parc.iCveInstrumentoAcreditaPosesion = null;
    }
  }

  // Controladores de Variedades dentro de Parcela
  agregarVariedad(parc: any) {
    parc.listaVariedades.push({
      iCveParcelaVariedad: 0,
      iCveParcela: parc.iCveParcela,
      bEsHibrido: false,
      cNombreLocal: '',
      cColorGrano: '',
      dKgSiembra: 0,
      iPorcentajeAutoconsumo: 100,
      iPorcentajeVenta: 0,
      bActivo: true
    });
  }

  eliminarVariedad(parc: any, vIdx: number) {
    const v = parc.listaVariedades[vIdx];
    if (v.iCveParcelaVariedad > 0) {
      v.bEliminado = true;
    } else {
      parc.listaVariedades.splice(vIdx, 1);
    }
  }

  obtenerVariedadesActivas(parc: any) {
    return parc.listaVariedades ? parc.listaVariedades.filter((v: any) => !v.bEliminado) : [];
  }

  onAutoconsumoChange(varObj: any) {
    if (varObj.iPorcentajeAutoconsumo != null) {
      if (varObj.iPorcentajeAutoconsumo > 100) varObj.iPorcentajeAutoconsumo = 100;
      if (varObj.iPorcentajeAutoconsumo < 0) varObj.iPorcentajeAutoconsumo = 0;
      varObj.iPorcentajeVenta = 100 - varObj.iPorcentajeAutoconsumo;
    }
  }

  // --- MAPA MODAL PARA PARCELA ---
  abrirMapaModal(parc: any) {
    this.mostrarMapaModal = true;
    this.parcelaSeleccionadaParaMapa = parc;
    this.listaResultadosBusqueda = [];
    this.textoBusquedaDireccion = '';

    setTimeout(() => {
      this.inicializarMapaGrandeModal();
    }, 300);
  }

  cerrarMapaModal() {
    if (this.parcelaSeleccionadaParaMapa) {
      this.onCoordenadasChange(this.parcelaSeleccionadaParaMapa);
    }
    this.mostrarMapaModal = false;
    this.parcelaSeleccionadaParaMapa = null;
    this.parcelaSelectedIndex = -1;
  }

  inicializarMapaGrandeModal() {
    const lat = this.parcelaSeleccionadaParaMapa.dLatitud || 19.4326077;
    const lon = this.parcelaSeleccionadaParaMapa.dLongitud || -99.133208;

    try {
      if (this.mapaGrandeModal) {
        this.mapaGrandeModal.remove();
      }

      const mapaNormal = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap'
      });
      const mapaSatelite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri'
      });

      this.mapaGrandeModal = L.map('mapaProductorModalContainer', {
        center: [lat, lon],
        zoom: 17,
        layers: [mapaSatelite]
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
        this.parcelaSeleccionadaParaMapa.dLatitud = Number(position.lat.toFixed(6));
        this.parcelaSeleccionadaParaMapa.dLongitud = Number(position.lng.toFixed(6));
      });

      this.mapaGrandeModal.on('click', (e: L.LeafletMouseEvent) => {
        const position = e.latlng;
        this.marcadorGrandeModal.setLatLng(position);
        this.parcelaSeleccionadaParaMapa.dLatitud = Number(position.lat.toFixed(6));
        this.parcelaSeleccionadaParaMapa.dLongitud = Number(position.lng.toFixed(6));
      });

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

    let query1 = originalQuery;
    if (!query1.toLowerCase().includes('mexico') && !query1.toLowerCase().includes('méxico')) {
      query1 += ', México';
    }

    this.http.get<any[]>(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query1)}&limit=10`)
      .subscribe({
        next: (res1) => {
          agregarResultados(res1);

          if (this.listaResultadosBusqueda.length < 3) {
            let queryLimpia = originalQuery
              .replace(/colonia/gi, '')
              .replace(/col\./gi, '')
              .replace(/número/gi, '')
              .replace(/numero/gi, '')
              .replace(/num\./gi, '')
              .replace(/no\./gi, '')
              .replace(/\b(n|no)\b\s*\d+/gi, '')
              .replace(/\s+/g, ' ')
              .trim();

            if (!queryLimpia.toLowerCase().includes('mexico') && !queryLimpia.toLowerCase().includes('méxico')) {
              queryLimpia += ', México';
            }

            this.http.get<any[]>(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(queryLimpia)}&limit=8`)
              .subscribe(res2 => {
                agregarResultados(res2);

                if (this.listaResultadosBusqueda.length === 0) {
                  const partes = originalQuery.split(',');
                  if (partes.length >= 2) {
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
        error: (err) => console.error("Error Nominatim", err)
      });
  }

  seleccionarResultadoMapa(item: any) {
    const lat = parseFloat(item.lat);
    const lon = parseFloat(item.lon);

    this.mapaGrandeModal.setView([lat, lon], 17);
    this.marcadorGrandeModal.setLatLng([lat, lon]);

    this.parcelaSeleccionadaParaMapa.dLatitud = Number(lat.toFixed(6));
    this.parcelaSeleccionadaParaMapa.dLongitud = Number(lon.toFixed(6));

    this.listaResultadosBusqueda = [];
  }

  removerRazaMaiz(parc: any, razaId: number) {
    const index = parc.listaRazasMaiz.indexOf(razaId);
    if (index >= 0) {
      parc.listaRazasMaiz.splice(index, 1);
    }
  }

  obtenerNombreRaza(razaId: number): string {
    const rz = this.listaRazasMaiz.find(r => r.iCveRazaMaiz === razaId);
    return rz ? rz.cDescRazaMaiz : '';
  }

  inicializarMapaMiniatura(parc: any) {
    const uid = parc._uid;
    setTimeout(() => {
      const containerId = `mapaMiniaturaContainer_${uid}`;
      const container = document.getElementById(containerId);
      if (!container) return;

      if (this.mapasMiniaturas[uid]) {
        try { this.mapasMiniaturas[uid].remove(); } catch (e) {}
        delete this.mapasMiniaturas[uid];
      }

      const lat = parc.dLatitud || 19.4326077;
      const lon = parc.dLongitud || -99.133208;

      const mapaNormal = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap'
      });

      this.mapasMiniaturas[uid] = L.map(containerId, {
        center: [lat, lon],
        zoom: 15,
        layers: [mapaNormal],
        zoomControl: false,
        dragging: false,
        doubleClickZoom: false,
        scrollWheelZoom: false
      });

      const customIcon = L.icon({
        iconUrl: 'assets/marker-icon.png',
        shadowUrl: 'assets/marker-shadow.png',
        iconSize: [20, 32],
        iconAnchor: [10, 32]
      });

      this.marcadoresMiniaturas[uid] = L.marker([lat, lon], { icon: customIcon }).addTo(this.mapasMiniaturas[uid]);
    }, 500);
  }

  actualizarMapaMiniatura(parc: any) {
    const uid = parc._uid;
    const lat = Number(parc.dLatitud);
    const lon = Number(parc.dLongitud);
    if (isNaN(lat) || isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      return;
    }
    if (this.mapasMiniaturas[uid] && this.marcadoresMiniaturas[uid]) {
      this.mapasMiniaturas[uid].setView([lat, lon], 15);
      this.marcadoresMiniaturas[uid].setLatLng([lat, lon]);
    } else {
      this.inicializarMapaMiniatura(parc);
    }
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

  onCoordenadasChange(parc: any) {
    const uid = parc._uid;
    if (!this.coordsSubjects[uid]) {
      this.coordsSubjects[uid] = new Subject<{ lat: number, lon: number }>();
      this.coordsSubjects[uid].pipe(
        debounceTime(500),
        distinctUntilChanged((prev, curr) => prev.lat === curr.lat && prev.lon === curr.lon),
        takeUntil(this._onDestroy)
      ).subscribe(coords => {
        this.actualizarMapaMiniatura(parc);

        if (!this._utilidadService.coordenadasEnMexico(coords.lat, coords.lon)) {
          parc.buscandoEstado = false;
          parc.cveEstadoDetectado = null;
          parc.estadoDetectado = 'Coordenadas fuera del territorio mexicano';
          return;
        }

        parc.buscandoEstado = true;
        parc.estadoDetectado = 'Buscando...';
        this._comunidadesService.validarCoordenadas(coords.lat, coords.lon).subscribe({
          next: (res: any) => {
            parc.buscandoEstado = false;
            const rawVal = res.value ? String(res.value).replace(/['"]/g, '').trim() : '';
            if (res.status && rawVal && rawVal.toLowerCase() !== 'null') {
              const numCve = Number(rawVal);
              parc.cveEstadoDetectado = !isNaN(numCve) ? numCve : null;
              parc.estadoDetectado = this.resolverNombreEstado(rawVal);
            } else {
              parc.cveEstadoDetectado = null;
              parc.estadoDetectado = 'No detectado / Fuera de rango';
            }
          },
          error: () => {
            parc.buscandoEstado = false;
            parc.cveEstadoDetectado = null;
            parc.estadoDetectado = 'Error de conexión';
          }
        });
      });
    }

    const lat = Number(parc.dLatitud);
    const lon = Number(parc.dLongitud);
    if (!isNaN(lat) && !isNaN(lon) && lat !== 0 && lon !== 0) {
      if (!this._utilidadService.coordenadasEnMexico(lat, lon)) {
        parc.buscandoEstado = false;
        parc.cveEstadoDetectado = null;
        parc.estadoDetectado = 'Coordenadas fuera del territorio mexicano';
      }
      this.coordsSubjects[uid].next({ lat, lon });
    } else {
      parc.buscandoEstado = false;
      parc.cveEstadoDetectado = null;
      parc.estadoDetectado = null;
    }
  }

  obtenerResumenCultivo() {
    let supTotal = 0;
    let sistemas: string[] = [];
    this.listaParcelas.forEach(p => {
      supTotal += Number(p.dSuperficie);
      sistemas.push(p.iCveSistemaCultivo === 1 ? 'Sistema Milpa' : p.iCveSistemaCultivo === 2 ? 'Monocultivo' : 'Policultivo');
    });

    const frequency: any = {};
    let maxFreq = 0;
    let predom = 'No Definido';
    sistemas.forEach(s => {
      frequency[s] = (frequency[s] || 0) + 1;
      if (frequency[s] > maxFreq) {
        maxFreq = frequency[s];
        predom = s;
      }
    });

    return {
      superficieTotal: supTotal,
      sistemaPredominante: predom
    };
  }

  guardarProductor() {
    this.formIdentificacion.markAllAsTouched();
    this.formDomicilio.markAllAsTouched();
    this.formProgramas.markAllAsTouched();

    const faltantes: string[] = [];

    // Identificación
    if (this.formIdentificacion.get('cCURP')?.hasError('required')) faltantes.push('CURP del Productor (Obligatorio)');
    else if (this.formIdentificacion.get('cCURP')?.invalid) faltantes.push('CURP Inválida (debe tener 18 caracteres)');

    if (this.formIdentificacion.get('cNombre')?.hasError('required')) faltantes.push('Nombre(s) (Obligatorio)');
    if (this.formIdentificacion.get('cPrimerApellido')?.hasError('required')) faltantes.push('Primer Apellido (Obligatorio)');
    if (this.formIdentificacion.get('iCveComunidad')?.hasError('required')) faltantes.push('Comunidad Milpera REDMAÍZ (Obligatoria)');
    if (this.formIdentificacion.get('dFechaIngreso')?.hasError('required')) faltantes.push('Fecha de Ingreso (Obligatoria)');

    // Domicilio
    if (this.formDomicilio.get('iCveEntidadFederativa')?.hasError('required') || !this.formDomicilio.getRawValue().iCveEntidadFederativa) faltantes.push('Entidad Federativa del Domicilio (Obligatoria)');
    if (this.formDomicilio.get('iCveMunicipio')?.hasError('required') || !this.formDomicilio.getRawValue().iCveMunicipio) faltantes.push('Municipio del Domicilio (Obligatorio)');
    if (this.formDomicilio.get('cLocalidad')?.hasError('required') || !this.formDomicilio.get('cLocalidad')?.value) faltantes.push('Localidad del Domicilio (Obligatoria)');
    if (this.modoEstricto) {
      if (this.formDomicilio.get('cTelefonoMovil')?.hasError('required') || !this.formDomicilio.get('cTelefonoMovil')?.value) {
        faltantes.push('Teléfono Móvil (Obligatorio)');
      }
    }
    if (this.formDomicilio.get('cTelefonoMovil')?.value && this.formDomicilio.get('cTelefonoMovil')?.hasError('pattern')) {
      faltantes.push('Teléfono Móvil (debe ser de 10 dígitos)');
    }
    if (this.formIdentificacion.get('cNumIdentificacion')?.invalid) faltantes.push('Número de Identificación Inválido (debe tener 13 digitos)');
    if (this.formDomicilio.get('iCP')?.invalid) faltantes.push('Código Postal Inválido (debe tener 5 digitos)');


    const rawIdentificacion = this.formIdentificacion.getRawValue();
    const curp = rawIdentificacion.cCURP || '';
    if (curp && curp.length === 18) {
      const resVal = this._utilidadService.validarCURPCompleta(curp);
      if (!resVal.valido) {
        faltantes.push(`Estructura de CURP incorrecta: ${resVal.mensaje}`);
      }
    }

    // Comunidad Completa (solo aplica al crear un nuevo productor, no al editar los existentes)
    const esEdicion = !!(this.data && this.data.productor && (this.data.productor.iCveProductor > 0 || this.data.productor.cCURP));
    if (!esEdicion) {
      const idCom = rawIdentificacion.iCveComunidad;
      const comSel = this.listaComunidades.find(c => c.iCveComunidad === idCom);
      const comCompleta = (comSel && (comSel.bComunidadCompleta === true || comSel.bComunidadCompleta === 1)) || this.data?.bComunidadCompleta === true;
      if (comCompleta) {
        faltantes.push('La comunidad seleccionada está declarada como COMPLETA (no admite nuevos registros)');
      }
    }

    // Parcela validaciones
    if (!this.listaParcelas || this.listaParcelas.length === 0) {
      faltantes.push('Debe registrar al menos una Parcela para el productor (Obligatoria)');
    }

    const cveEntidadDomicilio = Number(this.formDomicilio.getRawValue().iCveEntidadFederativa);
    const objEntidadDomicilio = this.listaEntidades.find(e => Number(e.iCveEntidadFederativa) === cveEntidadDomicilio);
    const nombreEntidadDomicilio = objEntidadDomicilio ? (objEntidadDomicilio.cDescEntidadFederativa || objEntidadDomicilio.cEntidad || '') : '';

    const dFechaIngresoRaw = this.formIdentificacion.get('dFechaIngreso')?.value;

    //Validacion de fechas para anexos XVII y XVIII
    if (dFechaIngresoRaw) {
      const dFechaIngreso = new Date(dFechaIngresoRaw);
      dFechaIngreso.setHours(0, 0, 0, 0);
      if (this.dFechaSolicitud) {
        const fechaSolicitud = new Date(this.dFechaSolicitud);
        fechaSolicitud.setHours(0, 0, 0, 0);
        if (fechaSolicitud > dFechaIngreso) {
          faltantes.push(`La fecha de solicitud no puede ser posterior a la fecha de ingreso al programa.`);
        }
      }
      if (this.dFechaCarta) {
        const fechaCarta = new Date(this.dFechaCarta);
        fechaCarta.setHours(0, 0, 0, 0);
        if (fechaCarta > dFechaIngreso) {
          faltantes.push(`La fecha de carta compromiso no puede ser posterior a la fecha de ingreso al programa.`);
        }
      }
    }

    this.listaParcelas.forEach((parc, idx) => {
      const nombrePredio = parc.cNombrePredio ? `"${parc.cNombrePredio}"` : `Parcela #${idx + 1}`;

      // Ubicación mínima
      if (!parc.iCveEntidadFederativa) {
        faltantes.push(`Debe seleccionar la Entidad Federativa para ${nombrePredio}`);
      }
      if (!parc.iCveMunicipio) {
        faltantes.push(`Debe seleccionar el Municipio para ${nombrePredio}`);
      }
      if (!parc.cLocalidad || parc.cLocalidad.trim() === '' || parc.cLocalidad === 'No especificada') {
        faltantes.push(`Debe seleccionar o indicar la Localidad para ${nombrePredio}`);
      }

      // Coordenadas geográficas obligatorias y dentro del territorio mexicano
      if (parc.dLatitud == null || isNaN(Number(parc.dLatitud)) || parc.dLongitud == null || isNaN(Number(parc.dLongitud))) {
        faltantes.push(`Coordenadas geográficas (Latitud y Longitud) en ${nombrePredio} son obligatorias`);
      } else if (!this._utilidadService.coordenadasEnMexico(parc.dLatitud, parc.dLongitud)) {
        faltantes.push(`Las coordenadas de ${nombrePredio} están fuera del territorio mexicano (Lat: 14.0° a 33.5°, Lon: -119.0° a -86.0°)`);
      } else if (parc.buscandoEstado) {
        faltantes.push(`Se está validando la ubicación en el mapa de ${nombrePredio}. Por favor espere un momento.`);
      } else if (!parc.cveEstadoDetectado || parc.estadoDetectado === 'No detectado / Fuera de rango' || parc.estadoDetectado === 'Error de conexión' || parc.estadoDetectado === 'Coordenadas fuera del territorio mexicano' || String(parc.estadoDetectado).toLowerCase() === 'null') {
        faltantes.push(`No se logró identificar ninguna entidad federativa en las coordenadas seleccionadas para ${nombrePredio}. Por favor seleccione una ubicación válida dentro del territorio nacional.`);
      }

      // Superficie obligatoria (> 0 y máx 5 Ha)
      const superficieNum = Number(parc.dSuperficie);
      if (!parc.dSuperficie || isNaN(superficieNum) || superficieNum <= 0) {
        faltantes.push(`Superficie de ${nombrePredio} debe ser mayor a 0 Ha`);
      } else if (superficieNum > 5) {
        faltantes.push(`Superficie de ${nombrePredio} (${parc.dSuperficie} Ha) excede el máximo de 5 Ha`);
      }

      if (dFechaIngresoRaw) {
        const dFechaIngreso = new Date(dFechaIngresoRaw);
        dFechaIngreso.setHours(0, 0, 0, 0);
        if (parc.dFechaVisita) {
          const fechaVisita = new Date(parc.dFechaVisita);
          fechaVisita.setHours(0, 0, 0, 0);
          if (fechaVisita > dFechaIngreso) {
            faltantes.push(`La parcela ${nombrePredio} tiene fecha de visita posterior a la fecha de ingreso al programa.`);
          }
        }

        if (parc.dFechaPresencia) {
          const fechaPresencia = new Date(parc.dFechaPresencia);
          fechaPresencia.setHours(0, 0, 0, 0);
          if (fechaPresencia > dFechaIngreso) {
            faltantes.push(`La parcela ${nombrePredio} tiene fecha de presencia posterior a la fecha de ingreso al programa.`);
          }
        }
      }
      // Entidad coincidente (Evalúa tanto el selector como el punto geolocalizado en mapa)
      const cveEntidadSelect = Number(parc.iCveEntidadFederativa);
      const cveEntidadMapa = Number(parc.cveEstadoDetectado);

      if (cveEntidadDomicilio) {
        if (cveEntidadSelect && cveEntidadSelect !== cveEntidadDomicilio) {
          const objEntidadParcela = this.listaEntidades.find(e => Number(e.iCveEntidadFederativa) === cveEntidadSelect);
          const nombreEntidadParcela = objEntidadParcela ? (objEntidadParcela.cDescEntidadFederativa || objEntidadParcela.cEntidad || '') : `Entidad #${cveEntidadSelect}`;
          faltantes.push(`La Entidad Federativa seleccionada en ${nombrePredio} (${nombreEntidadParcela}) no coincide con la del Domicilio (${nombreEntidadDomicilio})`);
        }
        if (cveEntidadMapa && cveEntidadMapa !== cveEntidadDomicilio) {
          const objEntidadMapa = this.listaEntidades.find(e => Number(e.iCveEntidadFederativa) === cveEntidadMapa);
          const nombreEntidadMapa = objEntidadMapa ? (objEntidadMapa.cDescEntidadFederativa || objEntidadMapa.cEntidad || '') : (parc.estadoDetectado || `Entidad #${cveEntidadMapa}`);
          faltantes.push(`El punto geográfico seleccionado en mapa para ${nombrePredio} (${nombreEntidadMapa}) no coincide con la Entidad del Domicilio (${nombreEntidadDomicilio})`);
        }
      }

      // Porcentaje Maíz Nativo (si se captura valor)
      if (parc.iPorcentajeMaizNativo != null && parc.iPorcentajeMaizNativo !== '') {
        const porcentaje = Number(parc.iPorcentajeMaizNativo);
        if (isNaN(porcentaje) || porcentaje < 0 || porcentaje > 100) {
          faltantes.push(`El "Porcentaje Maíz Nativo (%)" en ${nombrePredio} debe ser un valor entre 0 y 100`);
        }
      }

      // Altitud obligatoria mayor a 0 msnm (tanto en modo flexible como estricto)
      const valAltitud = Number(parc.dAltitud);
      if (parc.dAltitud == null || parc.dAltitud === '' || isNaN(valAltitud) || valAltitud <= 0) {
        faltantes.push(`Capturar la Altitud (msnm) mayor a 0 para ${nombrePredio}`);
      } else if (valAltitud > 4000) {
        faltantes.push(`La Altitud de ${nombrePredio} (${valAltitud} msnm) no puede exceder los 4000 msnm`);
      }

      // Validaciones bajo Modo Estricto (si modoEstricto === true)
      if (this.modoEstricto) {
        // 1. Criterios de Elegibilidad
        if (!parc.bParcelaDentroCobertura || !parc.bParcelaExiste || !parc.bSuperficieCorresponde || 
            !parc.bParcelaDestinaMaiz || !parc.bPersonaDesarrollaActividades) {
          faltantes.push(`Completar los 5 Criterios de Elegibilidad para ${nombrePredio}`);
        }

        // 2. Régimen, Suelo y Características Agronómicas
        if (!parc.iCveTopoforma) faltantes.push(`Seleccionar la Topoforma para ${nombrePredio}`);
        if (!parc.iCveTipoSuelo) faltantes.push(`Seleccionar el Tipo de Suelo para ${nombrePredio}`);
        if (!parc.iCveRegimenHidrico) faltantes.push(`Seleccionar el Régimen Hídrico para ${nombrePredio}`);
        if (!parc.iCveCicloAgricola) faltantes.push(`Seleccionar el Ciclo Agrícola para ${nombrePredio}`);
        if (!parc.iCveEstadoTerreno) faltantes.push(`Seleccionar el Estado del terreno para ${nombrePredio}`);

        // 3. Razas y Variedades de Maíz
        if (!parc.listaRazasMaiz || parc.listaRazasMaiz.length === 0) {
          faltantes.push(`Seleccionar al menos una Raza de Maíz para ${nombrePredio}`);
        }
        if (this.obtenerVariedadesActivas(parc).length === 0) {
          faltantes.push(`Agregar al menos una Variedad de Maíz activa para ${nombrePredio}`);
        }
      }
    });

    if (faltantes.length > 0) {
      const itemsHtml = faltantes.map(f => `<li style="margin-bottom:6px;">${f}</li>`).join('');
      Swal.fire({
        title: 'Formulario Incompleto o con Errores',
        html: `<div style="text-align:left; font-size:14px; color:#333;">
                <p>Para guardar el registro debe corregir o completar los siguientes puntos:</p>
                <ul style="color:#9b2247; font-weight:600; padding-left:20px; max-height: 250px; overflow-y: auto;">
                  ${itemsHtml}
                </ul>
              </div>`,
        icon: 'warning',
        confirmButtonText: 'Entendido',
        confirmButtonColor: '#611323'
      });
      return;
    }

    for (let parc of this.listaParcelas) {
      // Asegurar que el resultado de validación en campo sea la primera opción
      parc.bInformacionVerificada = true;
      parc.bSeDetectaronInconsistencias = false;
      parc.bSeRequiereInformacionAdicional = false;

      // Autocalcular evidencias de campo (máximo 3)
      let countEv = 0;
      if (parc.bFotografiasGeorreferenciadas) countEv++;
      if (parc.bCroquis) countEv++;
      if (parc.bPoligono) countEv++;
      parc.iNumeroEvidencias = countEv;
    }

    this.cargando = true;
    const rawDomicilio = this.formDomicilio.getRawValue();

    // Sincronización lógica de Pueblo Indígena preservando datos si no se modificaron:
    let bPueblo = rawIdentificacion.bPuebloIndigena;
    let idPueblo = rawIdentificacion.iCvePuebloIndigena;
    if (idPueblo && idPueblo > 0) {
      bPueblo = true;
    } else if (!bPueblo && this.data?.productor?.bPuebloIndigena && !this.formIdentificacion.get('bPuebloIndigena')?.dirty) {
      bPueblo = this.data.productor.bPuebloIndigena;
      idPueblo = this.data.productor.iCvePuebloIndigena;
    }

    // Sincronización lógica de Lengua Indígena preservando datos si no se modificaron:
    let bLengua = rawIdentificacion.bHablaLengua;
    let idLengua = rawIdentificacion.iCveLenguaIndigena;
    if (idLengua && idLengua > 0) {
      bLengua = true;
    } else if (!bLengua && this.data?.productor?.bHablaLengua && !this.formIdentificacion.get('bHablaLengua')?.dirty) {
      bLengua = this.data.productor.bHablaLengua;
      idLengua = this.data.productor.iCveLenguaIndigena;
    }

    // Teléfono: Si está vacío pero el productor ya tenía uno y el campo no fue tocado, preservar el existente
    let tel = rawDomicilio.cTelefonoMovil ? rawDomicilio.cTelefonoMovil.trim() : null;
    if (!tel && this.data?.productor?.cTelefonoMovil && !this.formDomicilio.get('cTelefonoMovil')?.dirty) {
      tel = this.data.productor.cTelefonoMovil;
    }

    const modeloProductor = {
      iCveProductor: this.data && this.data.productor ? this.data.productor.iCveProductor : 0,
      iCveComunidad: rawIdentificacion.iCveComunidad,
      cCURP: rawIdentificacion.cCURP.toUpperCase(),
      cNombre: rawIdentificacion.cNombre.toUpperCase(),
      cPrimerApellido: rawIdentificacion.cPrimerApellido.toUpperCase(),
      cSegundoApellido: rawIdentificacion.cSegundoApellido ? rawIdentificacion.cSegundoApellido.toUpperCase() : '',
      iCveSexo: rawIdentificacion.iCveSexo,
      dFechaIngreso: rawIdentificacion.dFechaIngreso,
      bDatosVerificados: rawIdentificacion.bDatosVerificados,
      bPuebloIndigena: bPueblo,
      iCvePuebloIndigena: idPueblo || null,
      bHablaLengua: bLengua,
      iCveLenguaIndigena: idLengua || null,

      iCveEntidadFederativa: rawDomicilio.iCveEntidadFederativa,
      iCveMunicipio: rawDomicilio.iCveMunicipio,
      cLocalidad: rawDomicilio.cLocalidad,
      cClaveGeo: rawDomicilio.cClaveGeo,
      cTelefonoMovil: tel,
      cEmail: rawDomicilio.cEmail ? rawDomicilio.cEmail.trim() : null,
      dFechaSolicitud: this.dFechaSolicitud,
      dFechaCarta: this.dFechaCarta,
      cNumIdentificacion: rawIdentificacion.cNumIdentificacion ? rawIdentificacion.cNumIdentificacion.trim() : null,
      cDomicilio: rawDomicilio.cDomicilio ? rawDomicilio.cDomicilio.trim() : null,
      bActivo: true,
      iCveUsuarioRegistro: this.idUsuario,
      listaParcelas: this.listaParcelas,
      cNumero: rawDomicilio.cNumero ? rawDomicilio.cNumero.trim() : null,
      iCP: rawDomicilio.iCP == "" ? null : rawDomicilio.iCP

    };

    const operacion = modeloProductor.iCveProductor > 0
      ? this._productorService.editar(modeloProductor)
      : this._productorService.crear(modeloProductor);

    operacion.subscribe({
      next: (res) => {
        if (res.status) {
          const idProductor = res.value?.iCveProductor || modeloProductor.iCveProductor;

          const obsProgramas = this.obtenerObservablesProgramas(idProductor);
          const obsParcelas = this.obtenerObservablesParcelas(idProductor);
          const todosLosObservables = [...obsProgramas, ...obsParcelas];

          if (todosLosObservables.length > 0) {
            forkJoin(todosLosObservables).subscribe({
              next: (resultados: any[]) => {
                // console.log("Resultados de guardado de programas/parcelas:", resultados);
                const resultFallido = resultados.find(r => r && r.status === false);
                if (resultFallido) {
                  this._utilidadService.mostrarAlerta("Error al guardar detalles: " + (resultFallido.msg || "Error desconocido"), "Error");
                  this.cargando = false;
                  return;
                }
                this._utilidadService.mostrarAlerta("Productor guardado", "Éxito");
                this.dialogoReferencia.close("true");
              },
              error: (err) => {
                console.error("Error en petición de guardado:", err);
                this._utilidadService.mostrarAlerta("Error al guardar programas o parcelas", "Error");
                this.cargando = false;
              }
            });
          } else {
            this._utilidadService.mostrarAlerta("Productor guardado", "Éxito");
            this.dialogoReferencia.close("true");
          }
        } else {
          this._utilidadService.mostrarAlerta(res.msg, "Error");
          this.cargando = false;
        }
      },
      error: (e) => {
        this._utilidadService.mostrarAlerta(e.error?.msg || "Error al realizar el registro", "Error");
        this.cargando = false;
      }
    });
  }

  actualizarContadorEvidencias(parcela: any) {
    let contador = 0;
    if (parcela.bFotografias) {
      contador++;
    }
    if (parcela.bCroquis) {
      contador++;
    }
    if (parcela.bPoligono) {
      contador++;
    }
    parcela.iNumeroEvidencias = contador;
  }

  obtenerObservablesProgramas(idProductor: number): Observable<any>[] {
    const observables: Observable<any>[] = [];
    const progs = [
      { id: 1, val: this.formProgramas.value.bFertilizantes },
      { id: 2, val: this.formProgramas.value.bProduccion },
      { id: 3, val: this.formProgramas.value.bEstatal },
      { id: 4, val: this.formProgramas.value.bCredito },
      { id: 5, val: this.formProgramas.value.bSemilla },
      { id: 6, val: this.formProgramas.value.bOtros, desc: this.formProgramas.value.cDescripcionOtro }
    ];

    progs.forEach(p => {
      if (p.val) {
        observables.push(
          this._productorService.guardarProductorPrograma({
            iCveProductor: idProductor,
            iCvePrograma: p.id,
            cDescripcionOtro: p.desc || null,
            bActivo: true
          })
        );
      } else {
        observables.push(
          this._productorService.eliminarProductorPrograma(idProductor, p.id)
        );
      }
    });
    return observables;
  }

  obtenerObservablesParcelas(idProductor: number): Observable<any>[] {
    const observables: Observable<any>[] = [];
    const idComunidad = this.formIdentificacion.getRawValue().iCveComunidad;
    this.listaParcelas.forEach(p => {
      p.iCveProductor = idProductor;
      p.iCveComunidad = null;
      p.iCveUsuarioRegistro = this.idUsuario;
      p.iCveSistemaCultivo = 3;

      // Asegurar que la dirección de la parcela coincida
      if (!p.iCveEntidadFederativa) p.iCveEntidadFederativa = this.formDomicilio.getRawValue().iCveEntidadFederativa || 1;
      if (!p.iCveMunicipio) p.iCveMunicipio = this.formDomicilio.value.iCveMunicipio || 1;
      if (!p.cLocalidad || p.cLocalidad === 'No especificada') p.cLocalidad = this.formDomicilio.value.cLocalidad || 'No especificada';
      if (!p.cClaveGeo) p.cClaveGeo = this.formDomicilio.getRawValue().cClaveGeo || '';

      const saveParcelaObs = p.iCveParcela > 0
        ? this._productorService.editarParcela(p)
        : this._productorService.crearParcela(p);

      const chainedObs = saveParcelaObs.pipe(
        switchMap(res => {
          if (res.status) {
            const iCveParcela = res.value?.iCveParcela || p.iCveParcela;
            const subSaves: Observable<any>[] = [];

            // Guardar variedades
            if (p.listaVariedades) {
              p.listaVariedades.forEach((v: any) => {
                v.iCveParcela = iCveParcela;
                if (v.cNombreLocal) v.cNombreLocal = v.cNombreLocal.toUpperCase();
                if (v.cColorGrano) v.cColorGrano = v.cColorGrano.toUpperCase();
                if (v.iCveParcelaVariedad > 0) {
                  if (v.bEliminado) {
                    subSaves.push(this._productorService.eliminarVariedad(v.iCveParcelaVariedad));
                  } else {
                    subSaves.push(this._productorService.editarVariedad(v));
                  }
                } else if (!v.bEliminado) {
                  subSaves.push(this._productorService.crearVariedad(v));
                }
              });
            }

            // Guardar cultivos asociados
            const cult = p.cultivosAsociados;
            if (cult) {
              cult.iCveParcela = iCveParcela;
              if (cult.iCveParcelaCultivoAsociado > 0) {
                subSaves.push(this._productorService.editarCultivoAsociado(cult));
              } else {
                subSaves.push(this._productorService.crearCultivoAsociado(cult));
              }
            }

            if (subSaves.length > 0) {
              return forkJoin(subSaves).pipe(
                switchMap((subResults: any[]) => {
                  const failedSub = subResults.find(sr => sr && sr.status === false);
                  if (failedSub) {
                    return of({ status: false, msg: failedSub.msg || "Error al guardar variedades o cultivos asociados" });
                  }
                  return of({ status: true });
                })
              );
            } else {
              return of({ status: true });
            }
          }
          return of({ status: false, msg: res.msg || "Error al guardar parcela" });
        })
      );

      observables.push(chainedObs);
    });
    return observables;
  }

  getNombreCultivo(id: number): string {
    const item = this.listaOtrosCultivos.find(c => c.iCveCultivo === id);
    return item ? item.cDescCultivo : '';
  }

  descargarAnexo3(iCveParcela: number) {
    if (!iCveParcela || iCveParcela === 0) {
      this._utilidadService.mostrarAlerta('Debe guardar la parcela antes de generar el Anexo III (DOCX).', 'warning');
      return;
    }

    const parc = this.listaParcelas.find(p => p.iCveParcela === iCveParcela);
    if (parc) {
      const faltantes: string[] = [];

      // 1. Criterios de Elegibilidad
      if (!parc.bParcelaDentroCobertura || !parc.bParcelaExiste || !parc.bSuperficieCorresponde || 
          !parc.bParcelaDestinaMaiz || !parc.bPersonaDesarrollaActividades) {
        faltantes.push('Completar los 5 Criterios de Elegibilidad');
      }

      // 2. Régimen, Suelo y Características Agronómicas
      if (!parc.iCveTopoforma) faltantes.push('Seleccionar la Topoforma');
      if (!parc.iCveTipoSuelo) faltantes.push('Seleccionar el Tipo de Suelo');
      if (!parc.iCveRegimenHidrico) faltantes.push('Seleccionar el Régimen Hídrico');
      if (!parc.iCveCicloAgricola) faltantes.push('Seleccionar el Ciclo Agrícola');
      if (!parc.iCveEstadoTerreno) faltantes.push('Seleccionar el Estado del terreno');

      // 3. Altitud válida mayor a 0
      const valAltitud = Number(parc.dAltitud);
      if (parc.dAltitud == null || parc.dAltitud === '' || isNaN(valAltitud) || valAltitud <= 0) {
        faltantes.push('Capturar la Altitud (msnm) mayor a 0');
      }

      // 4. Razas y Variedades de Maíz
      if (!parc.listaRazasMaiz || parc.listaRazasMaiz.length === 0) {
        faltantes.push('Seleccionar al menos una Raza de Maíz');
      }
      if (this.obtenerVariedadesActivas(parc).length === 0) {
        faltantes.push('Agregar al menos una Variedad de Maíz activa');
      }

      if (faltantes.length > 0) {
        const itemsHtml = faltantes.map(f => `<li style="margin-bottom:6px;">${f}</li>`).join('');
        Swal.fire({
          title: 'Información Incompleta para Anexo III',
          html: `<div style="text-align:left; font-size:14px; color:#333;">
                  <p>Para emitir la <strong>Validación Territorial de Parcela (Anexo III)</strong>, la parcela debe contar con todos sus datos técnicos completos:</p>
                  <ul style="color:#9b2247; font-weight:600; padding-left:20px; max-height: 250px; overflow-y: auto;">
                    ${itemsHtml}
                  </ul>
                </div>`,
          icon: 'warning',
          confirmButtonText: 'Entendido',
          confirmButtonColor: '#611323'
        });
        return;
      }
    }

    this.cargando = true;
    this._comunidadesService.generarValidacionTerritorialParcelaAnexoIIIPdf(iCveParcela).subscribe({
      next: (blob: Blob) => {
        saveAs(blob, `Validacion_Territorial_Parcela_AnexoIII_${iCveParcela}.docx`);
        this._utilidadService.mostrarAlerta('Anexo III (Validación Territorial de Parcela DOCX) generado con éxito.', 'exito');
        this.cargando = false;
      },
      error: (err) => {
        console.error(err);
        this.cargando = false;
        this._utilidadService.mostrarAlerta('Error al generar el DOCX de la Validación Territorial de Parcela (Anexo III)', 'error');
      }
    });
  }

  confirmarEliminarParcela(index: number) {
    if (this.listaParcelas.length <= 1) {
      this._utilidadService.mostrarAlerta('Un productor debe tener al menos una parcela asignada.', 'warning');
      return;
    }
    const parcela = this.listaParcelas[index];
    const nombre = parcela?.cNombrePredio || `Parcela ${index + 1}`;
    Swal.fire({
      title: '¿Eliminar parcela?',
      text: `Se eliminará "${nombre}". Esta acción no se puede deshacer.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Sí, eliminar parcela',
      cancelButtonText: 'Cancelar'
    }).then((res) => {
      if (res.isConfirmed) {
        this.eliminarParcela(index);
      }
    });
  }

  evaluarEstadoProductorActual(): { estado: string, color: string, bg: string, pendientes: { label: string, campo: string }[] } {
    const pendientes: { label: string, campo: string }[] = [];
    const prod = this.data?.productor;

    const curpVal = this.formIdentificacion?.get('cCURP')?.value;
    if (!curpVal || curpVal.trim().length !== 18 || !this.curpValida) {
      pendientes.push({ label: 'CURP válida (18 caracteres)', campo: 'cCURP' });
    }

    const nom = this.formIdentificacion?.get('cNombre')?.value;
    const ap1 = this.formIdentificacion?.get('cPrimerApellido')?.value;
    if (!nom || !nom.trim() || !ap1 || !ap1.trim()) {
      pendientes.push({ label: 'Nombre y Primer Apellido', campo: 'cNombre' });
    }

    const tel = this.formDomicilio?.get('cTelefonoMovil')?.value;
    if (!tel || String(tel).trim().length !== 10) {
      pendientes.push({ label: 'Teléfono (10 dígitos)', campo: 'cTelefonoMovil' });
    }

    const parcelasValidas = (this.listaParcelas || []).filter(p => p.dLatitud && p.dLongitud && Number(p.dLatitud) !== 0 && Number(p.dLongitud) !== 0);
    if (parcelasValidas.length === 0) {
      pendientes.push({ label: 'Al menos una parcela con coordenadas', campo: 'parcelas' });
    }

    if (prod?.bTieneObservacion || prod?.bObservado || prod?.iTotalRechazados > 0) {
      return {
        estado: 'Con observación',
        color: '#dc2626',
        bg: '#fef2f2',
        pendientes: pendientes.length > 0 ? pendientes : [{ label: 'Revisar observaciones en expediente', campo: 'documentos' }]
      };
    }

    if (prod?.bCorregido || prod?.bEnRevision) {
      return {
        estado: 'Corregido',
        color: '#ea8a2e',
        bg: '#fffbeb',
        pendientes: [{ label: 'Documentos corregidos en espera de validación', campo: 'documentos' }]
      };
    }

    if (pendientes.length > 0) {
      return {
        estado: 'Incompleto',
        color: '#94a3b8',
        bg: '#f8fafc',
        pendientes
      };
    }

    return {
      estado: 'Completo',
      color: '#1e7a46',
      bg: '#f0fdf4',
      pendientes: []
    };
  }

  enfocarCampo(campo: string) {
    if (campo === 'cCURP' || campo === 'cNombre') {
      const el = document.querySelector(`input[formcontrolname="${campo}"]`) as HTMLElement;
      if (el) {
        el.focus();
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } else if (campo === 'cTelefonoMovil') {
      const el = document.querySelector(`input[formcontrolname="cTelefonoMovil"]`) as HTMLElement;
      if (el) {
        el.focus();
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } else if (campo === 'parcelas') {
      const el = document.getElementById('seccionParcelas');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } else if (campo === 'documentos') {
      const el = document.getElementById('seccionExpediente');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }
}
