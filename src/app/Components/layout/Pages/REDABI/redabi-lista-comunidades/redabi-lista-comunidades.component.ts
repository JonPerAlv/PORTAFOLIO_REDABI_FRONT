import { Component, OnInit, ViewChild, AfterViewInit, OnDestroy } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { Subject, takeUntil, debounceTime, from, of, catchError, mergeMap } from 'rxjs';
import { ComunidadesService } from 'src/app/Services/comunidades.service';
import { ProductorService } from 'src/app/Services/productor.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { RedabiElegibilidadTarjetaDialogComponent } from '../Modales/redabi-elegibilidad-tarjeta-dialog/redabi-elegibilidad-tarjeta-dialog.component';
import { RedabiSembrandoVidaDialogComponent } from '../Modales/redabi-sembrando-vida-dialog/redabi-sembrando-vida-dialog.component';
import Swal from 'sweetalert2';
import * as L from 'leaflet';
import 'leaflet.markercluster';
import { NOMBRE_ETAPA_REVISION } from 'src/app/Services/revision.service';

@Component({
  selector: 'app-redabi-lista-comunidades',
  templateUrl: './redabi-lista-comunidades.component.html',
  styleUrls: ['./redabi-lista-comunidades.component.css'],
  standalone: false
})
export class RedabiListaComunidadesComponent implements OnInit, AfterViewInit, OnDestroy {
  readonly nombreEtapaRevision = NOMBRE_ETAPA_REVISION;
  displayedColumns: string[] = ['acciones', 'comunidad', 'ubicacion', 'padron', 'tarjetaBienestar'];
  dataSource = new MatTableDataSource<any>();
  isLoading = false;
  esPeriodoValido = false;
  esAdmin = false;
  esTecnico = false;
  iCveTecnico: number | null = null;
  nombreTecnico: string = '';

  // Filtros rápidos y contadores de Tarjeta Bienestar
  filtroEstatusComunidad: 'activas' | 'bajas' = 'activas';
  filtroEstatusTarjeta: 'todas' | 'listas' | 'pendientes' = 'todas';
  filtroTexto: string = '';
  comunidadesListasTarjetaCount: number = 0;
  comunidadesPendientesTarjetaCount: number = 0;
  private cacheAuditoriaTarjeta = new Map<number, any>();

  // Vista de Mapa
  vistaActual: 'tabla' | 'mapa' | 'dividida' = 'dividida';
  mapaComunidades: L.Map | null = null;
  markersGroup: any = null;
  comunidadesConCoordenadasCount: number = 0;

  private destroy$ = new Subject<void>();
  private filterSubject = new Subject<string>();

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private _comunidadesService: ComunidadesService,
    private _productorService: ProductorService,
    private _utilidadService: UtilidadService,
    private router: Router,
    private dialog: MatDialog
  ) {
    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    const rol = Number(usuario?.iCveRol ?? -1);
    this.esTecnico = (this.iCveTecnico != null && this.iCveTecnico > 0);
    this.esAdmin = rol === 0 || rol === 6;
    if (usuario?.iCveTecnico) {
      this.iCveTecnico = Number(usuario.iCveTecnico);
    }

    const navigation = this.router.getCurrentNavigation();
    if (navigation?.extras.state) {
      const state = navigation.extras.state as { iCveTecnico?: number, nombreTecnico?: string };
      if (state.iCveTecnico) {
        this.iCveTecnico = state.iCveTecnico;
      }
      if (state.nombreTecnico) {
        this.nombreTecnico = state.nombreTecnico;
      }
    }
    this.displayedColumns = ['acciones', 'comunidad', 'ubicacion', 'padron', 'tarjetaBienestar'];
  }

  ngOnInit(): void {
    this.configurarFiltroPersonalizado();
    this.filterSubject
      .pipe(
        takeUntil(this.destroy$),
        debounceTime(300)
      )
      .subscribe(() => {
        this.ejecutarFiltro();
      });

    this.verificarPeriodo();
    this.cargarComunidades();
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
    this.dataSource.sortingDataAccessor = (item: any, property: string) => {
      switch (property) {
        case 'comunidad': return item.cNombreComunidad;
        case 'ubicacion': return item.cMunicipio;
        case 'padron': return item.iNumeroProductores || 0;
        case 'tarjetaBienestar': return item.estatusTarjeta;
        default: return item[property];
      }
    };
  }

  ngOnDestroy(): void {
    if (this.mapaComunidades) {
      this.mapaComunidades.remove();
      this.mapaComunidades = null;
    }
    this.destroy$.next();
    this.destroy$.complete();
  }

  verificarPeriodo() {
    this._productorService.esPeriodoValido().subscribe(res => {
      this.esPeriodoValido = res.value;
    });
  }

  cargarComunidades() {
    this.isLoading = true;
    this._comunidadesService.lista(this.iCveTecnico || undefined, this.filtroEstatusComunidad === 'activas').subscribe({
      next: (res) => {
        if (res.status) {
          const listado = res.value;
          listado.forEach((com: any) => {
            if (com.cClaveComunidad) {
              com.identificadorComunidad = com.cClaveComunidad;
            } else {
              const year = com.dFechaRegistro ? new Date(com.dFechaRegistro).getFullYear() : new Date().getFullYear();
              const idStr = com.iCveComunidad.toString().padStart(5, '0');
              com.identificadorComunidad = `COM-${year}-${idStr}`;
            }

            // Evaluar Estado de Revisión conforme a las reglas de Rastreo
            if (com.iTotalRechazados > 0 || com.cEstadoRevision === 'OBSERVADA') {
              com.estadoRevision = 'Con observación';
              com.estadoColor = '#dc2626';
              com.estadoBg = '#fef2f2';
              com.estadoClase = 'fila-comunidad-observada';
              com.estadoIcono = 'error';
            } else if (
              com.cEstadoRevision === 'COMPLETA' ||
              (com.iTotalCargados >= (com.iTotalRequeridos || 2) && (com.bComunidadCompleta || com.bExpedienteCompletoTecnico))
            ) {
              com.estadoRevision = 'Completa';
              com.estadoColor = '#1e7a46';
              com.estadoBg = '#f8fdf9';
              com.estadoClase = 'fila-comunidad-completa';
              com.estadoIcono = 'check_circle';
            } else if (
              com.cEstadoRevision === 'EN_REVISION' ||
              com.iTotalPendientes > 0 ||
              com.iTotalValidados > 0
            ) {
              com.estadoRevision = 'En revisión';
              com.estadoColor = '#ea8a2e';
              com.estadoBg = '#fffbeb';
              com.estadoClase = 'fila-comunidad-revision';
              com.estadoIcono = 'hourglass_top';
            } else {
              com.estadoRevision = 'En progreso';
              com.estadoColor = '#64748b';
              com.estadoBg = '#f8fafc';
              com.estadoClase = 'fila-comunidad-progreso';
              com.estadoIcono = 'pending';
            }
            const cachedAudit = this.cacheAuditoriaTarjeta.get(com.iCveComunidad);
            if (cachedAudit) {
              this.aplicarAuditoriaAComunidad(com, cachedAudit);
            } else {
              com.tarjetaInfo = {
                cumple: false,
                label: 'Verificando...',
                clase: 'badge-tarjeta-verificando',
                icono: 'sync',
                detalle: 'Auditando elegibilidad oficial de Tarjeta Bienestar...'
              };
              com.estatusTarjeta = 'Verificando...';
            }
            this.aplicarEstadoSembrandoVida(com);
          });
          this.dataSource.data = listado;
          this.actualizarContadoresTarjeta();
          this.dataSource.paginator = this.paginator;
          this.dataSource.sort = this.sort;
          this.auditarComunidadesLista(listado);

          if (this.vistaActual !== 'tabla') {
            setTimeout(() => this.initMap(), 150);
          }
        }
      },
      error: () => {
        this._utilidadService.mostrarAlerta("Error al cargar comunidades", "Error");
      },
      complete: () => this.isLoading = false
    });
  }

  cambiarVista(vista: 'tabla' | 'mapa' | 'dividida') {
    this.vistaActual = vista;
    if (vista !== 'tabla') {
      setTimeout(() => {
        if (this.mapaComunidades) {
          this.mapaComunidades.invalidateSize();
          this.renderizarMarcadoresMapa();
        } else {
          this.initMap();
        }
      }, 100);
    }
  }

  private initMap() {
    const container = document.getElementById('mapaComunidades');
    if (!container) return;

    if (!this.mapaComunidades) {
      this.mapaComunidades = L.map('mapaComunidades', {
        zoomControl: true,
        scrollWheelZoom: true
      }).setView([23.6345, -102.5528], 5);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap | REDMAÍZ'
      }).addTo(this.mapaComunidades);

      if ((L as any).markerClusterGroup) {
        this.markersGroup = (L as any).markerClusterGroup({
          chunkedLoading: true,
          spiderfyOnMaxZoom: true,
          showCoverageOnHover: false,
          zoomToBoundsOnClick: true,
          maxClusterRadius: 50
        }).addTo(this.mapaComunidades);
      } else {
        this.markersGroup = L.layerGroup().addTo(this.mapaComunidades);
      }

      this.mapaComunidades.on('popupopen', (e: any) => {
        const popupNode = e.popup.getElement();
        if (popupNode) {
          const btnEditar = popupNode.querySelector('.btn-editar-mapa');
          if (btnEditar) {
            const comId = Number(btnEditar.getAttribute('data-com-id'));
            const com = this.dataSource.data.find((c: any) => c.iCveComunidad === comId);
            if (com) {
              btnEditar.addEventListener('click', () => this.editarComunidad(com));
            }
          }
          const btnProductores = popupNode.querySelector('.btn-productores-mapa');
          if (btnProductores) {
            const comId = Number(btnProductores.getAttribute('data-com-id'));
            const com = this.dataSource.data.find((c: any) => c.iCveComunidad === comId);
            if (com) {
              btnProductores.addEventListener('click', () => this.verProductoresComunidad(com));
            }
          }
        }
      });
    } else {
      this.mapaComunidades.invalidateSize();
    }

    this.renderizarMarcadoresMapa();
  }

  renderizarMarcadoresMapa() {
    if (!this.mapaComunidades || !this.markersGroup) return;

    this.markersGroup.clearLayers();
    const items = this.dataSource.filteredData || this.dataSource.data;
    const latLngs: L.LatLngExpression[] = [];
    let countGeo = 0;

    items.forEach((com: any) => {
      const lat = Number(com.dLatitud);
      const lng = Number(com.dLongitud);

      if (lat && lng && !isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
        countGeo++;
        latLngs.push([lat, lng]);

        const esCompleta = com.bComunidadCompleta || com.bComunidadCompleta === 1;
        const pinColor = esCompleta ? '#2e5a44' : '#d97706';

        const customIcon = L.divIcon({
          className: 'custom-map-pin',
          html: `<div style="
            background-color: ${pinColor};
            width: 28px;
            height: 28px;
            border-radius: 50% 50% 50% 0;
            transform: rotate(-45deg);
            border: 2px solid #ffffff;
            box-shadow: 0 4px 8px rgba(0,0,0,0.35);
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            transition: transform 0.2s ease;
          ">
            <div style="
              width: 10px;
              height: 10px;
              background-color: #ffffff;
              border-radius: 50%;
            "></div>
          </div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 28],
          popupAnchor: [0, -28]
        });

        const popupContent = `
          <div style="min-width: 250px; font-family: 'Noto Sans', sans-serif; padding: 2px;">
            <div style="background: linear-gradient(135deg, #1e5b4f 0%, #002f2a 100%); color: white; padding: 10px 14px; border-radius: 8px 8px 0 0; margin: -10px -10px 10px -10px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
              <div style="font-weight: 700; font-size: 15px; line-height: 1.2;">${com.cNombreComunidad}</div>
              <small style="opacity: 0.9; font-size: 11px;">Clave: ${com.identificadorComunidad || '-'}</small>
            </div>
            <div style="font-size: 12px; color: #334155; line-height: 1.6;">
              <div><strong>Ubicación:</strong> ${com.cMunicipio || ''}, ${com.cEntidad || ''}</div>
              <div><strong>Localidad:</strong> ${com.cDescLocalidad || com.cLocalidad || '-'}</div>
              <div><strong>Productores:</strong> ${com.iNumeroProductores || 0}</div>
            </div>
            
            <div style="margin-top: 12px; border-top: 1px solid #e2e8f0; padding-top: 10px;">
              <button class="btn-editar-mapa" data-com-id="${com.iCveComunidad}" style="background-color: #1e5b4f; color: white; border: none; padding: 8px 14px; border-radius: 6px; font-size: 13px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 6px; width: 100%; justify-content: center; box-shadow: 0 2px 4px rgba(0,0,0,0.15);">
                Entrar / Editar Comunidad
              </button>
            </div>
          </div>
        `;

        const marker = L.marker([lat, lng], { icon: customIcon }).bindPopup(popupContent);
        this.markersGroup.addLayer(marker);
      }
    });

    this.comunidadesConCoordenadasCount = countGeo;

    if (latLngs.length > 0) {
      const bounds = L.latLngBounds(latLngs);
      this.mapaComunidades.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 });
    } else {
      this.mapaComunidades.setView([23.6345, -102.5528], 5);
    }
  }

  centrarMapa() {
    this.renderizarMarcadoresMapa();
  }

  verProductoresComunidad(comunidad: any) {
    if (comunidad && comunidad.iCveComunidad) {
      this.router.navigate(['/pages/REDABI_ListaProductores'], {
        queryParams: { iCveComunidad: comunidad.iCveComunidad }
      });
    }
  }

  aplicarFiltro(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.filtroTexto = filterValue;
    this.filterSubject.next(filterValue);
  }

  cambiarFiltroTarjeta(filtro: 'todas' | 'listas' | 'pendientes') {
    this.filtroEstatusTarjeta = filtro;
    this.ejecutarFiltro();
  }

  ejecutarFiltro() {
    const texto = this.filtroTexto.trim().toLowerCase();
    this.dataSource.filter = (texto || this.filtroEstatusTarjeta !== 'todas') ? (texto || ' ') : '';
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
    this.renderizarMarcadoresMapa();
  }

  configurarFiltroPersonalizado() {
    this.dataSource.filterPredicate = (data: any, filter: string) => {
      if (this.filtroEstatusTarjeta === 'listas' && !data.tarjetaInfo?.cumple) {
        return false;
      }
      if (this.filtroEstatusTarjeta === 'pendientes' && data.tarjetaInfo?.cumple) {
        return false;
      }
      const texto = this.filtroTexto.trim().toLowerCase();
      if (!texto) return true;
      const searchStr = `${data.cNombreComunidad || ''} ${data.identificadorComunidad || ''} ${data.cMunicipio || ''} ${data.cEntidad || ''} ${data.cLocalidad || ''} ${data.cDescLocalidad || ''} ${data.estatusTarjeta || ''}`.toLowerCase();
      return searchStr.includes(texto);
    };
  }

  cambiarFiltroComunidad(estado: 'activas' | 'bajas') {
    if (this.filtroEstatusComunidad === estado) return;
    this.filtroEstatusComunidad = estado;
    this.cargarComunidades();
  }

  irAProductoresBaja(comunidad: any, event?: Event) {
    if (!this.esAdmin) {
      this._utilidadService.mostrarAlerta("Solo los roles autorizados (0 y 6) pueden gestionar la reincorporación de productores.", "Acceso denegado");
      return;
    }
    if (event) {
      event.stopPropagation();
    }
    sessionStorage.setItem('redabi_comunidad_edicion', JSON.stringify(comunidad));
    this.router.navigate(['/pages/REDABI_RegistroComunidad'], {
      queryParams: { id: comunidad.iCveComunidad, tab: 'productores_baja' },
      state: { comunidad, abrirPestanaBaja: true }
    });
  }

  nuevaComunidad() {
    if (!this.esPeriodoValido && !this.esAdmin) {
      this._utilidadService.mostrarAlerta("No está en un periodo de captura autorizado", "Atención");
      return;
    }
    this.router.navigate(['/pages/REDABI_RegistroComunidad']);
  }

  editarComunidad(comunidad: any) {
    if (comunidad && comunidad.iCveComunidad) {
      sessionStorage.setItem('redabi_comunidad_edicion', JSON.stringify(comunidad));
      this.router.navigate(['/pages/REDABI_RegistroComunidad'], {
        queryParams: { id: comunidad.iCveComunidad },
        state: { comunidad }
      });
    }
  }

  eliminarComunidad(comunidad: any) {
    Swal.fire({
      title: '¿Eliminar Comunidad Milpera?',
      text: `Esta acción realizará un borrado lógico de ${comunidad.cNombreComunidad}`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        this._comunidadesService.eliminar(comunidad.iCveComunidad, this.idUsuario()).subscribe(res => {
          if (res.status) {
            this._utilidadService.mostrarAlerta("Comunidad eliminada con éxito", "Éxito");
            this.cargarComunidades();
          }
        });
      }
    });
  }

  idUsuario(): number {
    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    return usuario ? usuario.iCveUsuario : 0;
  }

  reactivarComunidad(comunidad: any) {
    if (!this.esAdmin) {
      this._utilidadService.mostrarAlerta("Solo los roles autorizados (0 y 6) pueden reincorporar comunidades.", "Acceso denegado");
      return;
    }
    Swal.fire({
      title: '¿Reactivar Comunidad Milpera?',
      text: `Esta acción reactivará la comunidad ${comunidad.cNombreComunidad}`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#2e5a44',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, reactivar',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        this._comunidadesService.reactivar(comunidad.iCveComunidad).subscribe(res => {
          if (res.status) {
            this._utilidadService.mostrarAlerta("Comunidad reactivada con éxito", "Éxito");
            this.cargarComunidades();
          }
        });
      }
    });
  }

  auditarComunidadesLista(listado: any[]) {
    if (!listado || listado.length === 0) return;

    // Concurrencia de 4 peticiones simultáneas: respuesta en ~50ms sin cuellos de botella
    from(listado)
      .pipe(
        takeUntil(this.destroy$),
        mergeMap(com => {
          const cached = this.cacheAuditoriaTarjeta.get(com.iCveComunidad);
          if (cached) {
            return of({ com, audit: cached });
          }
          return this._comunidadesService.validarElegibilidadTarjeta(com.iCveComunidad).pipe(
            catchError(() => of(null)),
            mergeMap(res => of({ com, audit: res?.status ? res.value : null }))
          );
        }, 4)
      )
      .subscribe(({ com, audit }) => {
        if (audit) {
          this.cacheAuditoriaTarjeta.set(com.iCveComunidad, audit);
          this.aplicarAuditoriaAComunidad(com, audit);
        } else {
          this.evaluarEstatusTarjetaFallback(com);
        }
        this.actualizarContadoresTarjeta();
      });
  }

  aplicarAuditoriaAComunidad(com: any, audit: any) {
    if (audit.bComunidadElegible) {
      com.tarjetaInfo = {
        cumple: true,
        label: 'Lista para Tarjeta',
        clase: 'badge-tarjeta-cumple',
        icono: 'credit_score',
        detalle: `✓ Lista para Tarjeta: Anexos V y VII listos, Presidente y Tesorero validados, ${audit.iProductoresSaderCumplen || 0} de ${audit.iTotalProductoresParticipantes || 0} productores SADER.`
      };
      com.estatusTarjeta = 'Lista para Tarjeta';
    } else {
      const faltantes: string[] = [];
      if (!audit.Comunidad?.bCumple) {
        if (audit.Comunidad?.Faltantes && audit.Comunidad.Faltantes.length > 0) {
          faltantes.push(...audit.Comunidad.Faltantes);
        } else {
          faltantes.push('Anexos V/VII pendientes');
        }
      }
      if (!audit.Presidente?.bCumple) {
        faltantes.push('Presidente (' + (audit.Presidente?.Faltantes?.[0] || 'Incompleto') + ')');
      }
      if (!audit.Tesorero?.bCumple) {
        faltantes.push('Tesorero (' + (audit.Tesorero?.Faltantes?.[0] || 'Incompleto') + ')');
      }
      const meta = audit.iTotalProductoresParticipantes || 0;
      const validos = audit.iProductoresSaderCumplen || 0;
      if (meta > 0 && validos < meta) {
        faltantes.push(`Padrón SADER (${validos}/${meta})`);
      } else if (validos === 0) {
        faltantes.push('Sin productores SADER');
      }

      com.tarjetaInfo = {
        cumple: false,
        label: 'En Proceso',
        clase: 'badge-tarjeta-pendiente',
        icono: 'pending_actions',
        detalle: 'Pendiente para Tarjeta: ' + faltantes.join(' • ')
      };
      com.estatusTarjeta = 'En Proceso';
    }
  }

  evaluarEstatusTarjetaFallback(com: any) {
    const tienePresi = !!(com.iCveProductor_Presi_T && com.iCveProductor_Presi_T > 0);
    const tieneTeso = !!(com.iCveProductor_Teso_T && com.iCveProductor_Teso_T > 0);
    if (!tienePresi && !tieneTeso) {
      com.tarjetaInfo = {
        cumple: false,
        label: 'Sin Iniciar',
        clase: 'badge-tarjeta-incompleta',
        icono: 'hourglass_empty',
        detalle: 'Sin registro de Presidente ni Tesorero titulares'
      };
      com.estatusTarjeta = 'Sin Iniciar';
    } else {
      com.tarjetaInfo = {
        cumple: false,
        label: 'En Proceso',
        clase: 'badge-tarjeta-pendiente',
        icono: 'pending_actions',
        detalle: 'En proceso de integración'
      };
      com.estatusTarjeta = 'En Proceso';
    }
  }

  actualizarContadoresTarjeta() {
    const list = this.dataSource.data || [];
    this.comunidadesListasTarjetaCount = list.filter(c => c.tarjetaInfo?.cumple).length;
    this.comunidadesPendientesTarjetaCount = list.filter(c => c.tarjetaInfo && !c.tarjetaInfo.cumple).length;
  }

  abrirDialogTarjeta(comunidad: any, event?: Event) {
    if (event) {
      event.stopPropagation();
    }

    if (!comunidad || !comunidad.iCveComunidad) return;

    this.dialog.open(RedabiElegibilidadTarjetaDialogComponent, {
      width: '95vw',
      maxWidth: '1250px',
      maxHeight: '92vh',
      disableClose: true,
      data: {
        iCveComunidad: comunidad.iCveComunidad,
        cNombreComunidad: comunidad.cNombreComunidad,
        cClaveComunidad: comunidad.identificadorComunidad || comunidad.cClaveComunidad,
        iTotalProductoresParticipantes: comunidad.iTotalProductoresParticipantes,
        listaProductores: []
      }
    }).afterClosed().subscribe((res) => {
      if (res) {
        if (res.elegibilidad) {
          this.cacheAuditoriaTarjeta.set(comunidad.iCveComunidad, res.elegibilidad);
          this.aplicarAuditoriaAComunidad(comunidad, res.elegibilidad);
        }
        if (res.cEtapaRevision !== undefined) {
          comunidad.cEtapaExpedienteRevision = res.cEtapaRevision;
        }
        this.actualizarContadoresTarjeta();
      }
    });
  }

  // ==================== SEMBRANDO VIDA ====================
  // Verde = sin productores PSV pendientes; naranja si falta alguno por declarar "sí" o subir carta.
  aplicarEstadoSembrandoVida(com: any) {
    if (com.iProductoresPSV === undefined || com.iProductoresPSV === null) {
      // Respuesta vieja del back: se conserva el comportamiento anterior
      com.svMostrar = true;
      com.svDeclarada = !!com.dFechaDeclaracionSV && !(com.iProductoresSinDeclararSV > 0);
      com.svTitulo = com.svDeclarada
        ? 'Declaración Sembrando Vida firmada'
        : (com.dFechaDeclaracionSV ? 'Hay productores nuevos: actualizar declaración Sembrando Vida' : 'Declarar Sembrando Vida');
      return;
    }
    com.svMostrar = com.iProductoresPSV > 0;
    com.svDeclarada = !(com.iProductoresPSVPendientes > 0);
    com.svTitulo = com.svDeclarada
      ? 'Sembrando Vida resuelto'
      : `${com.iProductoresPSVPendientes} productores de la lista PSV pendientes`;
  }

  abrirDialogSembrandoVida(comunidad: any, event?: Event) {
    if (event) {
      event.stopPropagation();
    }
    if (!comunidad || !comunidad.iCveComunidad) return;

    this.dialog.open(RedabiSembrandoVidaDialogComponent, {
      width: '95vw',
      maxWidth: '980px',
      maxHeight: '92vh',
      disableClose: true,
      data: {
        iCveComunidad: comunidad.iCveComunidad,
        cNombreComunidad: comunidad.cNombreComunidad,
        cClaveComunidad: comunidad.identificadorComunidad || comunidad.cClaveComunidad
      }
    }).afterClosed().subscribe((resultado: { iProductoresPSV: number, iProductoresPSVPendientes: number } | null) => {
      if (resultado) {
        comunidad.iProductoresPSV = resultado.iProductoresPSV;
        comunidad.iProductoresPSVPendientes = resultado.iProductoresPSVPendientes;
        this.aplicarEstadoSembrandoVida(comunidad);
      }
    });
  }
}
