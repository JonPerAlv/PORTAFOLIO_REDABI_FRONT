import { Component, OnInit, ViewChild, AfterViewInit, OnDestroy, ChangeDetectionStrategy, ViewEncapsulation, ChangeDetectorRef } from '@angular/core';
import { SelectionModel } from '@angular/cdk/collections';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { MatSort } from '@angular/material/sort';
import { Router } from '@angular/router';
import { lastValueFrom, Subject, Subscription, takeUntil, debounceTime } from 'rxjs';
import { REDABITecnicoDTO } from 'src/app/Interfaces/REDABI-tecnico-dto';
import { VDatosTecnicoConteosDTO } from 'src/app/Interfaces/v-datos-tecnico-conteos-dto';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { TecnicosService } from 'src/app/Services/tecnicos.service';
import { ProductorService } from 'src/app/Services/productor.service';
import { RedabiMigracionDialogComponent } from '../redabi-migracion-dialog/redabi-migracion-dialog.component';
import { MatDialog } from '@angular/material/dialog';
import Swal from 'sweetalert2';

@Component({
    selector: 'app-REDABI-lista-tecnicos',
    templateUrl: './redabi-lista-tecnicos.component.html',
    styleUrls: ['./redabi-lista-tecnicos.component.css'],
    standalone: false,
    changeDetection: ChangeDetectionStrategy.Default,
    encapsulation: ViewEncapsulation.None
})
export class REDABIListaTecnicosComponent implements OnInit, AfterViewInit, OnDestroy {


  displayedColumns: string[] = []

  dataSource = new MatTableDataSource<VDatosTecnicoConteosDTO>();
  selection = new SelectionModel<VDatosTecnicoConteosDTO>(true, []);
  totalRecords = 0;
  pageSize = 10;
  pageSizeOptions = [5, 10, 25];
  isLoading = false;

  // Filtros
  filtroNombre: string = '';
  filtroEstado: string = '';
  filtroMunicipio: string = '';
  filtroCargo: string = '';
  filtroEstatus: number | null = null;
  filtroValidado: boolean | null = null;

  // Estado de la UI de filtros
  filtrosExpanded = true;
  filtrosActivos = 0;

  // Estadísticas
  stats: {
    totalTecnicos: number,
    activos: number,
    inactivos: number,
    validados: number,
    noValidados: number
  } = {
      totalTecnicos: 0,
      activos: 0,
      inactivos: 0,
      validados: 0,
      noValidados: 0
    };

  @ViewChild(MatPaginator) paginator: MatPaginator;
  @ViewChild(MatSort) sort: MatSort;
  estados: string[] = [];
  municipios: string[] = [];
  cargos: string[] = [];
  datosOriginales: VDatosTecnicoConteosDTO[] = [];
  usuario: any;

  private destroy$ = new Subject<void>();
  private sessionSubscription: Subscription;
  private nombreFilterSubject = new Subject<string>();

  constructor(private router: Router, 
    private _tecnicosService: TecnicosService,
    private _productorService: ProductorService,
    private utilidadService: UtilidadService,
    private _dialog: MatDialog,
    private cdr: ChangeDetectorRef
  ) {
    this.usuario = this.utilidadService.obtenerSesionUsuarioStorage();
    this.sessionSubscription = this.utilidadService.getNotificationObservable()
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.onSessionChange();
      });
  }

  ngOnInit(): void {
    //this.analytics.trackPageView('/pages/REDABI_ListaTecnicos', 'REDABI - REDABI_ListaTecnicos');

    // Configurar debouncing para el filtro de nombre (300ms)
    this.nombreFilterSubject
      .pipe(
        takeUntil(this.destroy$),
        debounceTime(300)
      )
      .subscribe(() => this.aplicarFiltros());

    const usuarioSesion = this.utilidadService.obtenerSesionUsuarioStorage();
    if (usuarioSesion) {
      this.usuario = usuarioSesion;
    }

    this.loadTecnicos();

    const rolUsuario = Number(this.usuario?.iCveRol);
    // this.analytics.trackEvent('[Lista Tecnicos] entra rol: ' + rolUsuario, 'acceso', 'Lista Tecnicos');
    if (rolUsuario === 0 || rolUsuario === 6) {
      this.displayedColumns = [
        'select',
        'verDetalleTecnico',
        'cNombreCompleto',
        'ubicacion',
        'cDescCargoTecnico',
        'iCveConteoProductores',
        
        'cDescEstatusOperacion',
        'bValidado',
        'baja',
        'reincorporar',
        'validar',
        'enviarCorreo'
      ];
    }
    else if (rolUsuario === 2 || rolUsuario === 7 ) {
      this.displayedColumns = [
        'verDetalleTecnico',
        'cNombreCompleto',
        'ubicacion',
        'cDescCargoTecnico',
        'iCveConteoProductores',
        'verProductores',
        'cDescEstatusOperacion',
        'bValidado',
        'validar'
      ];
    }
    else if (rolUsuario === 12) {
      this.displayedColumns = [
        'verDetalleTecnico',
        'cNombreCompleto',
        'ubicacion',
        'cDescCargoTecnico',
        'iCveConteoProductores',
        'iCveConteoECA',
        'cDescEstatusOperacion',
        'bValidado',
      ];
    }
    else {
      this.displayedColumns = [
        'verDetalleTecnico',
        'cNombreCompleto',
        'ubicacion',
        'cDescCargoTecnico',
        'cDescEstatusOperacion',
        'bValidado'
      ];
    }

    let permisosEdicion=this.utilidadService.getPermisoPaginaActual()
  }
  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
    
    // Configurar ordenamiento personalizado
    this.dataSource.sortingDataAccessor = (item, property) => {
      switch (property) {
        case 'cNombreCompleto': return `${item.cNombre} ${item.cPrimerApellido} ${item.cSegundoApellido || ''}`;
        case 'ubicacion': return item.cDescEntidadFederativa;
        default: return item[property];
      }
    };
    
    // Ordenar inicialmente por estado y luego por CURP
    if (this.sort) {
      this.sort.active = 'iCveEntidadFederativa';
      this.sort.direction = 'asc';
      this.dataSource.data = this.ordenarDatos(this.dataSource.data);
      // Forzar detección de cambios para evitar ExpressionChangedAfterItHasBeenCheckedError
      this.cdr.detectChanges();
    }
  }

  private ordenarDatos(datos: VDatosTecnicoConteosDTO[]): VDatosTecnicoConteosDTO[] {
    return datos.sort((a, b) => {
      // Primero por estado
      const estadoCompare = (a.iCveEntidadFederativa || 0) - (b.iCveEntidadFederativa || 0);
      if (estadoCompare !== 0) return estadoCompare;
      
      // Luego por CURP
      const curpA = a.cCURP || '';
      const curpB = b.cCURP || '';
      return curpA.localeCompare(curpB);
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    if (this.sessionSubscription) {
      this.sessionSubscription.unsubscribe();
    }
  }

  private onSessionChange(): void {
    // Limpiar datos cuando se cierra sesión
    this.usuario = null;
    this.dataSource.data = [];
    this.datosOriginales = [];
    this.estados = [];
    this.municipios = [];
    this.cargos = [];
    this.totalRecords = 0;
    this.stats = {
      totalTecnicos: 0,
      activos: 0,
      inactivos: 0,
      validados: 0,
      noValidados: 0
    };
    this.filtroNombre = '';
    this.filtroEstado = '';
    this.filtroMunicipio = '';
    this.filtroCargo = '';
    this.filtroEstatus = null;
    this.filtroValidado = null;
    
    // Recargar datos del nuevo usuario si existe
    const nuevoUsuario = this.utilidadService.obtenerSesionUsuarioStorage();
    if (nuevoUsuario) {
      this.usuario = nuevoUsuario;
      this.loadTecnicos();
    }
  }

  async loadTecnicos(): Promise<void> {
    this.isLoading = true;
    
    try {
      const usuarioSesion = this.utilidadService.obtenerSesionUsuarioStorage();
      if (usuarioSesion) {
        this.usuario = usuarioSesion;
      }

      const filtro: REDABITecnicoDTO = {};
      if (this.usuario?.iCveEntidadFederativa) {
        filtro.iCveEntidadFederativa = this.usuario.iCveEntidadFederativa;
      }

      const response = await lastValueFrom(
        this._tecnicosService.REDABI_Leer_Lista_V_DatosTecnico_Conteos(filtro)
      );

      if (response.status && response.value) {
        // Filtrar por rol de forma más eficiente
        let data = Array.isArray(response.value) ? response.value : [];

        // Asignar datos de una sola vez
        this.datosOriginales = data;
        this.dataSource.data = this.ordenarDatos(data); // Ordenar antes de asignar
        this.totalRecords = data.length;

        // Procesar todo en paralelo de forma más eficiente
        this.procesarDatosOptimizado(data);
      } else {
        this.datosOriginales = [];
        this.dataSource.data = [];
        this.totalRecords = 0;
        this.procesarDatosOptimizado([]);
      }
    } catch (error) {
      console.error('Error al cargar técnicos:', error);
      this.utilidadService.mostrarAlerta('Error al cargar la lista de técnicos', 'error');
    } finally {
      this.isLoading = false;
    }
  }

  // Método optimizado que procesa todos los datos de una sola pasada
  private procesarDatosOptimizado(tecnicos: VDatosTecnicoConteosDTO[]): void {
    const estadosSet = new Set<string>();
    const municipiosSet = new Set<string>();
    const cargosSet = new Set<string>();
    
    let activos = 0;
    let inactivos = 0;
    let validados = 0;

    // Una sola iteración para extraer todo
    tecnicos.forEach(t => {
      // Estados, municipios y cargos
      if (t.cDescEntidadFederativa) estadosSet.add(t.cDescEntidadFederativa.trim());
      if (t.cDescMunicipio) municipiosSet.add(t.cDescMunicipio.trim());
      if (t.cDescCargoTecnico) cargosSet.add(t.cDescCargoTecnico.trim());
      
      // Estadísticas
      if (t.iCveEstatusOperacion === 7) activos++;
      else if (t.iCveEstatusOperacion === 8) inactivos++;
      if (t.bValidado) validados++;
    });

    // Asignar resultados ordenados alfabéticamente
    this.estados = Array.from(estadosSet).sort();
    this.municipios = Array.from(municipiosSet).sort();
    this.cargos = Array.from(cargosSet).sort();
    
    this.stats = {
      totalTecnicos: tecnicos.length,
      activos,
      inactivos,
      validados,
      noValidados: tecnicos.length - validados
    };
  }

  calcularEstadisticas(tecnicos: VDatosTecnicoConteosDTO[]): void {
    this.stats = {
      totalTecnicos: tecnicos.length,
      activos: tecnicos.filter(t => t.iCveEstatusOperacion === 7).length,
      inactivos: tecnicos.filter(t => t.iCveEstatusOperacion === 8).length,
      validados: tecnicos.filter(t => t.bValidado).length,
      noValidados: tecnicos.filter(t => !t.bValidado).length
    };
  }

  onPaginateChange(event): void {
    this.pageSize = event.pageSize;
  }

  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();

    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  // Método para formatear nombre completo sin espacios múltiples
  getNombreCompleto(row: VDatosTecnicoConteosDTO): string {
    const partes = [
      row.cNombre?.trim() || '',
      row.cPrimerApellido?.trim() || '',
      row.cSegundoApellido?.trim() || ''
    ];
    // Filtrar partes vacías y unir con un solo espacio
    return partes.filter(p => p.length > 0).join(' ');
  }

  exportarCSV(): void {
    const BOM = "\uFEFF";
    const headers = [
      'Nombre',
      'Primer Apellido',
      'Segundo Apellido',
      'CURP',
      'Entidad Federativa',
      'Municipio',
      'Cargo',
      'No Productores',
      'No Comunidades Milperas',
      'Estatus',
      'Validado',
      'Usuario',
      'Fecha Ultima Actualización'
    ];

    const rows = this.dataSource.filteredData.map(tecnico => [
      `"${tecnico.cNombre}"`,
      `"${tecnico.cPrimerApellido || ''}"`,
      `"${tecnico.cSegundoApellido || ''}"`,
      `"${tecnico.cCURP}"`,
      `"${tecnico.cDescEntidadFederativa}"`,
      `"${tecnico.cDescMunicipio}"`,
      `"${tecnico.cDescCargoTecnico}"`,
      tecnico.iCveConteoProductores || 0,
      tecnico.iCveConteoECA || 0,
      `"${tecnico.cDescEstatusOperacion}"`,
      tecnico.bValidado ? 'Sí' : 'No',
      tecnico.cUsuario,
      `"${this.utilidadService.ObtenerFechaFormateada(tecnico.dFechaUltimaActualizacion) || ''}"`
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `tecnicos_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }



  ReincorporarTecnico(item: VDatosTecnicoConteosDTO) {

    Swal.fire({
      title: 'Procesando reincorporación',
      html: 'Por favor espere...',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    const usuario = this.utilidadService.obtenerSesionUsuarioStorage();
    const request = {
      iCveTecnico: item.iCveTecnico,
      iCveUsuarioRegistro: usuario?.iCveUsuario || 1
    };

    this._tecnicosService.REDABI_ReincorporarTecnico(request).subscribe({
      next: (response) => {
        Swal.close();
        if (response.status) {
          Swal.fire({
            title: 'Éxito',
            html: `El técnico <strong>${item.cNombre} ${item.cPrimerApellido}</strong> ha sido reincorporado.`,
            icon: 'success'
          }).then(() => {
            this.loadTecnicos();
          });
        } else {
          Swal.fire('Error', response.msg || 'Error al reincorporar al técnico', 'error');
        }
      },
      error: (error) => {
        Swal.close();
        console.error('Error al reincorporar:', error);
        Swal.fire('Error', 'Ocurrió un error al reincorporar al técnico', 'error');
      }
    });
  }

  ValidarTecnico(item: VDatosTecnicoConteosDTO): void {

    let usuario = this.utilidadService.obtenerSesionUsuarioStorage();
    Swal.fire({
      title: '¿Deseas validar al técnico?',
      html: `Se validará al técnico <strong>${item.cNombre} ${item.cPrimerApellido}</strong>.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, validar',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        Swal.fire({
          title: 'Validando técnico',
          html: 'Por favor espere...',
          allowOutsideClick: false,
          didOpen: () => {
            Swal.showLoading();
          }
        });
        
        const request = {
          iCveTecnico: item.iCveTecnico,
          iCveUsuarioUltimaActualizacion: usuario?.iCveUsuario || 1
        };
        
        this._tecnicosService.REDABI_ValidarTecnico(request).subscribe({
          next: (response) => {
            Swal.close();
            if (response.status) {
              Swal.fire({
                title: 'Éxito',
                html: `El técnico <strong>${item.cCURP}</strong> ha sido validado correctamente.`,
                icon: 'success'
              }).then(() => {
                this.loadTecnicos();
              });
            } else {
              Swal.fire('Error', response.msg || 'Error al validar al técnico', 'error');
            }
          },
          error: (error) => {
            Swal.close();
            console.error('Error al validar técnico:', error);
            Swal.fire('Error', 'Ocurrió un error al validar al técnico', 'error');
          }
        });
      }
    });
  }

  async confirmarBaja(tecnico: VDatosTecnicoConteosDTO): Promise<void> {
    const conteoProductores = tecnico.iCveConteoProductores || 0;
    const conteoECA = tecnico.iCveConteoECA || 0;

    // Si tiene productores o comunidades asignadas, exigir reasignación obligatoria
    if (conteoProductores > 0 || conteoECA > 0) {
      const result = await Swal.fire({
        title: 'Asignaciones Detectadas',
        html: `El técnico <strong>${tecnico.cNombre} ${tecnico.cPrimerApellido}</strong> tiene a su cargo <strong>${conteoProductores} productor(es)</strong> y <strong>${conteoECA} comunidad(es)</strong>.<br><br>Para evitar registros huérfanos, debe migrar/reasignar sus responsabilidades a otro técnico activo antes de procesar la baja.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Reasignar Asignaciones',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#2563eb'
      });

      if (result.isConfirmed) {
        this.migrarProductores(tecnico);
      }
      return;
    }

    // Si no tiene asignaciones, solicitar motivo de baja y observaciones
    const { value: formValues } = await Swal.fire({
      title: 'Confirmar Baja de Técnico',
      html: `
        <div style="text-align: left; margin-bottom: 12px;">
          <p>Técnico: <strong>${tecnico.cNombre} ${tecnico.cPrimerApellido}</strong></p>
        </div>
        <div class="swal-custom-group">
          <label class="swal-custom-label">Motivo de Baja <span style="color:red;">*</span></label>
          <select id="swal-motivo-select" class="swal-custom-select" style="margin-bottom: 8px;">
            <option value="Renuncia voluntaria">Renuncia voluntaria</option>
            <option value="Reestructuración de zona">Reestructuración de zona</option>
            <option value="Incumplimiento administrativo">Incumplimiento administrativo</option>
            <option value="Cambio de adscripción">Cambio de adscripción</option>
            <option value="Otro">Otro motivo</option>
          </select>
          <textarea id="swal-motivo-obs" class="swal-custom-input" placeholder="Detalle las observaciones de la baja..." rows="3"></textarea>
        </div>
      `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Procesar Baja',
      cancelButtonText: 'Cancelar',
      preConfirm: () => {
        const selectVal = (document.getElementById('swal-motivo-select') as HTMLSelectElement).value;
        const obsVal = (document.getElementById('swal-motivo-obs') as HTMLTextAreaElement).value;
        if (!obsVal && selectVal === 'Otro') {
          Swal.showValidationMessage('Debe ingresar las observaciones para la baja');
          return false;
        }
        return {
          cMotivoBaja: `${selectVal}: ${obsVal}`.trim()
        };
      }
    });

    if (formValues) {
      this.EjecutarBajaTecnico(tecnico, formValues.cMotivoBaja);
    }
  }

  EjecutarBajaTecnico(tecnico: VDatosTecnicoConteosDTO, cMotivoBaja: string = 'Baja administrativa') {
    Swal.fire({
      title: 'Procesando baja',
      html: 'Por favor espere...',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    const usuario = this.utilidadService.obtenerSesionUsuarioStorage();
    const request = {
      iCveTecnico: tecnico.iCveTecnico,
      iCveUsuarioActualiza: usuario?.iCveUsuario || 1,
      cMotivoBaja: cMotivoBaja
    };

    this._tecnicosService.REDABI_DarDeBajaTecnico(request).subscribe({
      next: (response) => {
        Swal.close();
        if (response.status) {
          Swal.fire({
            title: 'Éxito',
            html: `El técnico <strong>${tecnico.cNombre} ${tecnico.cPrimerApellido}</strong> ha sido dado de baja correctamente.`,
            icon: 'success'
          }).then(() => {
            this.loadTecnicos();
          });
        } else {
          Swal.fire('Error', response.msg || 'Error al dar de baja al técnico', 'error');
        }
      },
      error: (error) => {
        Swal.close();
        console.error('Error al dar de baja:', error);
        Swal.fire('Error', 'Ocurrió un error al dar de baja al técnico', 'error');
      }
    });
  }

  obtenerEstadosUnicos(tecnicos: VDatosTecnicoConteosDTO[]): string[] {
    return [...new Set(
      tecnicos
        .filter(t => t.cDescEntidadFederativa)
        .map(t => t.cDescEntidadFederativa.trim())
    )].sort((a, b) => a.localeCompare(b));
  }

  obtenerCargosUnicos(tecnicos: VDatosTecnicoConteosDTO[]): string[] {
    return [...new Set(
      tecnicos
        .filter(t => t.cDescCargoTecnico)
        .map(t => t.cDescCargoTecnico.trim())
    )].sort((a, b) => a.localeCompare(b));
  }

  aplicarFiltros(): void {
    // Contar filtros activos
    this.contarFiltrosActivos();
    
    // Filtrado optimizado: aplicar todos los filtros en una sola pasada
    const nombreLower = this.filtroNombre?.toLowerCase().trim();
    
    const datosFiltrados = this.datosOriginales.filter(t => {
      // Filtro por nombre (búsqueda en nombre, apellidos y CURP)
      if (nombreLower) {
        const matchNombre = t.cNombre?.toLowerCase().includes(nombreLower);
        const matchApellido1 = t.cPrimerApellido?.toLowerCase().includes(nombreLower);
        const matchApellido2 = t.cSegundoApellido?.toLowerCase().includes(nombreLower);
        const matchCURP = t.cCURP?.toLowerCase().includes(nombreLower);
        
        if (!matchNombre && !matchApellido1 && !matchApellido2 && !matchCURP) return false;
      }
      
      // Filtro por estado
      if (this.filtroEstado && t.cDescEntidadFederativa !== this.filtroEstado) return false;
      
      // Filtro por municipio
      if (this.filtroMunicipio && t.cDescMunicipio !== this.filtroMunicipio) return false;
      
      // Filtro por cargo
      if (this.filtroCargo && t.cDescCargoTecnico !== this.filtroCargo) return false;
      
      // Filtro por estatus
      if (this.filtroEstatus !== null && t.iCveEstatusOperacion !== this.filtroEstatus) return false;
      
      // Filtro por validación
      if (this.filtroValidado !== null && t.bValidado !== this.filtroValidado) return false;
      
      return true;
    });

    this.dataSource.data = this.ordenarDatos(datosFiltrados);
    this.totalRecords = datosFiltrados.length;

    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  contarFiltrosActivos(): void {
    this.filtrosActivos = 0;
    if (this.filtroNombre) this.filtrosActivos++;
    if (this.filtroEstado) this.filtrosActivos++;
    if (this.filtroMunicipio) this.filtrosActivos++;
    if (this.filtroCargo) this.filtrosActivos++;
    if (this.filtroEstatus !== null) this.filtrosActivos++;
    if (this.filtroValidado !== null) this.filtrosActivos++;
  }

  toggleFiltros(): void {
    this.filtrosExpanded = !this.filtrosExpanded;
  }

  limpiarFiltroIndividual(filtro: string): void {
    switch (filtro) {
      case 'nombre':
        this.filtroNombre = '';
        break;
      case 'estado':
        this.filtroEstado = '';
        break;
      case 'municipio':
        this.filtroMunicipio = '';
        break;
      case 'cargo':
        this.filtroCargo = '';
        break;
      case 'estatus':
        this.filtroEstatus = null;
        break;
      case 'validado':
        this.filtroValidado = null;
        break;
    }
    this.aplicarFiltros();
  }

  resetearFiltros(): void {
    this.filtroNombre = '';
    this.filtroEstado = '';
    this.filtroMunicipio = '';
    this.filtroCargo = '';
    this.filtroEstatus = null;
    this.filtroValidado = null;
    this.filtrosActivos = 0;
    this.aplicarFiltros();
  }

  // Método optimizado con debouncing para el filtro de nombre
  onNombreFilterChange(value: string): void {
    this.nombreFilterSubject.next(value);
  }


  editarTecnico(item: VDatosTecnicoConteosDTO) {
    this.router.navigate(
      ['/pages/REDABI_NC_Edit_Datos_Tecnico'],
      { state: { iCveTecnico: item.iCveTecnico } }
    );
  }

  nuevoTecnico() {
    this.router.navigate(['/pages/REDABI_NC_Edit_Datos_Tecnico'], { state: { iCveTecnico: null } });
  }

  // Navegar al detalle del técnico (ahora misma pantalla que agregar)
  viewTecnicoDetails(iCveTecnico: number) {
    this.router.navigate(['/pages/REDABI_NC_Edit_Datos_Tecnico'], { 
      state: { iCveTecnico: iCveTecnico } 
    });
  }



  // Track by definitions
  trackByTecnicoId(index: number, item: VDatosTecnicoConteosDTO): number {
    return item.iCveTecnico;
  }

  trackByIndex(index: number, item: string): string {
    return item;
  }

  // Métodos faltantes para compilar
  reasignarTodo(row: any) {
}

  reasignarECAs(row: any) {
}

  reasignarProductoresAvanzado(row: any) {
}

  verECA(row: any) {
}

  verProductores(row: any) {
    this.router.navigate(['/pages/REDABI_ListaComunidades'], { state: { iCveTecnico: row.iCveTecnico, nombreTecnico: row.cNombre } });
  }

  migrarProductores(row: any) {
    this._dialog.open(RedabiMigracionDialogComponent, {
      width: '500px',
      data: {
        iCveTecnicoOrigen: row.iCveTecnico,
        nombreTecnico: `${row.cNombre} ${row.cPrimerApellido}`,
        totalProductores: row.iCveConteoProductores
      }
    }).afterClosed().subscribe(result => {
      if (result) {
        this.loadTecnicos();
      }
    });
  }

  /** Whether the number of selected elements matches the total number of rows. */
  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.dataSource.data.length;
    return numSelected === numRows;
  }

  /** Selects all rows if they are not all selected; otherwise clear selection. */
  masterToggle() {
    this.isAllSelected() ?
        this.selection.clear() :
        this.dataSource.data.forEach(row => this.selection.select(row));
  }

  async enviarCorreosInscripcion(items?: VDatosTecnicoConteosDTO[]) {
    const seleccionados = items || this.selection.selected;
    
    if (seleccionados.length === 0) {
      this.utilidadService.mostrarAlerta('Seleccione al menos un técnico para enviar el correo', 'warning');
      return;
    }

    const ids = seleccionados.map(s => s.iCveTecnico).filter(id => id !== undefined) as number[];

    const result = await Swal.fire({
      title: '¿Enviar correo de inscripción?',
      text: `Se enviará el correo a ${ids.length} técnico(s) seleccionado(s).`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, enviar',
      cancelButtonText: 'Cancelar'
    });

    if (result.isConfirmed) {
      this.isLoading = true;
      try {
        const resp = await lastValueFrom(this._tecnicosService.REDABI_EnviarCorreoInscripcion(ids));
        if (resp.status) {
          this.utilidadService.mostrarAlerta('Correos enviados exitosamente', 'success');
          this.selection.clear();
        }
      } catch (e) {
        console.error(e);
        this.utilidadService.mostrarAlerta('Ocurrió un error al enviar los correos', 'error');
      } finally {
        this.isLoading = false;
      }
    }
  }
}
