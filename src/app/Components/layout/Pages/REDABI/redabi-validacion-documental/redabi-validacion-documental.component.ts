import { Component, OnInit, OnDestroy, ViewChild, TemplateRef, AfterViewInit, HostListener } from '@angular/core';
import { FormControl } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { Subject, ReplaySubject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import { TecnicosService } from 'src/app/Services/tecnicos.service';
import { ComunidadesService } from 'src/app/Services/comunidades.service';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { MatDialog } from '@angular/material/dialog';
import { RedabiPdfViewerDialogComponent } from '../redabi-pdf-viewer-dialog/redabi-pdf-viewer-dialog.component';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-redabi-validacion-documental',
  templateUrl: './redabi-validacion-documental.component.html',
  styleUrls: ['./redabi-validacion-documental.component.css'],
  standalone: false
})
export class RedabiValidacionDocumentalComponent implements OnInit, AfterViewInit, OnDestroy {

  // Roles & Session properties
  idRol: number = 0;
  idUsuarioActual: number = 0;
  idTecnico: number = 0;
  idEntidadFederativa: number | null = null;

  // Locks depending on role
  bloquearFiltroEntidad: boolean = false;
  bloquearFiltroTecnico: boolean = false;

  // Upper Bar Filters
  filtroEntidad: number | null = null;
  filtroMunicipio: number | null = null;
  filtroTecnico: number | null = null;
  filtroComunidad: number | null = null;
  filtroEstatusTecnico: string | null = null;
  filtroExpedienteCompleto: string | null = null;
  filtroCURP: string = '';
  filtroClaveComunidad: string = '';
  filtroTextoComunidad: string = '';
  soloActivos: boolean = false;

  // Catalogs
  listaEntidades: any[] = [];
  listaMunicipios: any[] = [];
  listaTecnicos: any[] = [];
  todosLosTecnicos: any[] = [];
  listaComunidades: any[] = [];
  listaEstatusTecnico: string[] = ['BORRADOR', 'CAPTURADO', 'EN REVISIÓN', 'VALIDADO', 'OBSERVADO'];

  // ngx-mat-select-search: FilterControls
  public filterCtrlEntidad: FormControl = new FormControl();
  public filterCtrlMunicipio: FormControl = new FormControl();
  public filterCtrlTecnico: FormControl = new FormControl();
  public filterCtrlComunidad: FormControl = new FormControl();

  // ngx-mat-select-search: Filtered ReplaySubjects
  public filteredEntidades: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredMunicipios: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredTecnicos: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredComunidades: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);

  protected _onDestroy = new Subject<void>();

  // Data from backend
  loading: boolean = false;
  datosCargados: boolean = false;
  requiereFiltroInicial: boolean = true;
  filtroSemaforoIzquierdo: string = 'todas';
  comunidades: any[] = [];
  productores: any[] = [];

  // Split View Active Community Selection
  comunidadesFiltradas: any[] = [];
  comunidadSeleccionada: any = null;
  productoresDeComunidad: any[] = [];

  // Table DataSources for Panels
  dataSourceComunidades = new MatTableDataSource<any>([]);
  dataSourceProductores = new MatTableDataSource<any>([]);
  displayedColumnsProductores: string[] = ['idProductor', 'cNombreProductor', 'cCURP', 'cSexo', 'iTotalCargados', 'valEstatal', 'valNC', 'acciones'];

  get comunidadesPaginadas(): any[] {
    if (!this.paginatorComunidades || !this.paginatorComunidades.pageSize) {
      return this.comunidadesFiltradas.slice(0, 10);
    }
    const pageSize = this.paginatorComunidades.pageSize;
    const startIndex = (this.paginatorComunidades.pageIndex || 0) * pageSize;
    return this.comunidadesFiltradas.slice(startIndex, startIndex + pageSize);
  }

  @ViewChild('paginatorComunidades') paginatorComunidades!: MatPaginator;
  @ViewChild('sortComunidades') sortComunidades!: MatSort;
  @ViewChild('paginatorProductores') paginatorProductores!: MatPaginator;
  @ViewChild('sortProductores') sortProductores!: MatSort;

  // KPIs
  kpiCumplimientoComunidades: number = 0;
  kpiCumplimientoProductores: number = 0;
  kpiCumplimientoGlobal: number = 0;
  totalComunidadesValidadas: number = 0;
  totalComunidadesCompletas: number = 0;
  totalProductoresValidados: number = 0;
  totalProductoresCompletos: number = 0;
  filteredComunidadesTotal: number = 0;
  filteredProductoresTotal: number = 0;

  // Modal Properties
  @ViewChild('documentosDialog') documentosDialog!: TemplateRef<any>;
  modalTitle: string = '';
  modalLoading: boolean = false;
  modalTiposDoc: any[] = [];
  modalDocsSubidos: any[] = [];
  modalIsProductor: boolean = false;
  modalCurpOrClave: string = '';
  selectedRowModal: any = null;

  constructor(
    private http: HttpClient,
    private route: ActivatedRoute,
    private _utilidadService: UtilidadService,
    private _unidadesService: UnidadesService,
    private _tecnicosService: TecnicosService,
    private _comunidadesService: ComunidadesService,
    private dialog: MatDialog
  ) { }

  ngOnInit(): void {
    this.cargarSesion();
    this.inicializarFiltrosBusqueda();
    this.cargarCatalogos();
    if (this.filtroEntidad || this.filtroTecnico) {
      this.cargarDatos();
    } else {
      this.loading = false;
      this.requiereFiltroInicial = true;
    }
  }

  ngAfterViewInit(): void {
    this.dataSourceComunidades.paginator = this.paginatorComunidades;
    this.dataSourceComunidades.sort = this.sortComunidades;
    this.dataSourceProductores.paginator = this.paginatorProductores;
    this.dataSourceProductores.sort = this.sortProductores;
  }

  ngOnDestroy(): void {
    this._onDestroy.next();
    this._onDestroy.complete();
  }

  formatIdProductor(prod: any): string {
    const año = prod.iAñoRegistro || 2026;
    const id = this.padClave(prod.iCveProductor, 7);
    return `PROD-${año}-${id}`;
  }

  cargarSesion() {
    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    this.idRol = usuario.iCveRol || 0;
    this.idUsuarioActual = usuario.iCveUsuario || 0;
    this.idTecnico = usuario.iCveTecnico || 0;
    this.idEntidadFederativa = usuario.iCveEntidadFederativa || null;

    if (this.idRol === 2 || this.idRol === 12 || this.idRol === 13) {
      if (this.idEntidadFederativa && this.idEntidadFederativa > 0) {
        this.filtroEntidad = this.idEntidadFederativa;
        this.bloquearFiltroEntidad = true;
      }
      this.bloquearFiltroTecnico = false;
      this.filtroTecnico = null;
    } else if (this.idRol === 1) {
      if (this.idTecnico > 0) {
        this.filtroTecnico = this.idTecnico;
        this.bloquearFiltroTecnico = true;
      }
      if (this.idEntidadFederativa && this.idEntidadFederativa > 0) {
        this.filtroEntidad = this.idEntidadFederativa;
        this.bloquearFiltroEntidad = true;
      }
    } else if (this.idRol === 0 || this.idRol === 6 || this.idRol === 3 || this.idRol === 4 || this.idRol === 14) {
      this.bloquearFiltroEntidad = false;
      this.bloquearFiltroTecnico = false;
      this.filtroTecnico = null;
    } else if (this.idTecnico > 0) {
      this.filtroTecnico = this.idTecnico;
      this.bloquearFiltroTecnico = true;
      this.filtroEntidad = this.idEntidadFederativa;
      this.bloquearFiltroEntidad = true;
    }
  }

  padClave(num: any, size: number): string {
    let s = num + "";
    while (s.length < size) s = "0" + s;
    return s;
  }

  cargarCatalogos() {
    // 1. Entidades
    this._unidadesService.Leer_CatEntidadFederativa().subscribe({
      next: (res) => {
        if (res.status) {
          this.listaEntidades = (res.value || []).map((e: any) => ({
            ...e,
            cDescEntidadFederativa: `${this.padClave(e.iCveEntidadFederativa, 2)} - ${e.cDescEntidadFederativa}`
          }));
          this.filteredEntidades.next(this.listaEntidades.slice());
          if (this.filtroEntidad) {
            this.cargarMunicipios();
          }
        }
      }
    });

    // 2. Técnicos
    this._tecnicosService.REDABI_Leer_Lista_V_DatosTecnico({}).subscribe({
      next: (res) => {
        if (res.status) {
          this.todosLosTecnicos = res.value || [];
          this.filtrarTecnicosPorEntidad();
        }
      }
    });

    // 3. Comunidades para select de filtro
    this._comunidadesService.lista(this.filtroTecnico || undefined).subscribe({
      next: (res) => {
        if (res.status) {
          const list = res.value || [];
          if (this.idEntidadFederativa && this.bloquearFiltroEntidad) {
            this.listaComunidades = list.filter((c: any) => Number(c.iCveEntidadFederativa) === Number(this.idEntidadFederativa));
          } else {
            this.listaComunidades = list;
          }
          this.filteredComunidades.next(this.listaComunidades.slice());
        }
      }
    });
  }

  cargarMunicipios() {
    if (this.filtroEntidad) {
      this._unidadesService.Leer_CatMunicipios(this.filtroEntidad).subscribe({
        next: (res) => {
          if (res.status) {
            this.listaMunicipios = (res.value || []).map((m: any) => ({
              ...m,
              cDescMunicipio: `${this.padClave(m.iCveMunicipio, 3)} - ${m.cDescMunicipio}`
            }));
            this.filteredMunicipios.next(this.listaMunicipios.slice());
          }
        }
      });
    } else {
      this.listaMunicipios = [];
      this.filteredMunicipios.next([]);
    }
  }

  filtrarTecnicosPorEntidad() {
    if (this.filtroEntidad) {
      this.listaTecnicos = this.todosLosTecnicos.filter((t: any) => Number(t.iCveEntidadFederativa) === Number(this.filtroEntidad));
    } else {
      this.listaTecnicos = this.todosLosTecnicos;
    }
    this.filteredTecnicos.next(this.listaTecnicos.slice());
  }

  inicializarFiltrosBusqueda() {
    this.filterCtrlEntidad.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      this.filterList(this.filterCtrlEntidad, this.listaEntidades, this.filteredEntidades, 'cDescEntidadFederativa');
    });
    this.filterCtrlMunicipio.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      this.filterList(this.filterCtrlMunicipio, this.listaMunicipios, this.filteredMunicipios, 'cDescMunicipio');
    });
    this.filterCtrlTecnico.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      const search = this.normalizeStr(this.filterCtrlTecnico.value || '');
      this.filteredTecnicos.next(this.listaTecnicos.filter((t: any) => {
        const val = `${t.cNombre || ''} ${t.cPrimerApellido || ''} ${t.cSegundoApellido || ''}`;
        return this.normalizeStr(val).includes(search);
      }));
    });
    this.filterCtrlComunidad.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      this.filterList(this.filterCtrlComunidad, this.listaComunidades, this.filteredComunidades, 'cNombreComunidad');
    });
  }

  private filterList(ctrl: FormControl, source: any[], subject: ReplaySubject<any[]>, field: string): void {
    if (!source) return;
    let search = ctrl.value;
    if (!search) { subject.next(source.slice()); return; }
    search = this.normalizeStr(search);
    subject.next(source.filter(item => {
      const val = item[field];
      return val && this.normalizeStr(val.toString()).includes(search);
    }));
  }

  private normalizeStr(str: string): string {
    return str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  onEntidadChange() {
    this.filtroMunicipio = null;
    this.filtroTecnico = null;
    this.filtroComunidad = null;
    this.filtroTextoComunidad = '';
    this.cargarMunicipios();
    this.filtrarTecnicosPorEntidad();
    this.cargarDatos();
  }

  onMunicipioChange() {
    this.aplicarFiltrosLocales();
  }

  onEstatusTecnicoChange() {
    this.aplicarFiltrosLocales();
  }

  onExpedienteCompletoChange() {
    this.aplicarFiltrosLocales();
  }

  onCURPChange() {
    this.actualizarProductoresDeComunidad();
  }

  onClaveComunidadChange() {
    this.aplicarFiltrosLocales();
  }

  onTecnicoChange() {
    this.filtroComunidad = null;
    this._comunidadesService.lista(this.filtroTecnico || undefined).subscribe({
      next: (res) => {
        if (res.status) {
          const list = res.value || [];
          if (this.filtroEntidad) {
            this.listaComunidades = list.filter((c: any) => Number(c.iCveEntidadFederativa) === Number(this.filtroEntidad));
          } else {
            this.listaComunidades = list;
          }
        }
      }
    });
    this.cargarDatos();
  }

  onComunidadChange() {
    this.cargarDatos();
  }

  limpiarFiltros() {
    if (!this.bloquearFiltroEntidad) {
      this.filtroEntidad = null;
      this.listaMunicipios = [];
    }
    this.filtroMunicipio = null;
    if (!this.bloquearFiltroTecnico) this.filtroTecnico = null;
    this.filtroComunidad = null;
    this.filtroEstatusTecnico = null;
    this.filtroExpedienteCompleto = null;
    this.filtroCURP = '';
    this.filtroClaveComunidad = '';
    this.filtroTextoComunidad = '';
    this.filtroSemaforoIzquierdo = 'todas';
    this.filtrarTecnicosPorEntidad();

    if (this.filtroEntidad || this.filtroTecnico) {
      this.cargarDatos();
    } else {
      this.comunidades = [];
      this.productores = [];
      this.comunidadesFiltradas = [];
      this.comunidadSeleccionada = null;
      this.productoresDeComunidad = [];
      this.dataSourceProductores.data = [];
      this.datosCargados = false;
      this.requiereFiltroInicial = true;
      this.loading = false;
      this.aplicarFiltrosLocales();
    }
  }

  cargarDatos() {
    this.requiereFiltroInicial = false;
    this.loading = true;
    
    let url = `${environment.endpoint}Documentos/ObtenerRastreoDocumental?`;
    if (this.filtroTecnico) url += `iCveTecnico=${this.filtroTecnico}&`;
    if (this.filtroEntidad) url += `iCveEntidadFederativa=${this.filtroEntidad}&`;
    if (this.filtroComunidad) url += `iCveComunidad=${this.filtroComunidad}&`;

    this.http.get<any>(url).subscribe({
      next: (res) => {
        this.datosCargados = true;
        if (res.status && res.value) {
          this.comunidades = res.value.comunidades || [];
          this.productores = res.value.productores || [];

          const statSet = new Set<string>();
          this.comunidades.forEach(c => { if (c.cEstatusOperacionTecnico) statSet.add(c.cEstatusOperacionTecnico); });
          this.productores.forEach(p => { if (p.cEstatusOperacionTecnico) statSet.add(p.cEstatusOperacionTecnico); });
          this.listaEstatusTecnico = Array.from(statSet).sort();

          this.precalcularResumenProductores();
          this.aplicarFiltrosLocales();
        } else {
          this.comunidades = [];
          this.productores = [];
          this.aplicarFiltrosLocales();
        }
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this._utilidadService.mostrarAlerta('Error al cargar la información documental para validación', 'error');
      }
    });
  }

  precalcularResumenProductores() {
    const mapResumen = new Map<number, { verdes: number; amarillos: number; rojos: number }>();
    
    this.productores.forEach(p => {
      const comId = Number(p.iCveComunidad);
      if (!mapResumen.has(comId)) {
        mapResumen.set(comId, { verdes: 0, amarillos: 0, rojos: 0 });
      }
      const res = mapResumen.get(comId)!;
      const estEst = this.esValidadoEstatal(p);
      const estNC = this.esValidadoNC(p);
      if (estEst && estNC) res.verdes++;
      else if (estEst && !estNC) res.amarillos++;
      else res.rojos++;
    });

    this.comunidades.forEach(c => {
      const comId = Number(c.iCveComunidad);
      c.resumenProductores = mapResumen.get(comId) || { verdes: 0, amarillos: 0, rojos: 0 };
    });
  }

  obtenerEstadoSemaforo(item: any): string {
    const req = item?.iTotalRequeridos || 0;
    const carg = item?.iTotalCargados || 0;
    if (req > 0 && carg >= req) return 'validada';
    if (carg > 0) return 'revision';
    return 'pendiente';
  }

  // Lógica de Semáforo de 3 Niveles
  esValidadoEstatal(item: any): boolean {
    const totalCarg = item?.iTotalCargados || 0;
    const valEst = item?.iValidadosEstatal || 0;
    return totalCarg > 0 && valEst >= totalCarg;
  }

  esValidadoNC(item: any): boolean {
    const totalCarg = item?.iTotalCargados || 0;
    const valNC = item?.iValidadosNC || 0;
    return totalCarg > 0 && valNC >= totalCarg;
  }

  obtenerColorEstatal(item: any): string {
    return this.esValidadoEstatal(item) ? '#136b47' : '#8f6404';
  }

  obtenerColorNC(item: any): string {
    return this.esValidadoNC(item) ? '#136b47' : '#8f6404';
  }

  obtenerColorSemaforo(item: any): string {
    if (!item) return '#d0342c';
    const valEst = this.esValidadoEstatal(item);
    const valNC = this.esValidadoNC(item);

    // 1. VERDE: Si tiene AMBAS validaciones completas (Estatal y NC)
    if (valEst && valNC) {
      return '#1e8a5f';
    }
    // 2. AMARILLO: Si YA tiene la Estatal aprobada pero AÚN NO tiene la NC
    if (valEst && !valNC) {
      return '#e0a012';
    }
    // 3. ROJO: Si no tiene documentos O si la Estatal NO ha sido aprobada
    return '#d0342c';
  }

  obtenerHaloSemaforo(item: any): string {
    const color = this.obtenerColorSemaforo(item);
    if (color === '#1e8a5f') return '#e6f4ec';
    if (color === '#e0a012') return '#fdf3dd';
    return '#fdeceb';
  }

  getClaseEstatusOperacion(estatus: string | null, iCveEstatus?: number | null): string {
    // iCveEstatusOperacion = 12 = ACTIVO (verde)
    if (iCveEstatus === 12) return 'badge-aprobado';
    if (!estatus) return 'badge-pendiente';
    const e = estatus.toUpperCase();
    if (e.includes('VALID')) return 'badge-aprobado';
    if (e.includes('OBSERV') || e.includes('RECHAZ')) return 'badge-observado';
    if (e.includes('CAPTUR') || e.includes('REVIS')) return 'badge-en-proceso';
    return 'badge-pendiente';
  }

  contarProductoresDeComunidad(iCveComunidad: number): { verdes: number; amarillos: number; rojos: number } {
    const com = this.comunidades.find(c => Number(c.iCveComunidad) === Number(iCveComunidad));
    return com?.resumenProductores || { verdes: 0, amarillos: 0, rojos: 0 };
  }

  seleccionarComunidad(com: any) {
    this.comunidadSeleccionada = com;
    this.actualizarProductoresDeComunidad();
  }

  actualizarProductoresDeComunidad() {
    if (!this.comunidadSeleccionada) {
      this.productoresDeComunidad = [];
      this.dataSourceProductores.data = [];
      return;
    }
    let prods = this.productores.filter(p => Number(p.iCveComunidad) === Number(this.comunidadSeleccionada.iCveComunidad));

    // Filtro por CURP / Texto Productor en panel derecho
    if (this.filtroCURP && this.filtroCURP.trim() !== '') {
      const q = this.filtroCURP.trim().toUpperCase();
      prods = prods.filter(p =>
        (p.cNombreProductor && p.cNombreProductor.toUpperCase().includes(q)) ||
        (p.cCURP && p.cCURP.toUpperCase().includes(q))
      );
    }
    this.productoresDeComunidad = prods;
    this.dataSourceProductores.data = prods;
    setTimeout(() => {
      if (this.paginatorProductores) {
        this.dataSourceProductores.paginator = this.paginatorProductores;
        this.dataSourceProductores.paginator.firstPage();
      }
      if (this.sortProductores) {
        this.dataSourceProductores.sort = this.sortProductores;
      }
    });
  }

  aplicarFiltrosLocales() {
    let filteredCom = [...this.comunidades];
    let filteredProd = [...this.productores];

    // Filtro municipio
    if (this.filtroMunicipio) {
      filteredCom = filteredCom.filter(c => Number(c.iCveMunicipio) === Number(this.filtroMunicipio));
      filteredProd = filteredProd.filter(p => Number(p.iCveMunicipio) === Number(this.filtroMunicipio));
    }

    // Filtro estatus técnico
    if (this.filtroEstatusTecnico) {
      filteredCom = filteredCom.filter(c => c.cEstatusOperacionTecnico === this.filtroEstatusTecnico);
      filteredProd = filteredProd.filter(p => p.cEstatusOperacionTecnico === this.filtroEstatusTecnico);
    }

    // Filtro expediente completo
    if (this.filtroExpedienteCompleto) {
      if (this.filtroExpedienteCompleto === 'SI') {
        filteredCom = filteredCom.filter(c => c.iTotalRequeridos > 0 && c.iTotalCargados === c.iTotalRequeridos);
        filteredProd = filteredProd.filter(p => p.iTotalRequeridos > 0 && p.iTotalCargados === p.iTotalRequeridos);
      } else if (this.filtroExpedienteCompleto === 'NO') {
        filteredCom = filteredCom.filter(c => c.iTotalRequeridos === 0 || c.iTotalCargados !== c.iTotalRequeridos);
        filteredProd = filteredProd.filter(p => p.iTotalRequeridos === 0 || p.iTotalCargados !== p.iTotalRequeridos);
      }
    }

    // Filtro clave comunidad
    if (this.filtroClaveComunidad && this.filtroClaveComunidad.trim() !== '') {
      const claveVal = this.filtroClaveComunidad.trim().toUpperCase();
      filteredCom = filteredCom.filter(c => c.cClaveComunidad && c.cClaveComunidad.toUpperCase().includes(claveVal));
      filteredProd = filteredProd.filter(p => p.cClaveComunidad && p.cClaveComunidad.toUpperCase().includes(claveVal));
    }

    // Filtro texto buscador panel izquierdo
    if (this.filtroTextoComunidad && this.filtroTextoComunidad.trim() !== '') {
      const comVal = this.filtroTextoComunidad.trim().toUpperCase();
      filteredCom = filteredCom.filter(c =>
        (c.cNombreComunidad && c.cNombreComunidad.toUpperCase().includes(comVal)) ||
        (c.cClaveComunidad && c.cClaveComunidad.toUpperCase().includes(comVal)) ||
        (c.cNombreTecnico && c.cNombreTecnico.toUpperCase().includes(comVal))
      );
    }

    // Filtro semáforo del panel izquierdo ('todas', 'validada_estatal', 'validada_nc', 'revision', 'pendiente')
    if (this.filtroSemaforoIzquierdo && this.filtroSemaforoIzquierdo !== 'todas') {
      if (this.filtroSemaforoIzquierdo === 'validada_estatal') {
        filteredCom = filteredCom.filter(c => this.esValidadoEstatal(c));
      } else if (this.filtroSemaforoIzquierdo === 'validada_nc') {
        filteredCom = filteredCom.filter(c => this.esValidadoNC(c));
      } else if (this.filtroSemaforoIzquierdo === 'revision') {
        filteredCom = filteredCom.filter(c => this.obtenerEstadoSemaforo(c) === 'revision');
      } else if (this.filtroSemaforoIzquierdo === 'pendiente') {
        filteredCom = filteredCom.filter(c => this.obtenerEstadoSemaforo(c) === 'pendiente');
      }
    }

    // Filtro Solo Activos: iCveEstatusOperacionTecnico === 12
    if (this.soloActivos) {
      filteredCom = filteredCom.filter(c => c.iCveEstatusOperacionTecnico === 12);
    }

    this.comunidadesFiltradas = filteredCom;
    this.dataSourceComunidades.data = filteredCom;
    if (this.paginatorComunidades) {
      this.paginatorComunidades.firstPage();
    }

    // Auto-seleccionar primera comunidad si la actual se filtró
    if (this.comunidadesFiltradas.length > 0) {
      if (!this.comunidadSeleccionada || !this.comunidadesFiltradas.some(c => Number(c.iCveComunidad) === Number(this.comunidadSeleccionada.iCveComunidad))) {
        this.seleccionarComunidad(this.comunidadesFiltradas[0]);
      } else {
        this.actualizarProductoresDeComunidad();
      }
    } else {
      this.comunidadSeleccionada = null;
      this.productoresDeComunidad = [];
      this.dataSourceProductores.data = [];
    }

    // Calcular KPIs Globales
    this.filteredComunidadesTotal = filteredCom.length;
    this.totalComunidadesValidadas = filteredCom.filter(c => this.esValidadoEstatal(c) && this.esValidadoNC(c)).length;
    this.totalComunidadesCompletas = filteredCom.filter(c => c.iTotalRequeridos > 0 && c.iTotalCargados === c.iTotalRequeridos).length;
    this.kpiCumplimientoComunidades = this.filteredComunidadesTotal > 0 ? Math.round((this.totalComunidadesValidadas / this.filteredComunidadesTotal) * 100) : 0;

    const comunidadesVisibles = new Set(filteredCom.map(c => c.iCveComunidad));
    const prodValid = filteredProd.filter(p => comunidadesVisibles.has(p.iCveComunidad));
    this.filteredProductoresTotal = prodValid.length;
    this.totalProductoresValidados = prodValid.filter(p => this.esValidadoEstatal(p) && this.esValidadoNC(p)).length;
    this.totalProductoresCompletos = prodValid.filter(p => p.iTotalRequeridos > 0 && p.iTotalCargados === p.iTotalRequeridos).length;
    this.kpiCumplimientoProductores = this.filteredProductoresTotal > 0 ? Math.round((this.totalProductoresValidados / this.filteredProductoresTotal) * 100) : 0;

    const totalReq = filteredCom.reduce((a, b) => a + (b.iTotalRequeridos || 0), 0) + prodValid.reduce((a, b) => a + (b.iTotalRequeridos || 0), 0);
    const totalCarg = filteredCom.reduce((a, b) => a + (b.iTotalCargados || 0), 0) + prodValid.reduce((a, b) => a + (b.iTotalCargados || 0), 0);
    this.kpiCumplimientoGlobal = totalReq > 0 ? Math.round((totalCarg / totalReq) * 100) : 0;
  }

  // Modal para ver y validar documentos
  abrirModalDocumentos(item: any, isProductor: boolean) {
    this.modalIsProductor = isProductor;
    this.selectedRowModal = item;
    if (isProductor) {
      this.modalTitle = `Validación Documental - Productor: ${item.cNombreProductor}`;
      this.modalCurpOrClave = item.cCURP || '';
    } else {
      this.modalTitle = `Validación Documental - Comunidad: ${item.cNombreComunidad}`;
      this.modalCurpOrClave = item.cClaveComunidad || '';
    }

    this.modalLoading = true;
    this.dialog.open(this.documentosDialog, {
      width: '95vw',
      maxWidth: '1200px',
      maxHeight: '92vh',
      panelClass: 'modal-validacion-dialog',
      disableClose: false
    });

    this.recargarDocumentosModal();
  }

  // Atajos de teclado para la Mesa de Control
  @HostListener('window:keydown', ['$event'])
  manejarHotkeysValidacion(event: KeyboardEvent) {
    const target = event.target as HTMLElement;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
      return; // No interferir mientras el usuario escribe observaciones
    }

    const esNC = this.idRol === 0 || this.idRol === 3 || this.idRol === 6 || this.idRol === 14;

    // Atajo A / Shift+A: Aprobar primer documento pendiente o seleccionado
    if (event.key === 'a' || event.key === 'A') {
      const docPendiente = this.obtenerPrimerDocumentoPendiente();
      if (docPendiente) {
        event.preventDefault();
        const nivel = esNC ? 'Nivel Central' : 'Estatal';
        this.ejecutarValidacionRapida(docPendiente, true, nivel);
      }
    }

    // Atajo R / Shift+R: Rechazar primer documento pendiente
    if (event.key === 'r' || event.key === 'R') {
      const docPendiente = this.obtenerPrimerDocumentoPendiente();
      if (docPendiente) {
        event.preventDefault();
        const nivel = esNC ? 'Nivel Central' : 'Estatal';
        this.rechazarDocumentoNivel(docPendiente, nivel);
      }
    }
  }

  obtenerPrimerDocumentoPendiente(): any {
    if (!this.modalDocsSubidos || this.modalDocsSubidos.length === 0) return null;
    const esNC = this.idRol === 0 || this.idRol === 3 || this.idRol === 6 || this.idRol === 14;
    return this.modalDocsSubidos.find(doc => {
      const val = esNC ? doc.bValidadoNC : doc.bValidadoEstatal;
      return val === null || val === undefined;
    }) || this.modalDocsSubidos[0];
  }

  ejecutarValidacionRapida(doc: any, bValidado: boolean, nivel: string) {
    const model = {
      IdDocumento: this.modalIsProductor ? doc.iCveProductorDocumento : doc.iCveComunidadDocumento,
      BValidado: bValidado,
      IdUsuario: this.idUsuarioActual,
      Observaciones: '',
      cTipoValidacion: nivel
    };

    const endpoint = this.modalIsProductor 
      ? 'Documentos/ValidarDocumentoProductor' 
      : 'Documentos/ValidarDocumentoComunidad';

    this.http.put<any>(`${environment.endpoint}${endpoint}`, model).subscribe({
      next: (res) => {
        if (res.status) {
          this._utilidadService.mostrarAlerta(`Documento validado (${nivel}) 🟢 [Atajo A]`, 'success');
          this.recargarDocumentosModal();
          this.cargarDatos();
        } else {
          this._utilidadService.mostrarAlerta(res.msg || 'No se pudo realizar la validación', 'error');
        }
      }
    });
  }

  recargarDocumentosModal() {
    this.modalLoading = true;
    if (this.modalIsProductor) {
      this.http.get<any>(`${environment.endpoint}Documentos/ListarTiposDocumento`).subscribe({
        next: (resTipos) => {
          this.modalTiposDoc = resTipos.status ? (resTipos.value || []) : [];
          this.http.get<any>(`${environment.endpoint}Documentos/ListarDocumentosProductor/${this.selectedRowModal.iCveProductor}`).subscribe({
            next: (resDocs) => {
              this.modalDocsSubidos = resDocs.status ? (resDocs.value || []) : [];
              this.modalLoading = false;
            },
            error: () => {
              this.modalLoading = false;
              this._utilidadService.mostrarAlerta('Error al cargar documentos del productor', 'error');
            }
          });
        },
        error: () => {
          this.modalLoading = false;
          this._utilidadService.mostrarAlerta('Error al cargar tipos de documento', 'error');
        }
      });
    } else {
      this.http.get<any>(`${environment.endpoint}Documentos/ListarTiposDocumentoComunidad`).subscribe({
        next: (resTipos) => {
          this.modalTiposDoc = resTipos.status ? (resTipos.value || []) : [];
          this.http.get<any>(`${environment.endpoint}Documentos/ListarDocumentosComunidad/${this.selectedRowModal.iCveComunidad}`).subscribe({
            next: (resDocs) => {
              this.modalDocsSubidos = resDocs.status ? (resDocs.value || []) : [];
              this.modalLoading = false;
            },
            error: () => {
              this.modalLoading = false;
              this._utilidadService.mostrarAlerta('Error al cargar documentos de la comunidad', 'error');
            }
          });
        },
        error: () => {
          this.modalLoading = false;
          this._utilidadService.mostrarAlerta('Error al cargar tipos de documento de comunidad', 'error');
        }
      });
    }
  }

  tieneDocumentoModal(tipo: any): any {
    if (this.modalIsProductor) {
      return this.modalDocsSubidos.find(d => d.iCveTipoDocumento === tipo.iCveTipoDocumento);
    }
    return this.modalDocsSubidos.find(d => d.iCveTipoDocumentoComunidad === tipo.iCveTipoDocumentoComunidad);
  }

  verPDFModal(doc: any) {
    const fileId = doc.cGoogleDriveFileId || doc.fileId || doc.cFileIdDrive;
    const fileName = doc.cNombreOriginalArchivo || doc.cNombreArchivo || doc.cNombreOriginal || 'documento.pdf';
    const pdfUrl = `${environment.endpoint}Documentos/DescargarDocumento/${fileId}/${encodeURIComponent(fileName)}`;

    const currentDocIndex = this.modalDocsSubidos.findIndex(d => 
      (this.modalIsProductor ? d.iCveProductorDocumento : d.iCveComunidadDocumento) === 
      (this.modalIsProductor ? doc.iCveProductorDocumento : doc.iCveComunidadDocumento)
    );

    const hasAnterior = currentDocIndex > 0;
    const hasSiguiente = currentDocIndex < (this.modalDocsSubidos.length - 1) || 
      (this.modalIsProductor && this.dataSourceProductores?.data && 
       this.dataSourceProductores.data.findIndex(p => p.iCveProductor === this.selectedRowModal?.iCveProductor) < this.dataSourceProductores.data.length - 1);

    const dialogRef = this.dialog.open(RedabiPdfViewerDialogComponent, {
      width: '95vw',
      maxWidth: '1350px',
      height: '92vh',
      panelClass: 'pdf-viewer-dialog',
      data: {
        pdfUrl,
        titulo: fileName,
        modoValidacion: true,
        comunidad: this.comunidadSeleccionada?.cNombreComunidad || 'Sin Comunidad',
        tecnico: this.comunidadSeleccionada?.cNombreTecnico || 'Sin Técnico',
        productor: this.modalIsProductor ? this.selectedRowModal?.cNombreProductor : 'Expediente de Comunidad',
        curp: this.modalCurpOrClave,
        docIndex: currentDocIndex >= 0 ? currentDocIndex + 1 : 1,
        totalDocs: this.modalDocsSubidos.length,
        idRol: this.idRol,
        documentoActual: doc,
        hasAnterior,
        hasSiguiente,
        onValidarEstatal: (targetDoc: any, bValidado: boolean, obs: string = '') => {
          this.ejecutarValidacionConObservacion(targetDoc, bValidado, 'Estatal', obs, dialogRef);
        },
        onValidarNC: (targetDoc: any, bValidado: boolean, obs: string = '') => {
          this.ejecutarValidacionConObservacion(targetDoc, bValidado, 'Nivel Central', obs, dialogRef);
        },
        onSiguiente: () => {
          if (currentDocIndex >= 0 && currentDocIndex < this.modalDocsSubidos.length - 1) {
            const nextDoc = this.modalDocsSubidos[currentDocIndex + 1];
            dialogRef.close();
            this.verPDFModal(nextDoc);
          } else {
            this.avanzarAlSiguienteProductorModal(dialogRef);
          }
        },
        onAnterior: () => {
          if (hasAnterior) {
            const prevDoc = this.modalDocsSubidos[currentDocIndex - 1];
            dialogRef.close();
            this.verPDFModal(prevDoc);
          }
        }
      }
    });
  }

  ejecutarValidacionConObservacion(doc: any, bValidado: boolean, nivel: string, obs: string, dialogRef?: any) {
    const model = {
      IdDocumento: this.modalIsProductor ? doc.iCveProductorDocumento : doc.iCveComunidadDocumento,
      BValidado: bValidado,
      IdUsuario: this.idUsuarioActual,
      Observaciones: obs,
      cTipoValidacion: nivel
    };

    const endpoint = this.modalIsProductor 
      ? 'Documentos/ValidarDocumentoProductor' 
      : 'Documentos/ValidarDocumentoComunidad';

    this.http.put<any>(`${environment.endpoint}${endpoint}`, model).subscribe({
      next: (res) => {
        if (res.status) {
          this._utilidadService.mostrarAlerta(`Documento validado (${nivel}) 🟢`, 'success');
          this.recargarDocumentosModal();
          this.cargarDatos();

          const currentDocIndex = this.modalDocsSubidos.findIndex(d => 
            (this.modalIsProductor ? d.iCveProductorDocumento : d.iCveComunidadDocumento) === 
            (this.modalIsProductor ? doc.iCveProductorDocumento : doc.iCveComunidadDocumento)
          );

          if (currentDocIndex >= 0 && currentDocIndex < this.modalDocsSubidos.length - 1) {
            const nextDoc = this.modalDocsSubidos[currentDocIndex + 1];
            if (dialogRef) dialogRef.close();
            this.verPDFModal(nextDoc);
          } else if (dialogRef) {
            this.avanzarAlSiguienteProductorModal(dialogRef);
          }
        } else {
          this._utilidadService.mostrarAlerta(res.msg || 'No se pudo registrar la acción', 'error');
        }
      }
    });
  }

  avanzarAlSiguienteProductorModal(dialogRef?: any) {
    if (!this.modalIsProductor || !this.dataSourceProductores?.data) return;
    const currentProdIndex = this.dataSourceProductores.data.findIndex(p => p.iCveProductor === this.selectedRowModal?.iCveProductor);
    if (currentProdIndex >= 0 && currentProdIndex < this.dataSourceProductores.data.length - 1) {
      const nextProductor = this.dataSourceProductores.data[currentProdIndex + 1];
      if (dialogRef) dialogRef.close();
      this.abrirModalDocumentos(nextProductor, true);
      this._utilidadService.mostrarAlerta(`Siguiente Productor: ${nextProductor.cNombreProductor}`, 'info');
    }
  }

  tieneProductorAnterior(): boolean {
    if (!this.modalIsProductor || !this.dataSourceProductores?.data) return false;
    const currentProdIndex = this.dataSourceProductores.data.findIndex(p => p.iCveProductor === this.selectedRowModal?.iCveProductor);
    return currentProdIndex > 0;
  }

  tieneProductorSiguiente(): boolean {
    if (!this.modalIsProductor || !this.dataSourceProductores?.data) return false;
    const currentProdIndex = this.dataSourceProductores.data.findIndex(p => p.iCveProductor === this.selectedRowModal?.iCveProductor);
    return currentProdIndex >= 0 && currentProdIndex < this.dataSourceProductores.data.length - 1;
  }

  puedeValidarEstatal(): boolean {
    return this.idRol === 0 || this.idRol === 3 || this.idRol === 6 || this.idRol === 14 || this.idRol === 2 || this.idRol === 12 || this.idRol === 13;
  }

  puedeValidarNC(): boolean {
    return this.idRol === 0 || this.idRol === 3 || this.idRol === 6 || this.idRol === 14;
  }

  retrocederAlProductorAnteriorModal() {
    if (!this.tieneProductorAnterior()) return;
    const currentProdIndex = this.dataSourceProductores.data.findIndex(p => p.iCveProductor === this.selectedRowModal?.iCveProductor);
    const prevProductor = this.dataSourceProductores.data[currentProdIndex - 1];
    this.dialog.closeAll();
    this.abrirModalDocumentos(prevProductor, true);
    this._utilidadService.mostrarAlerta(`Productor: ${prevProductor.cNombreProductor}`, 'info');
  }

  avanzarAlProductorSiguienteModal() {
    if (!this.tieneProductorSiguiente()) return;
    const currentProdIndex = this.dataSourceProductores.data.findIndex(p => p.iCveProductor === this.selectedRowModal?.iCveProductor);
    const nextProductor = this.dataSourceProductores.data[currentProdIndex + 1];
    this.dialog.closeAll();
    this.abrirModalDocumentos(nextProductor, true);
    this._utilidadService.mostrarAlerta(`Productor: ${nextProductor.cNombreProductor}`, 'info');
  }

  validarDocumentoNivel(doc: any, nivel: string) {
    Swal.fire({
      title: `¿Validar Documento (${nivel})?`,
      text: `¿Está seguro de marcar este documento como VALIDADO para el nivel ${nivel}?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, validar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#1e8a5f'
    }).then((result) => {
      if (result.isConfirmed) {
        const model = {
          IdDocumento: this.modalIsProductor ? doc.iCveProductorDocumento : doc.iCveComunidadDocumento,
          BValidado: true,
          IdUsuario: this.idUsuarioActual,
          Observaciones: '',
          cTipoValidacion: nivel
        };

        const endpoint = this.modalIsProductor 
          ? 'Documentos/ValidarDocumentoProductor' 
          : 'Documentos/ValidarDocumentoComunidad';

        this.http.put<any>(`${environment.endpoint}${endpoint}`, model).subscribe({
          next: (res) => {
            if (res.status) {
              this._utilidadService.mostrarAlerta(`Documento marcado como Validado (${nivel}) con éxito`, 'success');
              this.recargarDocumentosModal();
              this.cargarDatos();
            } else {
              this._utilidadService.mostrarAlerta(res.msg || 'No se pudo realizar la validación', 'error');
            }
          }
        });
      }
    });
  }

  rechazarDocumentoNivel(doc: any, nivel: string) {
    Swal.fire({
      title: `Marcar como No Validado (${nivel})`,
      text: `Ingrese el motivo por el cual NO se valida el documento para el nivel ${nivel}:`,
      input: 'textarea',
      inputPlaceholder: 'Escriba el motivo aquí...',
      showCancelButton: true,
      confirmButtonText: 'Guardar como No Validado',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#d33',
      inputValidator: (value) => {
        if (!value) {
          return '¡Debe ingresar el motivo por el cual no se valida!';
        }
        return null;
      }
    }).then((result) => {
      if (result.isConfirmed && result.value) {
        const model = {
          IdDocumento: this.modalIsProductor ? doc.iCveProductorDocumento : doc.iCveComunidadDocumento,
          BValidado: false,
          IdUsuario: this.idUsuarioActual,
          Observaciones: result.value,
          cTipoValidacion: nivel
        };

        const endpoint = this.modalIsProductor 
          ? 'Documentos/ValidarDocumentoProductor' 
          : 'Documentos/ValidarDocumentoComunidad';

        this.http.put<any>(`${environment.endpoint}${endpoint}`, model).subscribe({
          next: (res) => {
            if (res.status) {
              this._utilidadService.mostrarAlerta(`Documento marcado como No Validado (${nivel}) con éxito`, 'success');
              this.recargarDocumentosModal();
              this.cargarDatos();
            } else {
              this._utilidadService.mostrarAlerta(res.msg || 'No se pudo registrar la acción', 'error');
            }
          }
        });
      }
    });
  }

  deshacerDocumentoNivel(doc: any, nivel: string) {
    Swal.fire({
      title: `¿Deshacer Validación (${nivel})?`,
      text: `¿Está seguro de restablecer este documento a estatus PENDIENTE para el nivel ${nivel}?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, restablecer',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff9f43'
    }).then((result) => {
      if (result.isConfirmed) {
        const model = {
          IdDocumento: this.modalIsProductor ? doc.iCveProductorDocumento : doc.iCveComunidadDocumento,
          BValidado: null,
          IdUsuario: this.idUsuarioActual,
          Observaciones: '',
          cTipoValidacion: nivel
        };

        const endpoint = this.modalIsProductor 
          ? 'Documentos/ValidarDocumentoProductor' 
          : 'Documentos/ValidarDocumentoComunidad';

        this.http.put<any>(`${environment.endpoint}${endpoint}`, model).subscribe({
          next: (res) => {
            if (res.status) {
              this._utilidadService.mostrarAlerta(`Validación (${nivel}) restablecida a pendiente`, 'info');
              this.recargarDocumentosModal();
              this.cargarDatos();
            } else {
              this._utilidadService.mostrarAlerta(res.msg || 'No se pudo restablecer el estatus', 'error');
            }
          }
        });
      }
    });
  }

  eliminarDocumento(doc: any) {
    Swal.fire({
      title: '¿Eliminar Documento?',
      text: 'Esta acción borrará permanentemente el archivo de la base de datos y Google Drive.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#d33'
    }).then((result) => {
      if (result.isConfirmed) {
        const id = this.modalIsProductor ? doc.iCveProductorDocumento : doc.iCveComunidadDocumento;
        const fileId = doc.cGoogleDriveFileId;
        const endpoint = this.modalIsProductor 
          ? `Documentos/EliminarDocumento/${id}/${fileId}`
          : `Documentos/EliminarDocumentoComunidad/${id}/${fileId}`;

        this.http.delete<any>(`${environment.endpoint}${endpoint}`).subscribe({
          next: (res) => {
            if (res.status) {
              this._utilidadService.mostrarAlerta('Documento eliminado con éxito', 'success');
              this.recargarDocumentosModal();
              this.cargarDatos();
            } else {
              this._utilidadService.mostrarAlerta(res.msg || 'No se pudo eliminar el documento', 'error');
            }
          }
        });
      }
    });
  }
}
