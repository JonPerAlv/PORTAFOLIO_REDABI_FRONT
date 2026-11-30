import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { trigger, state, style, transition, animate } from '@angular/animations';
import { Router } from '@angular/router';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { DashboardService } from 'src/app/Services/dashboard.service';
import { NotificacionesService } from 'src/app/Services/notificaciones.service';
import { Observable } from 'rxjs';
import { RevisionService } from 'src/app/Services/revision.service';
import { REDABIDashboardGeneralDTO } from 'src/app/Interfaces/redabi-dashboard-general-dto';
import { REDABIDashboardDetalleDTO } from 'src/app/Interfaces/redabi-dashboard-detalle-dto';
import { REDABIDashboardDetalleTecnicosDTO } from 'src/app/Interfaces/redabi-dashboard-detalle-tecnicos-dto';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';

@Component({
  selector: 'app-redabi-dashboard-general',
  templateUrl: './redabi-dashboard-general.component.html',
  styleUrls: ['./redabi-dashboard-general.component.css'],
  standalone: false,
  animations: [
    trigger('detailExpand', [
      state('collapsed', style({ height: '0px', minHeight: '0' })),
      state('expanded', style({ height: '*' })),
      transition('expanded <=> collapsed', animate('225ms cubic-bezier(0.4, 0.0, 0.2, 1)')),
    ]),
  ],
})
export class REDABIDashboardGeneralComponent implements OnInit, AfterViewInit {
  usuario: any;
  nombre: string = '';
  isLoading: boolean = false;
  
  // Datos del dashboard
  municipiosCubiertos: number = 0;
  tecnicosActivos: number = 0;
  tecnicosHombres: number = 0;
  tecnicosMujeres: number = 0;
  tecnicosLenguaIndigena: number = 0;
  comunidadesIniciales: number = 0;
  comunidadesGestion: number = 0;
  productoresIniciales: number = 0;
  productoresGestion: number = 0;
  porcentajeComunidades: number = 0;
  porcentajeProductores: number = 0;
  promComunidadesPorMunicipio: number = 0;
  promProductoresPorComunidad: number = 0;
  productoresLenguaIndigena: number = 0;

  // Avance de la primera revisión (pestañas de Consulta de Revisiones), calculado al cargar
  avance: { cClave: string; cNombre: string; iTotal: number; dPorcentaje: number; cColor: string }[] = [];
  iTotalAvance: number = 0;
  iEnRevision: number = 0;
  iValidadas: number = 0;

  // Desglose por entidad oculto desde 2026-10-29; poner en true para volver a mostrarlo
  mostrarDesglose: boolean = false;

  // Tabla de detalle
  displayedColumns: string[] = ['expand', 'cDescEntidadFederativa', 'tecnicosActivos', 'municipiosCubiertos', 'comunidadesIniciales', 'comunidadesGestion', 'productoresIniciales', 'productoresGestion', 'promComunidadesPorTecnico'];
  dataSource = new MatTableDataSource<REDABIDashboardDetalleDTO>();
  expandedElement: REDABIDashboardDetalleDTO | null = null;
  filtroGlobal: string = '';
  
  @ViewChild(MatSort) sort!: MatSort;

  // Tabla anidada de técnicos
  displayedColumnsTecnicos: string[] = ['cCURP', 'cNombreCompleto', 'municipiosCubiertos', 'comunidades', 'productores', 'promProductoresPorComunidad'];
  tecnicosDataSources: Map<number, MatTableDataSource<REDABIDashboardDetalleTecnicosDTO>> = new Map();
  tecnicosFilter: Map<number, string> = new Map();
  
  cantidadCampana$: Observable<number>;

  // Qué accesos del inicio puede abrir el rol, para no mostrar botones que terminan en MIG_SinPermiso
  acceso: { [ruta: string]: boolean } = {};
  hayAccesosRapidos: boolean = false;

  private _nestedPaginator: MatPaginator | null = null;
  private _nestedSort: MatSort | null = null;

  @ViewChild('nestedPaginator') set nestedPaginator(paginator: MatPaginator) {
    this._nestedPaginator = paginator || null;
    this.enlazarPaginatorYSortActual();
  }

  @ViewChild('nestedSort') set nestedSort(sort: MatSort) {
    this._nestedSort = sort || null;
    this.enlazarPaginatorYSortActual();
  }

  constructor(
    private _utilidadServicio: UtilidadService,
    private _dashboardService: DashboardService,
    private _notificacionesService: NotificacionesService,
    private _revisionService: RevisionService,
    private _router: Router
  ) {
    this.cantidadCampana$ = this._notificacionesService.cantidadCampana$;
  }

  ngOnInit() {
    this.usuario = this._utilidadServicio.obtenerSesionUsuarioStorage();
    this.ponerNombre(this.usuario);
    if (!this.usuario?.cNombrePersona && this.usuario?.iCveUsuario) {
      this._utilidadServicio.detalleUsuario(this.usuario.iCveUsuario)
        .subscribe((res: any) => { if (res?.status && res.value?.cNombrePersona) this.ponerNombre(res.value); });
    }
    this.calcularAccesos();
    this.cargarDashboard();
    this.cargarAvance();
    if (this.mostrarDesglose) {
      this.cargarDetalle();
    }
  }

  // Los roles estatales piden su entidad; el back la fija desde el token de todos modos
  entidadDeAlcance(): number | undefined {
    return (this.usuario?.iCveRol === 2 || this.usuario?.iCveRol === 3 || this.usuario?.iCveRol === 12 || this.usuario?.iCveRol === 13)
      ? this.usuario?.iCveEntidadFederativa
      : undefined;
  }

  // Misma regla que el inicio de Oficinas Centrales: nombre completo en tipo título, el usuario solo si no hay nombre.
  private ponerNombre(usuario: any): void {
    let completo: string = usuario?.cNombrePersona || usuario?.cNombreCompleto
      || `${usuario?.cNombre || ''} ${usuario?.cPrimerApellido || ''} ${usuario?.cSegundoApellido || ''}`.trim();
    if (!completo || completo.includes('@')) completo = usuario?.cUsuario?.includes('@') ? '' : (usuario?.cUsuario || '');
    this.nombre = completo.toLocaleLowerCase('es-MX').replace(/(^|\s)\S/g, c => c.toLocaleUpperCase('es-MX'));
  }

  // Misma fuente que la gráfica de Revisiones (perfil Consulta). Subgerencia (14) y N23 Nacional (21)
  // son revisores: sus conteos por etapa llegan con prefijo ETAPA_ (script PRIMERA_REVISION_38); sin
  // ese script no llegan y la sección no aparece. Los demás revisores y NC sin Revisiones no la piden.
  cargarAvance() {
    if (![0, 2, 3, 4, 6, 12, 14, 21].includes(Number(this.usuario?.iCveRol))) { return; }
    this._revisionService.Lista({
      cPestana: 'TODAS',
      iCveEntidadFederativa: this.entidadDeAlcance() || null,
      iPagina: 1,
      iTamPagina: 1
    }).subscribe({
      next: (res) => {
        if (!res.status) { return; }
        const conteos: { cPestana: string; iTotal: number }[] = res.value?.pestanas || [];
        const prefijo: string = conteos.some(c => c.cPestana?.startsWith('ETAPA_')) ? 'ETAPA_' : '';
        const total = (clave: string) => conteos.find(c => c.cPestana === prefijo + clave)?.iTotal || 0;
        const etapas: [string, string, string][] = [
          ['SIN', 'Aún no entran', '#9ca3af'], ['CZ', 'Coord. de Zona', '#3f5f7a'],
          ['ESTATAL', 'N23 Estatal', '#7a5c1f'], ['SUB', 'Subgerencia', '#6b2a5c'],
          ['NACIONAL', 'N23 Nacional', '#611323'], ['VALIDADO', 'Avanza', '#1e7a46'],
          ['PAGADA', 'Pagadas', '#a57f2c']
        ];
        this.iTotalAvance = etapas.reduce((suma, [clave]) => suma + total(clave), 0);
        if (!this.iTotalAvance) { return; }
        this.iValidadas = total('VALIDADO') + total('PAGADA'); // pagada cuenta como validada
        this.iEnRevision = this.iTotalAvance - this.iValidadas - total('SIN');
        this.avance = etapas.map(([clave, nombre, color]) => ({
          cClave: clave, cNombre: nombre, iTotal: total(clave), cColor: color,
          dPorcentaje: total(clave) * 100 / this.iTotalAvance
        }));
      }
    });
  }

  trackPorEtapa(_: number, a: { cClave: string }): string { return a.cClave; }

  // Misma regla que AuthGuard.hasAccess: bAcceso y coincidencia por sufijo de cRuta ('Avisos' abre 'AdminAvisos'); el rol 0 pasa todo
  calcularAccesos() {
    const permisos: any[] = this._utilidadServicio.obtenerSesionListaPermisosRolStorage() || [];
    const esAdmin: boolean = Number(this.usuario?.iCveRol) === 0;
    const rutas: string[] = ['REDABI_ListaTecnicos', 'REDABI_ListaComunidades', 'REDABI_RastreoDocumental', 'Reportes', 'DescargaFormatos', 'REDABI_Configuracion', 'AdminAvisos', 'NotebookConsultas', 'NotebookConsultasEstatal'];
    rutas.forEach(ruta => {
      this.acceso[ruta] = esAdmin || permisos.some(p => Boolean(p.bAcceso) && p.cRuta && (p.cRuta === ruta || p.cRuta.endsWith(ruta) || ruta.endsWith(p.cRuta)));
    });
    this.acceso['Maiztro'] = this.acceso['NotebookConsultas'] || this.acceso['NotebookConsultasEstatal'];
    this.hayAccesosRapidos = rutas.slice(0, 6).some(ruta => this.acceso[ruta]);
  }

  abrirElMaiztro() {
    const permisos = this._utilidadServicio.obtenerSesionListaPermisosRolStorage();
    const tieneEstatal = Array.isArray(permisos) && permisos.some(p => (p.cRuta === 'NotebookConsultasEstatal' || p.cNombrePagina === 'NotebookConsultasEstatal') && (p.bAcceso || p.bConsulta));
    if (tieneEstatal) {
      this._router.navigate(['/pages/NotebookConsultasEstatal']);
    } else {
      this._router.navigate(['/pages/NotebookConsultas']);
    }
  }

  // Mismo panel que la campanita del encabezado, no uno propio.
  abrirCampana() {
    this._notificacionesService.abrirCampana$.next();
  }

  ngAfterViewInit() {
    setTimeout(() => {
      this.dataSource.sort = this.sort;
    });
  }
  
  private enlazarPaginatorYSortActual() {
    if (!this.expandedElement) return;
    const ds = this.tecnicosDataSources.get(this.expandedElement.iCveEntidadFederativa);
    if (ds) {
      if (this._nestedPaginator) {
        ds.paginator = this._nestedPaginator;
      }
      if (this._nestedSort) {
        ds.sort = this._nestedSort;
      }
    }
  }

  cargarDashboard() {
    this.isLoading = true;
    
    const iCveEntidadFederativa = (this.usuario?.iCveRol === 2 || this.usuario?.iCveRol === 3 || this.usuario?.iCveRol === 12 || this.usuario?.iCveRol === 13) 
      ? this.usuario?.iCveEntidadFederativa 
      : undefined;

    this._dashboardService.obtenerDashboardGeneral(iCveEntidadFederativa).subscribe({
      next: (res) => {
        if (res.status && res.value) {
          this.municipiosCubiertos = res.value.municipiosCubiertos || 0;
          this.tecnicosActivos = res.value.tecnicosActivos || 0;
          this.tecnicosHombres = res.value.tecnicosHombres || 0;
          this.tecnicosMujeres = res.value.tecnicosMujeres || 0;
          this.tecnicosLenguaIndigena = res.value.tecnicosLenguaIndigena || 0;
          this.comunidadesIniciales = res.value.comunidadesIniciales || 0;
          this.comunidadesGestion = res.value.comunidadesGestion || 0;
          this.productoresIniciales = res.value.productoresIniciales || 0;
          this.productoresGestion = res.value.productoresGestion || 0;
          this.productoresLenguaIndigena = res.value.productoresLenguaIndigena || 0;
          this.porcentajeComunidades = res.value.porcentajeComunidades || 0;
          this.porcentajeProductores = res.value.porcentajeProductores || 0;
          this.promComunidadesPorMunicipio = res.value.promComunidadesPorMunicipio || 0;
          this.promProductoresPorComunidad = (res.value.promProductoresPorComunidad && res.value.promProductoresPorComunidad > 0)
            ? res.value.promProductoresPorComunidad
            : (this.comunidadesGestion > 0 ? Number((this.productoresGestion / this.comunidadesGestion).toFixed(1)) : 0);
        }
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error al cargar dashboard:', err);
        this._utilidadServicio.mostrarAlerta('Error al cargar los datos del dashboard', 'error');
        this.isLoading = false;
      }
    });
  }

  cargarDetalle() {
    const iCveEntidadFederativa = (this.usuario?.iCveRol === 2 || this.usuario?.iCveRol === 3 || this.usuario?.iCveRol === 12 || this.usuario?.iCveRol === 13) 
      ? this.usuario?.iCveEntidadFederativa 
      : undefined;

    this._dashboardService.obtenerDashboardDetalle(iCveEntidadFederativa).subscribe({
      next: (res) => {
        if (res.status && res.value) {
          this.dataSource.data = res.value;
          setTimeout(() => {
            if (this.sort) {
              this.dataSource.sort = this.sort;
            }
          });
        }
      },
      error: (err) => {
        console.error('Error al cargar detalle:', err);
        this._utilidadServicio.mostrarAlerta('Error al cargar el desglose del dashboard', 'error');
      }
    });
  }

  toggleRow(element: REDABIDashboardDetalleDTO) {
    if (this.expandedElement === element) {
      this.expandedElement = null;
    } else {
      this.expandedElement = element;
      if (!this.tecnicosDataSources.has(element.iCveEntidadFederativa)) {
        this.cargarTecnicos(element.iCveEntidadFederativa);
      } else {
        setTimeout(() => {
          this.enlazarPaginatorYSortActual();
        });
      }
    }
  }

  cargarTecnicos(iCveEntidadFederativa: number) {
    this._dashboardService.obtenerDashboardDetalleTecnicos(iCveEntidadFederativa).subscribe({
      next: (res) => {
        if (res.status && res.value) {
          const dataSource = new MatTableDataSource<REDABIDashboardDetalleTecnicosDTO>(res.value);
          dataSource.filterPredicate = (data: REDABIDashboardDetalleTecnicosDTO, filter: string) => {
            const searchStr = filter.toLowerCase();
            return data.cCURP.toLowerCase().includes(searchStr) ||
                   data.cNombreCompleto.toLowerCase().includes(searchStr);
          };
          this.tecnicosDataSources.set(iCveEntidadFederativa, dataSource);
          if (this.expandedElement?.iCveEntidadFederativa === iCveEntidadFederativa) {
            setTimeout(() => {
              this.enlazarPaginatorYSortActual();
            });
          }
        }
      },
      error: (err) => {
        console.error('Error al cargar técnicos:', err);
        this._utilidadServicio.mostrarAlerta('Error al cargar el detalle de técnicos', 'error');
      }
    });
  }

  applyFilterTecnicos(iCveEntidadFederativa: number, filterValue: string) {
    const dataSource = this.tecnicosDataSources.get(iCveEntidadFederativa);
    if (dataSource) {
      dataSource.filter = filterValue.trim().toLowerCase();
      if (dataSource.paginator) {
        dataSource.paginator.firstPage();
      }
    }
    this.tecnicosFilter.set(iCveEntidadFederativa, filterValue);
  }

  applyFilterGlobal(filterValue: string) {
    this.filtroGlobal = filterValue.trim().toLowerCase();
    this.tecnicosDataSources.forEach((dataSource) => {
      dataSource.filter = this.filtroGlobal;
    });
    if (this.filtroGlobal) {
      const entidadesConResultados = Array.from(this.tecnicosDataSources.entries())
        .filter(([_, dataSource]) => dataSource.filteredData.length > 0)
        .map(([iCveEntidadFederativa, _]) => iCveEntidadFederativa);
      
      if (entidadesConResultados.length === 1) {
        const entidad = this.dataSource.data.find(e => e.iCveEntidadFederativa === entidadesConResultados[0]);
        if (entidad) {
          this.expandedElement = entidad;
        }
      }
    }
  }

  getTecnicosDataSource(iCveEntidadFederativa: number): MatTableDataSource<REDABIDashboardDetalleTecnicosDTO> | undefined {
    return this.tecnicosDataSources.get(iCveEntidadFederativa);
  }

  getFilterValue(iCveEntidadFederativa: number): string {
    return this.tecnicosFilter.get(iCveEntidadFederativa) || '';
  }
  
  getTotalResultadosBusqueda(): number {
    if (!this.filtroGlobal) return 0;
    return Array.from(this.tecnicosDataSources.values())
      .reduce((total, dataSource) => total + dataSource.filteredData.length, 0);
  }

  getPorcentaje(gestion: number, inicial: number): number {
    if (!inicial || inicial === 0) return 0;
    const pct = (gestion * 100) / inicial;
    return Math.round(pct * 10) / 10;
  }
}
