import Swal from 'sweetalert2';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { Component, OnInit, ViewChild, TemplateRef, ViewChildren, QueryList, AfterViewInit, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import { TecnicosService } from 'src/app/Services/tecnicos.service';
import { ComunidadesService } from 'src/app/Services/comunidades.service';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { MatDialog } from '@angular/material/dialog';
import { FormControl } from '@angular/forms';
import { ReplaySubject, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { RedabiPdfViewerDialogComponent } from '../redabi-pdf-viewer-dialog/redabi-pdf-viewer-dialog.component';
import { ReporteService } from 'src/app/Services/reporte.service';

@Component({
  selector: 'app-redabi-rastreo-documental',
  templateUrl: './redabi-rastreo-documental.component.html',
  styleUrls: ['./redabi-rastreo-documental.component.css'],
  standalone: false
})
export class RedabiRastreoDocumentalComponent implements OnInit, AfterViewInit, OnDestroy {

  // Roles & Session properties
  idRol: number = 0;
  idUsuarioActual: number = 0;
  idTecnico: number = 0;
  idEntidadFederativa: number | null = null;

  // Locks depending on role
  bloquearFiltroEntidad: boolean = false;
  bloquearFiltroTecnico: boolean = false;

  // Filter values
  filtroEntidad: number | null = null;
  filtroZona: number | null = null;
  filtroMunicipio: number | null = null;
  filtroTecnico: number | null = null;
  filtroComunidad: number | null = null;
  filtroEstatusTecnico: string | null = null;
  filtroExpedienteCompleto: string | null = null;
  filtroCURP: string = '';
  filtroClaveComunidad: string = '';
  filtroTextoTecnico: string = '';
  filtroTextoTecnicoGlobal: string = '';
  filtroTextoComunidad: string = '';
  filtroTextoComunidadGlobal: string = '';
  filtroTextoProductorGlobal: string = '';

  // ngx-mat-select-search: FilterControls
  public filterCtrlEntidad: FormControl = new FormControl();
  public filterCtrlZona: FormControl = new FormControl();
  public filterCtrlMunicipio: FormControl = new FormControl();
  public filterCtrlTecnico: FormControl = new FormControl();

  // ngx-mat-select-search: Filtered ReplaySubjects
  public filteredEntidades: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredZonas: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredMunicipios: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredTecnicos: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);

  protected _onDestroy = new Subject<void>();

  // Filtros rápidos del panel izquierdo estilo WhatsApp
  filtroSemaforoIzquierdo: string = 'todas'; // 'todas', 'validada', 'revision', 'pendiente', 'revisadas', 'observadas', 'corregidas', 'listas_tarjeta'

  // Catalogs
  listaEntidades: any[] = [];
  listaZonas: any[] = [];
  listaMunicipios: any[] = [];
  listaTecnicos: any[] = [];
  todosLosTecnicos: any[] = [];
  listaComunidades: any[] = [];
  listaEstatusTecnico: string[] = [];

  // Data from backend
  loading: boolean = false;
  datosCargados: boolean = false;
  requiereFiltroInicial: boolean = true;
  descargandoZip: boolean = false;
  comunidades: any[] = [];
  productores: any[] = [];

  // Comunidad seleccionada actualmente (Panel Izquierdo -> Panel Derecho)
  comunidadSeleccionada: any | null = null;
  comunidadesFiltradas: any[] = [];
  productoresDeComunidad: any[] = [];
  completadasManual: { [clave: string]: boolean } = {};

  // Table DataSources
  dataSourceComunidades = new MatTableDataSource<any>([]);
  dataSourceProductores = new MatTableDataSource<any>([]);

  displayedColumnsComunidades: string[] = ['cClaveComunidad', 'cNombreComunidad', 'ubicacion', 'cNombreTecnico', 'bExpedienteCompletoTecnico', 'progreso', 'acciones'];
  displayedColumnsProductores: string[] = ['idProductor', 'cNombreProductor', 'cCURP', 'estadoTarjeta', 'progreso', 'bExpedienteCompletoTecnico', 'acciones'];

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
  totalComunidadesCompletas: number = 0;
  totalProductoresCompletos: number = 0;
  filteredComunidadesTotal: number = 0;
  filteredProductoresTotal: number = 0;

  // Modal
  @ViewChild('documentosDialog') documentosDialog!: TemplateRef<any>;
  modalTitle: string = '';
  modalLoading: boolean = false;
  modalTiposDoc: any[] = [];
  modalDocsSubidos: any[] = [];
  modalIsProductor: boolean = false;
  modalCurpOrClave: string = '';
  modalNombreComunidad: string = '';
  modalNombreTecnico: string = '';
  modalNombreProductor: string = '';

  // Modal KPIs de Estados y Seguimiento
  modalConteoValidados: number = 0;
  modalConteoObservados: number = 0;
  modalConteoCorregidos: number = 0;
  modalConteoRevision: number = 0;
  modalConteoFaltantes: number = 0;

  seguimientoAbierto: { [key: string]: boolean } = {};
  subiendoCorreccion: boolean = false;
  idTipoSubiendoCorreccion: number | null = null;

  constructor(
    private http: HttpClient,
    private _utilidadService: UtilidadService,
    private _unidadesService: UnidadesService,
    private _tecnicosService: TecnicosService,
    private _comunidadesService: ComunidadesService,
    private dialog: MatDialog,
    private _reporteService: ReporteService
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

  ngOnDestroy(): void {
    this._onDestroy.next();
    this._onDestroy.complete();
  }

  ngAfterViewInit(): void {
    this.dataSourceComunidades.paginator = this.paginatorComunidades;
    this.dataSourceComunidades.sort = this.sortComunidades;
    this.dataSourceProductores.paginator = this.paginatorProductores;
    this.dataSourceProductores.sort = this.sortProductores;
  }

  inicializarFiltrosBusqueda() {
    this.filterCtrlEntidad.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      this.filterList(this.filterCtrlEntidad, this.listaEntidades, this.filteredEntidades, 'cDescEntidadFederativa');
    });
    this.filterCtrlZona.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      this.filterList(this.filterCtrlZona, this.listaZonas, this.filteredZonas, 'cZona');
    });
    this.filterCtrlMunicipio.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      this.filterList(this.filterCtrlMunicipio, this.listaMunicipios, this.filteredMunicipios, 'cDescMunicipio');
    });
    this.filterCtrlTecnico.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      const search = this.normalizeStr(this.filterCtrlTecnico.value || '');
      this.filteredTecnicos.next(this.listaTecnicos.filter((t: any) => {
        const val = t.cNombreTecnico || `${t.cNombre || ''} ${t.cPrimerApellido || ''} ${t.cSegundoApellido || ''}`;
        return this.normalizeStr(val).includes(search);
      }));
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
    return (str || '')
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  cargarSesion() {
    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    this.idRol = Number(usuario?.iCveRol ?? 0);
    this.idUsuarioActual = Number(usuario?.iCveUsuario ?? 0);
    this.idTecnico = Number(usuario?.iCveTecnico ?? 0);
    this.idEntidadFederativa = usuario?.iCveEntidadFederativa ? Number(usuario.iCveEntidadFederativa) : null;

    if (this.idRol === 2 || this.idRol === 12 || this.idRol === 13 || this.idRol === 20) {
      if (this.idEntidadFederativa && this.idEntidadFederativa > 0) {
        this.filtroEntidad = this.idEntidadFederativa;
        this.bloquearFiltroEntidad = true;
      }
      this.bloquearFiltroTecnico = false;
      this.filtroTecnico = null;
      this.filtroZona = null;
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
    let s = num + '';
    while (s.length < size) s = '0' + s;
    return s;
  }

  formatIdProductor(prod: any): string {
    const año = prod.iAñoRegistro || 2026;
    const id = this.padClave(prod.iCveProductor, 7);
    return `PROD-${año}-${id}`;
  }

  cargarCatalogos() {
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
            this.cargarZonas();
          }
        }
      }
    });

    this._tecnicosService.REDABI_Leer_Lista_V_DatosTecnico({}).subscribe({
      next: (res) => {
        if (res.status) {
          this.todosLosTecnicos = (res.value || []).map((t: any) => ({
            ...t,
            cNombreTecnico: t.cNombreTecnico || `${t.cNombre || ''} ${t.cPrimerApellido || ''} ${t.cSegundoApellido || ''}`.trim()
          })).sort((a: any, b: any) => (a.cNombreTecnico || '').localeCompare(b.cNombreTecnico || '', 'es', { sensitivity: 'base' }));
          this.filtrarTecnicosPorEntidad();
        }
      }
    });
  }

  cargarZonas() {
    this.listaZonas = [];
    this.filteredZonas.next([]);
    if (!this.filtroEntidad) return;

    this.http.get<any>(`${environment.endpoint}Documentos/ZonasEstado?iCveEntidadFederativa=${this.filtroEntidad}`).subscribe({
      next: (res) => {
        if (res.status && res.value) {
          this.listaZonas = res.value || [];
          this.filteredZonas.next(this.listaZonas.slice());
        }
      },
      error: () => {}
    });
  }

  onZonaChange() {
    this.filtroTecnico = null;
    if (this.filtroZona !== null && this.filtroZona !== undefined) {
      const zonaObj = this.listaZonas.find(z => z.iCveZona === this.filtroZona);
      const tecIds = new Set(zonaObj?.iCveTecnicos || []);
      const tecnicosDeZona = this.todosLosTecnicos.filter((t: any) => 
        tecIds.has(Number(t.iCveTecnico))
      );
      this.listaTecnicos = tecnicosDeZona.sort((a: any, b: any) => 
        (a.cNombreTecnico || '').localeCompare(b.cNombreTecnico || '', 'es', { sensitivity: 'base' })
      );
      this.filteredTecnicos.next(this.listaTecnicos.slice());
    } else {
      this.filtrarTecnicosPorEntidad();
    }
    this.cargarDatos();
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
    let list = [];
    if (this.filtroEntidad) {
      list = this.todosLosTecnicos.filter((t: any) => Number(t.iCveEntidadFederativa) === Number(this.filtroEntidad));
    } else {
      list = [...this.todosLosTecnicos];
    }
    list.sort((a: any, b: any) => (a.cNombreTecnico || '').localeCompare(b.cNombreTecnico || '', 'es', { sensitivity: 'base' }));
    this.listaTecnicos = list;
    this.filteredTecnicos.next(this.listaTecnicos.slice());
  }

  onEntidadChange() {
    this.filtroZona = null;
    this.filtroMunicipio = null;
    this.filtroTecnico = null;
    this.filtroComunidad = null;
    this.filtroTextoTecnico = '';
    this.filtroTextoTecnicoGlobal = '';
    this.filtroTextoComunidad = '';
    this.cargarMunicipios();
    this.cargarZonas();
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
    this.aplicarFiltrosLocales();
  }

  onClaveComunidadChange() {
    this.aplicarFiltrosLocales();
  }

  onTextoTecnicoChange() {
    this.aplicarFiltrosLocales();
  }

  onTextoComunidadChange() {
    this.aplicarFiltrosLocales();
  }

  onTextoTecnicoGlobalChange() {
    this.filtroTextoTecnico = this.filtroTextoTecnicoGlobal;
    this.aplicarFiltrosLocales();
  }

  onTextoComunidadGlobalChange() {
    this.filtroTextoComunidad = this.filtroTextoComunidadGlobal;
    this.aplicarFiltrosLocales();
  }

  onTextoProductorGlobalChange() {
    this.filtroCURP = this.filtroTextoProductorGlobal;
    this.aplicarFiltrosLocales();
  }

  onTecnicoChange() {
    this.filtroComunidad = null;
    this.cargarDatos();
  }

  onComunidadChange() {
    this.cargarDatos();
  }

  limpiarFiltros() {
    if (!this.bloquearFiltroEntidad) {
      this.filtroEntidad = null;
      this.listaMunicipios = [];
      this.listaZonas = [];
      this.filteredZonas.next([]);
    }
    this.filtroZona = null;
    this.filtroMunicipio = null;
    if (!this.bloquearFiltroTecnico) this.filtroTecnico = null;
    this.filtroComunidad = null;
    this.filtroEstatusTecnico = null;
    this.filtroExpedienteCompleto = null;
    this.filtroCURP = '';
    this.filtroClaveComunidad = '';
    this.filtroTextoTecnico = '';
    this.filtroTextoTecnicoGlobal = '';
    this.filtroTextoComunidad = '';
    this.filtroTextoComunidadGlobal = '';
    this.filtroTextoProductorGlobal = '';
    this.filtroSemaforoIzquierdo = 'todas';
    this.filtrarTecnicosPorEntidad();
    if (this.filtroEntidad || this.filtroTecnico) {
      this.cargarDatos();
    } else {
      this.comunidades = [];
      this.productores = [];
      this.comunidadesFiltradas = [];
      this.productoresDeComunidad = [];
      this.dataSourceProductores.data = [];
      this.comunidadSeleccionada = null;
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
    if (this.filtroZona !== null && this.filtroZona !== undefined) url += `iCveZona=${this.filtroZona}&`;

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
        this._utilidadService.mostrarAlerta('Error al cargar la información del rastreo documental', 'error');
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

  // Obtener estado del semáforo: 'validada', 'revision', 'pendiente'
  obtenerEstadoSemaforo(item: any): string {
    const req = item.iTotalRequeridos || 0;
    const carg = item.iTotalCargados || 0;
    if (req > 0 && carg >= req) return 'validada';
    if (carg > 0) return 'revision';
    return 'pendiente';
  }

  // Estado de validación por nivel (Estatal / NC)
  esValidadoEstatal(item: any): boolean {
    const totalCarg = (item && item.iTotalCargados) || 0;
    const valEst = (item && item.iValidadosEstatal) || 0;
    return totalCarg > 0 && valEst >= totalCarg;
  }

  esValidadoNC(item: any): boolean {
    const totalCarg = (item && item.iTotalCargados) || 0;
    const valNC = (item && item.iValidadosNC) || 0;
    return totalCarg > 0 && valNC >= totalCarg;
  }

  obtenerColorEstatal(item: any): string {
    return this.esValidadoEstatal(item) ? '#1e5b4f' : '#8f6404';
  }

  obtenerColorNC(item: any): string {
    return this.esValidadoNC(item) ? '#1e5b4f' : '#8f6404';
  }

  obtenerColorSemaforo(item: any): string {
    //validar si item no es null o undefined
    //if (!item) return '#9b2247';
    //const carg = item.iTotalCargados || 0;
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
    return '#9b2247';
  }

  obtenerHaloSemaforo(item: any): string {
    const color = this.obtenerColorSemaforo(item);
    if (color === '#1e8a5f') return '#e6f4ec';
    if (color === '#e0a012') return '#fdf3dd';
    return '#fdeceb';
  }

  obtenerTextoEtiquetaSemaforo(item: any): string {
    const estado = this.obtenerEstadoSemaforo(item);
    if (estado === 'validada') return 'VALIDADA';
    if (estado === 'revision') return 'EN REVISIÓN';
    return 'SIN DOCS';
  }

  obtenerTextoEtiquetaLarga(item: any): string {
    const estado = this.obtenerEstadoSemaforo(item);
    if (estado === 'validada') return 'EXPEDIENTE VALIDADO';
    if (estado === 'revision') return 'EN REVISIÓN';
    return 'SIN DOCUMENTOS';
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

    // Filtro por CURP / Texto Productor en panel derecho o filtro global
    const qFiltro = (this.filtroTextoProductorGlobal || this.filtroCURP || '').trim().toUpperCase();
    if (qFiltro !== '') {
      prods = prods.filter(p =>
        (p.cNombreProductor && p.cNombreProductor.toUpperCase().includes(qFiltro)) ||
        (p.cCURP && p.cCURP.toUpperCase().includes(qFiltro))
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

  evaluarEstadoProductor(p: any): { estado: string, color: string, bg: string, clase: string, pendientes: string[] } {
    const pendientes: string[] = [];
    const tieneNombre = !!(p.cNombreProductor && p.cNombreProductor.trim());
    if (!tieneNombre) pendientes.push('Nombre y Apellido');
    const tieneCurp = !!(p.cCURP && p.cCURP.trim().length === 18);
    if (!tieneCurp) pendientes.push('CURP válida');

    const totalReq = p.iTotalRequeridos || 0;
    const totalCarg = p.iTotalCargados || 0;
    if (totalReq > 0 && totalCarg < totalReq) {
      pendientes.push(`${totalReq - totalCarg} doctos faltantes`);
    }

    // Regla de 4 colores:
    if (p.iNoValidadosEstatal > 0 || p.iNoValidadosNC > 0 || p.iTotalRechazados > 0 || p.bTieneObservacion || p.bObservado) {
      return {
        estado: 'Con observación',
        color: '#dc2626',
        bg: '#fef2f2',
        clase: 'badge-estado-observado',
        pendientes: pendientes.length > 0 ? pendientes : ['Documentos con observación activa']
      };
    }

    if (p.bCorregido) {
      return {
        estado: 'Corregido',
        color: '#ea8a2e',
        bg: '#fff7ed',
        clase: 'badge-estado-corregido',
        pendientes: pendientes.length > 0 ? pendientes : ['En espera de revisión']
      };
    }

    if (pendientes.length === 0 && totalReq > 0 && totalCarg >= totalReq) {
      return {
        estado: 'Completo',
        color: '#1e7a46',
        bg: '#f0fdf4',
        clase: 'badge-estado-completo',
        pendientes: []
      };
    }

    return {
      estado: 'Incompleto',
      color: '#94a3b8',
      bg: '#f8fafc',
      clase: 'badge-estado-incompleto',
      pendientes: pendientes.length > 0 ? pendientes : ['Falta carga de expediente']
    };
  }

  // Evalúa si una comunidad puede marcarse como COMPLETA según la regla estricta de negocio
  evaluarComunidadCompleta(com: any, prodsMap?: Map<number, any[]>): { elegible: boolean; motivo: string; prodsIncompletos: number } {
    if (!com) return { elegible: false, motivo: 'Comunidad no válida', prodsIncompletos: 0 };

    const reqCom = com.iTotalRequeridos || 0;
    const cargCom = com.iTotalCargados || 0;
    if (reqCom === 0 || cargCom < reqCom) {
      return {
        elegible: false,
        motivo: 'La comunidad aún no ha cargado todos sus documentos obligatorios de comunidad.',
        prodsIncompletos: 0
      };
    }

    const MIN_PRODUCTORES = 10;
    const prods = prodsMap 
      ? (prodsMap.get(Number(com.iCveComunidad)) || [])
      : this.productores.filter(p => Number(p.iCveComunidad) === Number(com.iCveComunidad));

    if (prods.length < MIN_PRODUCTORES) {
      return {
        elegible: false,
        motivo: `No se puede marcar como completa: La comunidad requiere un mínimo de ${MIN_PRODUCTORES} productores activos (Actualmente tiene ${prods.length}).`,
        prodsIncompletos: MIN_PRODUCTORES - prods.length
      };
    }

    const incompletos = prods.filter(p => (p.iTotalRequeridos || 0) === 0 || (p.iTotalCargados || 0) < (p.iTotalRequeridos || 0));
    if (incompletos.length > 0) {
      return {
        elegible: false,
        motivo: `No se puede marcar como completa: Existen ${incompletos.length} de los ${prods.length} productores con expedientes incompletos. Todos deben tener sus documentos al 100%.`,
        prodsIncompletos: incompletos.length
      };
    }

    return { elegible: true, motivo: 'La comunidad cumple con todos los requisitos para marcarse como COMPLETA.', prodsIncompletos: 0 };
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
        filteredCom = filteredCom.filter(c => c.iTotalCargados !== c.iTotalRequeridos);
        filteredProd = filteredProd.filter(p => p.iTotalCargados !== p.iTotalRequeridos);
      }
    }

    // Filtro global: Buscar productor en todas las comunidades
    if (this.filtroTextoProductorGlobal && this.filtroTextoProductorGlobal.trim() !== '') {
      const q = this.filtroTextoProductorGlobal.trim().toUpperCase();
      const comunidadesConMatch = new Set<number>();
      this.productores.forEach(p => {
        if ((p.cNombreProductor && p.cNombreProductor.toUpperCase().includes(q)) ||
            (p.cCURP && p.cCURP.toUpperCase().includes(q))) {
          comunidadesConMatch.add(Number(p.iCveComunidad));
        }
      });
      filteredCom = filteredCom.filter(c => comunidadesConMatch.has(Number(c.iCveComunidad)));
    }

    // Filtro clave comunidad
    if (this.filtroClaveComunidad && this.filtroClaveComunidad.trim() !== '') {
      const claveVal = this.filtroClaveComunidad.trim().toUpperCase();
      filteredCom = filteredCom.filter(c => c.cClaveComunidad && c.cClaveComunidad.toUpperCase().includes(claveVal));
      filteredProd = filteredProd.filter(p => p.cClaveComunidad && p.cClaveComunidad.toUpperCase().includes(claveVal));
    }

    // Filtro texto técnico / buscador de técnico en todo el estado
    const textoTec = this.filtroTextoTecnicoGlobal || this.filtroTextoTecnico;
    if (textoTec && textoTec.trim() !== '') {
      const tecVal = textoTec.trim().toUpperCase();
      filteredCom = filteredCom.filter(c => 
        (c.cNombreTecnico && c.cNombreTecnico.toUpperCase().includes(tecVal)) ||
        (c.cCurpTecnico && c.cCurpTecnico.toUpperCase().includes(tecVal))
      );
      filteredProd = filteredProd.filter(p => 
        (p.cNombreTecnico && p.cNombreTecnico.toUpperCase().includes(tecVal)) ||
        (p.cCurpTecnico && p.cCurpTecnico.toUpperCase().includes(tecVal))
      );
    }

    // Filtro texto comunidad / buscador superior y buscador izquierdo
    const textoCom = this.filtroTextoComunidadGlobal || this.filtroTextoComunidad;
    if (textoCom && textoCom.trim() !== '') {
      const comVal = textoCom.trim().toUpperCase();
      filteredCom = filteredCom.filter(c =>
        (c.cNombreComunidad && c.cNombreComunidad.toUpperCase().includes(comVal)) ||
        (c.cClaveComunidad && c.cClaveComunidad.toUpperCase().includes(comVal)) ||
        (c.cNombreTecnico && c.cNombreTecnico.toUpperCase().includes(comVal))
      );
    }

    // Filtro semáforo del panel izquierdo
    if (this.filtroSemaforoIzquierdo && this.filtroSemaforoIzquierdo !== 'todas') {
      if (this.filtroSemaforoIzquierdo === 'validada_estatal') {
        filteredCom = filteredCom.filter(c => this.esValidadoEstatal(c));
      } else if (this.filtroSemaforoIzquierdo === 'validada_nc') {
        filteredCom = filteredCom.filter(c => this.esValidadoNC(c));
      } else if (this.filtroSemaforoIzquierdo === 'revisadas') {
        filteredCom = filteredCom.filter(c => 
          (this.esValidadoEstatal(c) && this.esValidadoNC(c)) || 
          c.bComunidadCompleta || 
          (c.iTotalRequeridos > 0 && c.iTotalCargados >= c.iTotalRequeridos && (c.iNoValidadosEstatal === 0 && c.iNoValidadosNC === 0))
        );
      } else if (this.filtroSemaforoIzquierdo === 'observadas') {
        filteredCom = filteredCom.filter(c => 
          (c.iNoValidadosEstatal > 0 || c.iNoValidadosNC > 0 || (c.resumenProductores && c.resumenProductores.rojos > 0))
        );
      } else if (this.filtroSemaforoIzquierdo === 'corregidas') {
        filteredCom = filteredCom.filter(c => 
          (c.resumenProductores && c.resumenProductores.amarillos > 0) || 
          (c.iTotalCargados > 0 && !this.esValidadoEstatal(c) && (c.iNoValidadosEstatal === 0 && c.iNoValidadosNC === 0))
        );
      } else if (this.filtroSemaforoIzquierdo === 'listas_tarjeta') {
        filteredCom = filteredCom.filter(c => this.evaluarComunidadCompleta(c).elegible);
      } else {
        filteredCom = filteredCom.filter(c => this.obtenerEstadoSemaforo(c) === this.filtroSemaforoIzquierdo);
      }
    }

    this.comunidadesFiltradas = filteredCom;
    this.dataSourceComunidades.data = filteredCom;
    if (this.paginatorComunidades) {
      this.paginatorComunidades.firstPage();
    }

    // Seleccionar automáticamente la primera comunidad si no hay ninguna o si la actual ya no está
    if (this.comunidadesFiltradas.length > 0) {
      if (!this.comunidadSeleccionada || !this.comunidadesFiltradas.some(c => c.iCveComunidad === this.comunidadSeleccionada.iCveComunidad)) {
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
    this.totalComunidadesCompletas = filteredCom.filter(c => c.iTotalRequeridos > 0 && c.iTotalCargados === c.iTotalRequeridos).length;
    this.kpiCumplimientoComunidades = this.filteredComunidadesTotal > 0 ? Math.round((this.totalComunidadesCompletas / this.filteredComunidadesTotal) * 100) : 0;

    const comunidadesVisibles = new Set(filteredCom.map(c => c.iCveComunidad));
    const prodValid = filteredProd.filter(p => comunidadesVisibles.has(p.iCveComunidad));
    this.filteredProductoresTotal = prodValid.length;
    this.totalProductoresCompletos = prodValid.filter(p => p.iTotalRequeridos > 0 && p.iTotalCargados === p.iTotalRequeridos).length;
    this.kpiCumplimientoProductores = this.filteredProductoresTotal > 0 ? Math.round((this.totalProductoresCompletos / this.filteredProductoresTotal) * 100) : 0;

    const totalReq = filteredCom.reduce((a, b) => a + (b.iTotalRequeridos || 0), 0) + prodValid.reduce((a, b) => a + (b.iTotalRequeridos || 0), 0);
    const totalCarg = filteredCom.reduce((a, b) => a + (b.iTotalCargados || 0), 0) + prodValid.reduce((a, b) => a + (b.iTotalCargados || 0), 0);
    this.kpiCumplimientoGlobal = totalReq > 0 ? Math.round((totalCarg / totalReq) * 100) : 0;
  }

  selectedRowModal: any = null;

  // Navegación secuencial de productores dentro del modal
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

  retrocederAlProductorAnteriorModal() {
    if (!this.tieneProductorAnterior()) return;
    const currentProdIndex = this.dataSourceProductores.data.findIndex(p => p.iCveProductor === this.selectedRowModal?.iCveProductor);
    const prevProductor = this.dataSourceProductores.data[currentProdIndex - 1];
    this.dialog.closeAll();
    this.abrirModalDocumentos(prevProductor, true);
  }

  avanzarAlProductorSiguienteModal() {
    if (!this.tieneProductorSiguiente()) return;
    const currentProdIndex = this.dataSourceProductores.data.findIndex(p => p.iCveProductor === this.selectedRowModal?.iCveProductor);
    const nextProductor = this.dataSourceProductores.data[currentProdIndex + 1];
    this.dialog.closeAll();
    this.abrirModalDocumentos(nextProductor, true);
  }

  // Modal para ver documentos
  abrirModalDocumentos(item: any, isProductor: boolean) {
    this.modalIsProductor = isProductor;
    this.selectedRowModal = item;
    if (isProductor) {
      this.modalTitle = `Documentos de Productor: ${item.cNombreProductor}`;
      this.modalCurpOrClave = item.cCURP || '';
      this.modalNombreProductor = item.cNombreProductor || '';
      this.modalNombreComunidad = this.comunidadSeleccionada?.cNombreComunidad || item.cNombreComunidad || '';
      this.modalNombreTecnico = this.comunidadSeleccionada?.cNombreTecnico || item.cNombreTecnico || '';
    } else {
      this.modalTitle = `Documentos de Comunidad: ${item.cNombreComunidad}`;
      this.modalCurpOrClave = item.cClaveComunidad || '';
      this.modalNombreProductor = '';
      this.modalNombreComunidad = item.cNombreComunidad || '';
      this.modalNombreTecnico = item.cNombreTecnico || '';
    }

    this.modalLoading = true;
    this.dialog.open(this.documentosDialog, {
      panelClass: 'modal-validacion-dialog',
      width: '94vw',
      maxWidth: '1200px',
      maxHeight: '92vh',
      autoFocus: false,
      disableClose: false
    });

    this.recargarDocumentosModal();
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
              this.calcularMetricasModal();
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
          const todos = resTipos.status ? (resTipos.value || []) : [];
          this.modalTiposDoc = todos.filter((t: any) =>
            t.iCveTipoDocumentoComunidad === 3 || t.iCveTipoDocumentoComunidad === 5 || t.iCveTipoDocumentoComunidad === 10 ||
            t.cAbreviatura === 'F04-AICMC' || t.cAbreviatura === 'ANX_VII_M' || t.cAbreviatura === 'MOD_ANX_V'
          ).sort((a: any, b: any) => {
            const getWeight = (x: any) => {
              if (x.iCveTipoDocumentoComunidad === 3 || x.cAbreviatura === 'F04-AICMC') return 1;
              if (x.iCveTipoDocumentoComunidad === 10 || x.cAbreviatura === 'MOD_ANX_V') return 2;
              if (x.iCveTipoDocumentoComunidad === 5 || x.cAbreviatura === 'ANX_VII_M') return 3;
              return 9;
            };
            return getWeight(a) - getWeight(b);
          });
          this.http.get<any>(`${environment.endpoint}Documentos/ListarDocumentosComunidad/${this.selectedRowModal.iCveComunidad}`).subscribe({
            next: (resDocs) => {
              this.modalDocsSubidos = resDocs.status ? (resDocs.value || []) : [];
              this.calcularMetricasModal();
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

  esModificatorioAnexoV(tipo: any): boolean {
    return tipo?.iCveTipoDocumentoComunidad === 10 || tipo?.cAbreviatura === 'MOD_ANX_V';
  }

  calcularMetricasModal() {
    let validados = 0;
    let observados = 0;
    let corregidos = 0;
    let revision = 0;
    let faltantes = 0;

    for (const tipo of this.modalTiposDoc) {
      const doc = this.tieneDocumentoModal(tipo);
      if (!doc) {
        if (!this.esModificatorioAnexoV(tipo)) {
          faltantes++;
        }
      } else {
        const est = this.obtenerEstadoDoc(tipo);
        if (est.estado === 'Validado') validados++;
        else if (est.estado === 'Observado') observados++;
        else if (est.estado === 'Corregido en revisión') corregidos++;
        else revision++;
      }
    }
    this.modalConteoValidados = validados;
    this.modalConteoObservados = observados;
    this.modalConteoCorregidos = corregidos;
    this.modalConteoRevision = revision;
    this.modalConteoFaltantes = faltantes;
  }

  tieneDocumentoModal(tipo: any): any {
    if (this.modalIsProductor) {
      return this.modalDocsSubidos.find(d => d.iCveTipoDocumento === tipo.iCveTipoDocumento);
    }
    return this.modalDocsSubidos.find(d => d.iCveTipoDocumentoComunidad === tipo.iCveTipoDocumentoComunidad);
  }

  obtenerEstadoDoc(tipo: any): { estado: string; color: string; bg: string; motivo?: string } {
    const doc = this.tieneDocumentoModal(tipo);
    if (!doc) {
      if (this.esModificatorioAnexoV(tipo)) {
        return { estado: 'Opcional', color: '#475569', bg: '#f1f5f9' };
      }
      return { estado: 'Faltante', color: '#64748b', bg: '#f1f5f9' };
    }
    if (doc.bValidadoEstatal === false || doc.bValidadoNC === false) {
      const motivo = doc.cObservacionesValidacionEstatal || doc.cObservacionesValidacionNC || 'Documento con observaciones registradas';
      return { estado: 'Observado', color: '#dc2626', bg: '#fee2e2', motivo };
    }
    if (doc.bCorregido || doc.bEnRevision || doc.bEsCorreccion) {
      const motivo = doc.cObservacionesPrevias ? `Corrección de observación previa: ${doc.cObservacionesPrevias}` : 'En espera de nueva revisión';
      return { estado: 'Corregido en revisión', color: '#ea8a2e', bg: '#ffedd5', motivo };
    }
    if (doc.bValidadoEstatal === true && (doc.bValidadoNC === true || doc.bValidadoNC === null)) {
      return { estado: 'Validado', color: '#1e7a46', bg: '#dcfce7' };
    }
    return { estado: 'Cargado en revisión', color: '#2563eb', bg: '#dbeafe' };
  }

  obtenerEventosSeguimiento(tipo: any): any[] {
    const doc = this.tieneDocumentoModal(tipo);
    if (!doc) return [];
    const eventos: any[] = [];

    // 0. Observación histórica previa si el documento es una corrección
    if (doc.bEsCorreccion && (doc.cObservacionesPrevias || doc.dFechaObservacionPrevia)) {
      eventos.push({
        titulo: 'Observación en versión anterior',
        fecha: doc.dFechaObservacionPrevia,
        usuario: doc.cUsuarioObservacionPrevia || 'Revisor',
        icono: 'error',
        color: '#dc2626',
        descripcion: doc.cObservacionesPrevias || 'Documento observado previamente por revisor.'
      });
    }

    // 1. Carga Inicial o Carga de Corrección
    if (doc.dFechaRegistro) {
      eventos.push({
        titulo: doc.bEsCorreccion ? 'Carga de Corrección Digital' : 'Carga de Documento Digital',
        fecha: doc.dFechaRegistro,
        usuario: doc.cUsuarioRegistro || null,
        icono: doc.bEsCorreccion ? 'published_with_changes' : 'cloud_upload',
        color: doc.bEsCorreccion ? '#ea8a2e' : '#2563eb',
        descripcion: doc.bEsCorreccion 
          ? `Nueva versión corregida: ${doc.cNombreOriginalArchivo || doc.cNombreArchivo || 'documento.pdf'}`
          : `Archivo recibido: ${doc.cNombreOriginalArchivo || doc.cNombreArchivo || 'documento.pdf'}`
      });
    }

    // 2. Dictamen Estatal
    if (doc.dFechaValidacionEstatal || (doc.bValidadoEstatal !== null && doc.bValidadoEstatal !== undefined)) {
      const esVal = doc.bValidadoEstatal === true;
      eventos.push({
        titulo: esVal ? 'Validado por Enlace Estatal' : 'Observado por Enlace Estatal',
        fecha: doc.dFechaValidacionEstatal,
        usuario: doc.cUsuarioValidacionEstatal,
        icono: esVal ? 'check_circle' : 'error',
        color: esVal ? '#1e7a46' : '#dc2626',
        descripcion: esVal ? 'Documento revisado y aprobado a nivel estatal.' : (doc.cObservacionesValidacionEstatal || 'Observado sin detalle registrado.')
      });
    }

    // 3. Dictamen Central (NC)
    if (doc.dFechaValidacionNC || (doc.bValidadoNC !== null && doc.bValidadoNC !== undefined)) {
      const esVal = doc.bValidadoNC === true;
      eventos.push({
        titulo: esVal ? 'Validado por Nivel Central' : 'Observado por Nivel Central',
        fecha: doc.dFechaValidacionNC,
        usuario: doc.cUsuarioValidacionNC,
        icono: esVal ? 'verified' : 'cancel',
        color: esVal ? '#1e7a46' : '#dc2626',
        descripcion: esVal ? 'Dictamen favorable emitido por Nivel Central.' : (doc.cObservacionesValidacionNC || 'Observado sin detalle registrado.')
      });
    }

    return eventos;
  }

  toggleSeguimiento(key: string) {
    this.seguimientoAbierto[key] = !this.seguimientoAbierto[key];
  }

  subirCorreccionDocumento(event: any, tipo: any, docActual?: any) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      this._utilidadService.mostrarAlerta('Solo se permiten archivos en formato PDF.', 'warning');
      event.target.value = '';
      return;
    }

    const maxSize = 10 * 1024 * 1024; // 10 MB
    if (file.size > maxSize) {
      this._utilidadService.mostrarAlerta('El archivo excede el límite permitido de 10 MB.', 'warning');
      event.target.value = '';
      return;
    }

    const tipoId = this.modalIsProductor ? tipo.iCveTipoDocumento : tipo.iCveTipoDocumentoComunidad;
    this.subiendoCorreccion = true;
    this.idTipoSubiendoCorreccion = tipoId;

    Swal.fire({
      title: 'Subiendo corrección...',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    const formData = new FormData();
    formData.append('file', file);
    formData.append('iCveUsuarioRegistro', this.idUsuarioActual.toString());

    let url = '';
    if (this.modalIsProductor) {
      formData.append('iCveProductor', this.selectedRowModal.iCveProductor.toString());
      formData.append('curp', this.selectedRowModal.cCURP || '');
      formData.append('iCveTipoDocumento', tipoId.toString());
      url = `${environment.endpoint}Documentos/SubirDocumento`;
    } else {
      formData.append('iCveComunidad', this.selectedRowModal.iCveComunidad.toString());
      formData.append('claveComunidad', this.selectedRowModal.cClaveComunidad || '');
      formData.append('iCveTipoDocumentoComunidad', tipoId.toString());
      url = `${environment.endpoint}Documentos/SubirDocumentoComunidad`;
    }

    this.http.post<any>(url, formData).subscribe({
      next: (resp) => {
        this.subiendoCorreccion = false;
        this.idTipoSubiendoCorreccion = null;
        Swal.close();
        event.target.value = '';

        if (resp.status) {
          this._utilidadService.mostrarAlerta('Corrección subida exitosamente en espera de revisión.', 'exito');
          this.recargarDocumentosModal();
          this.cargarDatos();
        } else {
          this._utilidadService.mostrarAlerta(resp.msg || 'No se pudo subir la corrección.', 'error');
        }
      },
      error: () => {
        this.subiendoCorreccion = false;
        this.idTipoSubiendoCorreccion = null;
        Swal.close();
        event.target.value = '';
        this._utilidadService.mostrarAlerta('Error de red al subir la corrección del documento.', 'error');
      }
    });
  }

  verPdf(doc: any) {
    if (!doc) {
      this._utilidadService.mostrarAlerta('El documento no tiene datos válidos', 'warning');
      return;
    }

    const fileId = doc.cGoogleDriveFileId || doc.cFileIdDrive || doc.cFileId || doc.cGoogleDriveFileID;
    const nameRaw = doc.cNombreOriginalArchivo || doc.cNombreOriginal || doc.cNombreArchivo || `${doc.cNombreTipoDocumento || doc.cNombreDocumento || 'documento'}.pdf`;
    const fileName = encodeURIComponent(nameRaw);

    if (!fileId) {
      this._utilidadService.mostrarAlerta('El documento no cuenta con un ID de archivo en la nube', 'warning');
      return;
    }

    const docs = this.modalDocsSubidos || [];
    const currentDocIndex = docs.findIndex((d: any) => 
      (d.iCveProductorDocumento && d.iCveProductorDocumento === doc.iCveProductorDocumento) ||
      (d.iCveComunidadDocumento && d.iCveComunidadDocumento === doc.iCveComunidadDocumento) ||
      ((d.cGoogleDriveFileId || d.cFileIdDrive) && (d.cGoogleDriveFileId || d.cFileIdDrive) === fileId)
    );
    const hasAnterior = currentDocIndex > 0;
    const hasSiguiente = currentDocIndex >= 0 && currentDocIndex < docs.length - 1;

    const url = `${environment.endpoint}Documentos/DescargarDocumento/${fileId}/${fileName}`;

    Swal.fire({
      title: 'Cargando documento...',
      text: 'Por favor espere un momento.',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    this.http.get(url, { responseType: 'blob' }).subscribe({
      next: (blob: Blob) => {
        Swal.close();
        const blobUrl = window.URL.createObjectURL(blob);
        const dialogRef = this.dialog.open(RedabiPdfViewerDialogComponent, {
          width: '95vw',
          maxWidth: '1350px',
          height: '92vh',
          panelClass: 'pdf-viewer-dialog',
          data: {
            pdfUrl: blobUrl,
            titulo: nameRaw,
            permiteNavegacion: true,
            modoValidacion: false,
            comunidad: this.modalNombreComunidad || this.comunidadSeleccionada?.cNombreComunidad,
            tecnico: this.modalNombreTecnico || this.comunidadSeleccionada?.cNombreTecnico,
            productor: this.modalIsProductor ? this.modalNombreProductor : 'Expediente de Comunidad',
            curp: this.modalCurpOrClave,
            docIndex: currentDocIndex >= 0 ? currentDocIndex + 1 : 1,
            totalDocs: docs.length,
            documentoActual: doc,
            hasAnterior,
            hasSiguiente,
            onSiguiente: () => {
              if (hasSiguiente) {
                const nextDoc = docs[currentDocIndex + 1];
                dialogRef.close();
                this.verPdf(nextDoc);
              }
            },
            onAnterior: () => {
              if (hasAnterior) {
                const prevDoc = docs[currentDocIndex - 1];
                dialogRef.close();
                this.verPdf(prevDoc);
              }
            }
          }
        });
        dialogRef.afterClosed().subscribe(() => {
          window.URL.revokeObjectURL(blobUrl);
        });
      },
      error: () => {
        Swal.close();
        this._utilidadService.mostrarAlerta('Error al cargar la vista previa del documento', 'error');
      }
    });
  }

  // Descarga directa de un archivo individual
  descargarDocumentoDirecto(doc: any) {
    if (!doc) {
      this._utilidadService.mostrarAlerta('El documento no tiene datos válidos', 'warning');
      return;
    }
    const fileId = doc.cGoogleDriveFileId || doc.cFileIdDrive || doc.cFileId || doc.cGoogleDriveFileID;
    const nameRaw = doc.cNombreOriginalArchivo || doc.cNombreOriginal || doc.cNombreArchivo || `${doc.cNombreTipoDocumento || 'documento'}.pdf`;
    if (!fileId) {
      this._utilidadService.mostrarAlerta('El documento no cuenta con un ID de archivo en la nube', 'warning');
      return;
    }
    const url = `${environment.endpoint}Documentos/DescargarDocumento/${fileId}/${encodeURIComponent(nameRaw)}`;

    Swal.fire({
      title: 'Descargando documento...',
      text: 'Por favor espere un momento.',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    this.http.get(url, { responseType: 'blob' }).subscribe({
      next: (blob: Blob) => {
        Swal.close();
        const blobUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = nameRaw;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(blobUrl);
      },
      error: () => {
        Swal.close();
        this._utilidadService.mostrarAlerta('Error al descargar el documento', 'error');
      }
    });
  }

    // Helper para descargar paquetes ZIP desde el servidor .NET C# en la misma pestaña con modal Swal.fire
  async descargarZipBackend(url: string, nombreArchivo: string, mensajeSubtitulo: string) {
    Swal.fire({
      title: 'Generando Expediente .ZIP',
      html: `
        <div class="p-3 text-center">
          <div class="spinner-border text-danger mb-3" role="status" style="width: 3.2rem; height: 3.2rem; border-width: 4px;"></div>
          <h6 class="fw-bold text-dark mb-2">${mensajeSubtitulo}</h6>
          <p class="text-muted small mb-0">El servidor C# está empaquetando los documentos en segundo plano. La descarga se iniciará automáticamente al terminar...</p>
        </div>
      `,
      allowOutsideClick: false,
      allowEscapeKey: false,
      showConfirmButton: false
    });

    try {
      const blob = await this.http.get(url, { responseType: 'blob' }).toPromise();
      Swal.close();

      if (blob && blob.size > 0) {
        saveAs(blob, nombreArchivo);
        Swal.fire({
          icon: 'success',
          title: '¡Descarga Completada!',
          text: `El paquete ${nombreArchivo} se ha generado y descargado exitosamente.`,
          confirmButtonColor: '#9b2247',
          timer: 3500
        });
      } else {
        this._utilidadService.mostrarAlerta('No se encontraron documentos para generar el paquete ZIP.', 'warning');
      }
    } catch (error) {
      Swal.close();
      this._utilidadService.mostrarAlerta('Ocurrió un error o no existen expedientes con los filtros seleccionados.', 'warning');
    }
  }

  // Descargar ZIP con todos los documentos de UN Productor desde el servidor .NET C#
  descargarExpedienteProductorZip(productor: any) {
    if (!productor || !productor.iCveProductor) return;
    const curp = productor.cCURP || `PRODUCTOR_${productor.iCveProductor}`;
    const zipUrl = `${environment.endpoint}Documentos/DescargarZipProductor/${productor.iCveProductor}`;
    this.descargarZipBackend(zipUrl, `EXPEDIENTE_${curp}.zip`, `Productor: ${curp}`);
  }

  // Descargar ZIP completo de UNA Comunidad desde el servidor .NET C#
  descargarExpedienteComunidadZip(comunidad: any) {
    if (!comunidad || !comunidad.iCveComunidad) return;
    const claveCom = comunidad.cClaveComunidad || `COMUNIDAD_${comunidad.iCveComunidad}`;
    const nomCom = comunidad.cNombreComunidad || 'Comunidad';
    const zipUrl = `${environment.endpoint}Documentos/DescargarZipRastreo?iCveComunidad=${comunidad.iCveComunidad}`;
    this.descargarZipBackend(zipUrl, `EXPEDIENTE_COMPLETO_${claveCom}.zip`, `Comunidad: ${nomCom}`);
  }

  // Descargar TODO el paquete masivo por filtros desde el servidor .NET C#
  descargarTodasLasComunidadesFiltrosZip() {
    if (!this.filtroEntidad && !this.filtroTecnico) {
      this._utilidadService.mostrarAlerta('Debe seleccionar al menos una Entidad Federativa para realizar la descarga masiva.', 'warning');
      return;
    }

    let urlParams = [];
    if (this.filtroEntidad) urlParams.push(`iCveEntidadFederativa=${this.filtroEntidad}`);
    if (this.filtroZona !== null && this.filtroZona !== undefined) {
      urlParams.push(`iCveZona=${this.filtroZona}`);
    }
    if (this.filtroTecnico) urlParams.push(`iCveTecnico=${this.filtroTecnico}`);
    if (this.filtroComunidad) urlParams.push(`iCveComunidad=${this.filtroComunidad}`);

    let nomTec = 'TODOS';
    if (this.filtroTecnico) {
      const tecObj = this.todosLosTecnicos.find(t => Number(t.iCveTecnico) === Number(this.filtroTecnico));
      nomTec = tecObj ? (tecObj.cNombreTecnico || `${tecObj.cNombre || ''} ${tecObj.cPrimerApellido || ''}`) : `TECNICO_${this.filtroTecnico}`;
    } else if (this.filtroZona !== null && this.filtroZona !== undefined) {
      nomTec = `ZONA_${this.filtroZona}`;
    } else {
      nomTec = `ESTADO_${this.filtroEntidad}`;
    }

    const zipUrl = `${environment.endpoint}Documentos/DescargarZipRastreo?${urlParams.join('&')}`;
    const fecha = new Date().toISOString().substring(0, 10);
    this.descargarZipBackend(zipUrl, `EXPEDIENTES_${nomTec.replace(/\s+/g, '_')}_${fecha}.zip`, `Procesando descarga masiva: ${nomTec}`);
  }

  descargarArchivosModal() {
    if (this.modalIsProductor && this.selectedRowModal) {
      this.descargarExpedienteProductorZip(this.selectedRowModal);
    } else if (!this.modalIsProductor && this.selectedRowModal) {
      this.descargarExpedienteComunidadZip(this.selectedRowModal);
    } else {
      this.descargarArchivos();
    }
  }

  descargarArchivos() {
    this._utilidadService.mostrarAlerta('Iniciando descarga documental...', 'info');
  }

  descargando: boolean = false;

  exportarCSV() {
    //if (!this.reporteSeleccionado) return;

    this.descargando = true;
    //const entId = this.entidadSeleccionada ? Number(this.entidadSeleccionada) : undefined;

    let url = "";
    if (this.filtroTecnico) url += `iCveTecnico=${this.filtroTecnico}&`;
    if (this.filtroZona !== null && this.filtroZona !== undefined) url += `iCveZona=${this.filtroZona}&`;
    if (this.filtroEntidad) url += `iCveEntidadFederativa=${this.filtroEntidad}&`;
    if (this.filtroMunicipio) url += `iCveMunicipio=${this.filtroMunicipio}&`;
    if (this.filtroExpedienteCompleto) {
      if (this.filtroExpedienteCompleto === 'SI') {
        url += `bExpedienteCompleto=1&`;
      } else if (this.filtroExpedienteCompleto === 'NO') {
        url += `bExpedienteCompleto=0&`;
      }
    }

    
    let filteredCom = [...this.comunidades];

    if (this.filtroTextoComunidad && this.filtroTextoComunidad.trim() !== '') {
      const comVal = this.filtroTextoComunidad.trim().toUpperCase();
      filteredCom = filteredCom.filter(c =>
        (c.cNombreComunidad && c.cNombreComunidad.toUpperCase().includes(comVal)) ||
        (c.cClaveComunidad && c.cClaveComunidad.toUpperCase().includes(comVal))
      );

      if (filteredCom && filteredCom.length > 0) 
        url += `cCveComunidad=${filteredCom.map(c => c.iCveComunidad).join(',')}`;
    }

    this._reporteService.exportarAvanceDocumentalProductorCSV('dbo.REDABI_Reporte_AvanceDocumentalProductor', url).subscribe({
      next: (blob: Blob) => {
        this.descargando = false;
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.setAttribute('hidden', '');
        a.setAttribute('href', url);
        a.setAttribute('download', `Reporte_Avance_Documental_Productor_${new Date().getTime()}.csv`);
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
