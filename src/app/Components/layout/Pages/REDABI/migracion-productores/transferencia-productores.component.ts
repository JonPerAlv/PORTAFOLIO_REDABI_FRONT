import { Component, OnInit, ViewChild, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormControl } from '@angular/forms';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { MatDialog } from '@angular/material/dialog';
import { SelectionModel } from '@angular/cdk/collections';
import { ReplaySubject, Subject, forkJoin } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import { TecnicosService } from 'src/app/Services/tecnicos.service';
import { ComunidadesService } from 'src/app/Services/comunidades.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-transferencia-productores',
  templateUrl: './transferencia-productores.component.html',
  styleUrls: ['./transferencia-productores.component.css'],
  standalone: false
})
export class TransferenciaProductoresComponent implements OnInit, OnDestroy {
  idRol: number = 0;
  idTecnico: number = 0;
  idEntidadFederativa: number | null = null;

  // Filtros
  filtroEntidad: number | null = null;
  filtroMunicipio: number | null = null;
  filtroTecnico: number | null = null;
  filtroTextoComunidad: string = '';
  filtroBusquedaProductor: string = '';

  // Controles de Búsqueda ngx-mat-select-search
  public filterCtrlEntidad: FormControl = new FormControl();
  public filterCtrlMunicipio: FormControl = new FormControl();
  public filterCtrlTecnico: FormControl = new FormControl();

  // Flujos de Listas Filtradas
  public filteredEntidades: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredMunicipios: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredTecnicos: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);

  protected _onDestroy = new Subject<void>();

  loading: boolean = false;
  comunidades: any[] = [];
  comunidadesFiltradas: any[] = [];
  comunidadSeleccionada: any | null = null;
  mostrarListaComunidadesMobile: boolean = true;

  // Control de Selección Múltiple
  seleccion = new SelectionModel<any>(true, []);

  // Catálogos
  listaEntidades: any[] = [];
  listaMunicipios: any[] = [];
  listaTecnicos: any[] = [];
  todosLosTecnicos: any[] = [];

  // Productores de la comunidad seleccionada
  dataSourceProductores = new MatTableDataSource<any>([]);
  displayedColumnsProductores: string[] = ['seleccion', 'iCveProductor', 'cNombreProductor', 'cCURP', 'cTelefonoMovil', 'bActivo', 'acciones'];

  @ViewChild(MatPaginator) paginatorProductores!: MatPaginator;
  @ViewChild(MatSort) sortProductores!: MatSort;
  @ViewChild('modalTransferencia') modalTransferencia!: any;

  // Modal de Transferencia Institucional
  modalComunidadDestino: number | null = null;
  modalMotivo: string = '';
  modalTransferiendo: boolean = false;
  comunidadesDestinoDisponibles: any[] = [];
  cantidadATransferir: number = 0;
  productorIndividualNombre: string = '';

  constructor(
    private http: HttpClient,
    private _utilidadService: UtilidadService,
    private _unidadesService: UnidadesService,
    private _tecnicosService: TecnicosService,
    private _comunidadesService: ComunidadesService,
    private dialog: MatDialog
  ) { }

  ngOnInit(): void {
    this.cargarSesion();
    this.inicializarBusquedaFiltros();
    this.cargarCatalogos();
  }

  ngOnDestroy(): void {
    this._onDestroy.next();
    this._onDestroy.complete();
  }

  cargarSesion(): void {
    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    this.idRol = usuario.iCveRol || 0;
    this.idTecnico = usuario.iCveTecnico || 0;
    this.idEntidadFederativa = usuario.iCveEntidadFederativa || null;

    if (this.idRol === 1 && this.idTecnico > 0) {
      this.filtroTecnico = this.idTecnico;
      this.filtroEntidad = this.idEntidadFederativa;
      if (this.filtroEntidad) {
        this.cargarMunicipios();
      }
    } else if (this.idEntidadFederativa) {
      this.filtroEntidad = this.idEntidadFederativa;
      this.cargarMunicipios();
    }
  }

  inicializarBusquedaFiltros(): void {
    this.filterCtrlEntidad.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      this.filtrarListaLocal(this.filterCtrlEntidad, this.listaEntidades, this.filteredEntidades, 'cDescEntidadFederativa');
    });
    this.filterCtrlMunicipio.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      this.filtrarListaLocal(this.filterCtrlMunicipio, this.listaMunicipios, this.filteredMunicipios, 'cDescMunicipio');
    });
    this.filterCtrlTecnico.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      this.filtrarListaLocal(this.filterCtrlTecnico, this.listaTecnicos, this.filteredTecnicos, 'cNombreTecnico');
    });
  }

  private filtrarListaLocal(ctrl: FormControl, source: any[], subject: ReplaySubject<any[]>, field: string): void {
    if (!source) return;
    let search = ctrl.value;
    if (!search) { subject.next(source.slice()); return; }
    search = search.toLowerCase();
    subject.next(source.filter(item => {
      const val = item[field];
      return val && val.toLowerCase().includes(search);
    }));
  }

  padClave(num: any, size: number): string {
    let s = num + '';
    while (s.length < size) s = '0' + s;
    return s;
  }

  cargarCatalogos(): void {
    this._unidadesService.Leer_CatEntidadFederativa_Todas().subscribe({
      next: (res) => { 
        if (res.status) {
          this.listaEntidades = (res.value || []).map((e: any) => ({
            ...e,
            cDescEntidadFederativa: `${this.padClave(e.iCveEntidadFederativa, 2)} - ${e.cDescEntidadFederativa}`
          }));
          this.filteredEntidades.next(this.listaEntidades.slice());
          
          this._tecnicosService.REDABI_Leer_Lista_V_DatosTecnico({}).subscribe({
            next: (resTec) => { 
              if (resTec.status) {
                this.todosLosTecnicos = (resTec.value || []).map((t: any) => ({
                  ...t,
                  cNombreTecnico: t.cNombreTecnico || `${t.cNombre || ''} ${t.cPrimerApellido || ''} ${t.cSegundoApellido || ''}`.trim()
                }));
                this.filtrarTecnicosPorEntidad();
                
                if (this.filtroTecnico) {
                  this.cargarDatos();
                }
              }
            }
          });
        }
      }
    });
  }

  cargarMunicipios(): void {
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
    }
  }

  filtrarTecnicosPorEntidad(): void {
    if (this.idRol === 1 && this.idTecnico > 0) {
      this.listaTecnicos = this.todosLosTecnicos.filter(t => t.iCveTecnico === this.idTecnico);
    } else if (this.filtroEntidad) {
      this.listaTecnicos = this.todosLosTecnicos.filter(t => t.iCveEntidadFederativa === this.filtroEntidad);
    } else {
      this.listaTecnicos = [];
    }
    this.filteredTecnicos.next(this.listaTecnicos.slice());
  }

  onEntidadChange(): void {
    this.filtroMunicipio = null;
    this.listaMunicipios = [];
    this.filteredMunicipios.next([]);
    this.filtroTecnico = null;
    this.filtrarTecnicosPorEntidad();
    this.cargarMunicipios();
    this.cargarDatos();
  }

  cargarDatos(): void {
    if (!this.filtroTecnico) {
      this.comunidades = [];
      this.comunidadesFiltradas = [];
      this.comunidadSeleccionada = null;
      this.dataSourceProductores.data = [];
      return;
    }

    this.loading = true;
    this.comunidadSeleccionada = null;
    this.mostrarListaComunidadesMobile = true;
    this.dataSourceProductores.data = [];
    this.seleccion.clear();

    const queryParam = `?iCveTecnico=${this.filtroTecnico}`;
    
    this.http.get<any>(`${environment.endpoint}Comunidades/Lista${queryParam}`).subscribe({
      next: (res) => {
        if (res.status) {
          const comList = res.value || [];
          
          this.http.get<any>(`${environment.endpoint}Productor/Lista?iCveTecnico=${this.filtroTecnico}`).subscribe({
            next: (resProd) => {
              this.loading = false;
              const prodList = resProd.status ? (resProd.value || []) : [];
              
              this.comunidades = comList.map((c: any) => {
                const activos = prodList.filter((p: any) => p.iCveComunidad === c.iCveComunidad && p.bActivo === true).length;
                return { ...c, nProductoresActivos: activos };
              });
              
              this.filtrarComunidadesLocales();
            },
            error: () => {
              this.loading = false;
              this.comunidades = comList.map((c: any) => ({ ...c, nProductoresActivos: 0 }));
              this.filtrarComunidadesLocales();
            }
          });
        } else {
          this.loading = false;
          this.comunidades = [];
          this.comunidadesFiltradas = [];
        }
      },
      error: () => {
        this.loading = false;
        this._utilidadService.mostrarAlerta('Error al cargar comunidades milperas', 'error');
      }
    });
  }

  filtrarComunidadesLocales(): void {
    let list = [...this.comunidades];

    if (this.filtroEntidad) {
      list = list.filter(c => c.iCveEntidadFederativa === this.filtroEntidad);
    }
    if (this.filtroMunicipio) {
      list = list.filter(c => c.iCveMunicipio === this.filtroMunicipio);
    }
    if (this.filtroTextoComunidad.trim() !== '') {
      const q = this.filtroTextoComunidad.toLowerCase();
      list = list.filter(c => 
        c.cNombreComunidad?.toLowerCase().includes(q) || 
        c.cClaveComunidad?.toLowerCase().includes(q)
      );
    }

    this.comunidadesFiltradas = list;
  }

  seleccionarComunidad(comunidad: any): void {
    this.comunidadSeleccionada = comunidad;
    this.mostrarListaComunidadesMobile = false;
    this.loading = true;
    this.filtroBusquedaProductor = '';
    this.seleccion.clear();
    
    this.http.get<any>(`${environment.endpoint}Productor/Lista?iCveTecnico=${comunidad.iCveTecnico}`).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.status) {
          const filtrados = (res.value || []).filter((p: any) => p.iCveComunidad === comunidad.iCveComunidad);
          this.dataSourceProductores.data = filtrados.map((p: any) => ({
            ...p,
            cNombreProductor: `${p.cNombre || ''} ${p.cPrimerApellido || ''} ${p.cSegundoApellido || ''}`.trim()
          }));
          this.dataSourceProductores.paginator = this.paginatorProductores;
          this.dataSourceProductores.sort = this.sortProductores;
        } else {
          this.dataSourceProductores.data = [];
        }
      },
      error: () => {
        this.loading = false;
        this._utilidadService.mostrarAlerta('Error al cargar productores', 'error');
      }
    });
  }

  aplicarFiltroProductores(): void {
    const valor = this.filtroBusquedaProductor.trim().toLowerCase();
    this.dataSourceProductores.filter = valor;
  }

  // --- MÉTODOS DE SELECCIÓN MÚLTIPLE ---
  isAllSelected() {
    const numSelected = this.seleccion.selected.length;
    const numRows = this.dataSourceProductores.data.length;
    return numSelected === numRows;
  }

  masterToggle() {
    this.isAllSelected() ?
        this.seleccion.clear() :
        this.dataSourceProductores.data.forEach(row => this.seleccion.select(row));
  }

  transferirIndividual(prod: any): void {
    this.seleccion.clear();
    this.seleccion.select(prod);
    this.abrirModalTransferencia(1); // 1 = modo individual
  }

  transferirSeleccionados(): void {
    if (this.seleccion.selected.length === 0) return;
    this.abrirModalTransferencia(this.seleccion.selected.length);
  }

  abrirModalTransferencia(cantidad: number): void {
    if (!this.comunidadSeleccionada) return;

    this.cantidadATransferir = cantidad;
    this.modalComunidadDestino = null;
    this.modalMotivo = '';
    this.modalTransferiendo = false;

    this.comunidadesDestinoDisponibles = this.comunidades.filter(c => 
      c.iCveComunidad !== this.comunidadSeleccionada.iCveComunidad && c.iCveTecnico === this.comunidadSeleccionada.iCveTecnico
    );

    if (this.comunidadesDestinoDisponibles.length === 0) {
      Swal.fire({
        title: 'No permitido',
        text: 'No hay otras comunidades disponibles para este técnico para realizar transferencias.',
        icon: 'warning',
        confirmButtonColor: '#611323'
      });
      return;
    }

    if (cantidad === 1 && this.seleccion.selected.length > 0) {
      this.productorIndividualNombre = this.seleccion.selected[0].cNombreProductor;
    } else {
      this.productorIndividualNombre = '';
    }

    this.dialog.open(this.modalTransferencia, {
      width: '560px',
      disableClose: this.modalTransferiendo
    });
  }

  confirmarTransferencia(): void {
    if (!this.modalComunidadDestino || !this.modalMotivo.trim()) return;

    const iCveUsuario = JSON.parse(sessionStorage.getItem('usuario') || '{}').iCveUsuario || 1;
    this.modalTransferiendo = true;
    this.loading = true;

    // Crear peticiones HTTP por cada productor seleccionado en paralelo
    const peticiones = this.seleccion.selected.map(prod => {
      const payload = {
        iCveProductor: prod.iCveProductor,
        iCveComunidadNueva: this.modalComunidadDestino,
        iCveUsuarioCambio: iCveUsuario,
        cMotivo: this.modalMotivo.trim()
      };
      return this._unidadesService.TransferirProductorComunidad(payload);
    });

    forkJoin(peticiones).subscribe({
      next: (resultados) => {
        this.modalTransferiendo = false;
        this.loading = false;
        this.dialog.closeAll();

        // Verificar si todos los traspasos fueron exitosos
        const fallos = resultados.filter(r => !r.status);

        if (fallos.length === 0) {
          Swal.fire({
            title: '¡Transferencia Exitosa!',
            text: `Se han migrado los ${resultados.length} productores correctamente.`,
            icon: 'success',
            confirmButtonColor: '#611323'
          });
        } else {
          Swal.fire({
            title: 'Traspaso Parcial',
            text: `Se migraron algunos productores, pero fallaron ${fallos.length} registros.`,
            icon: 'warning',
            confirmButtonColor: '#a57f2c'
          });
        }

        const cSel = this.comunidadSeleccionada;
        this.cargarDatos();

        setTimeout(() => {
          const nuevaComunidadSel = this.comunidades.find(c => c.iCveComunidad === cSel.iCveComunidad);
          if (nuevaComunidadSel) {
            this.seleccionarComunidad(nuevaComunidadSel);
          }
        }, 600);
      },
      error: () => {
        this.modalTransferiendo = false;
        this.loading = false;
        this._utilidadService.mostrarAlerta('Error durante la transferencia masiva', 'error');
      }
    });
  }
}
