import { MatMenuTrigger } from '@angular/material/menu';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import {
  Component,
  HostListener,
  NgZone,
  OnDestroy,
  OnInit,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { MatSidenav } from '@angular/material/sidenav';

import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { NotificacionesService } from 'src/app/Services/notificaciones.service';
import { NotificacionDTO } from 'src/app/Interfaces/REDABI-notificacion-dto';
import { lastValueFrom, Observable, Subject, Subscription, takeUntil } from 'rxjs';

import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { SecurityService } from 'src/app/Services/security.service';
import { UsuarioService } from 'src/app/Services/usuario.service';
import { TecnicosService } from 'src/app/Services/tecnicos.service';
import { AvisosService, AvisoDTO } from 'src/app/Services/avisos.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-layout',
  templateUrl: './layout.component.html',
  styleUrls: ['./layout-sidebar.css', './layout.component.css'],
  encapsulation: ViewEncapsulation.None,
  standalone: false
})
export class LayoutComponent implements OnInit, OnDestroy {

  isMobile = false;
  private destroyed = new Subject<void>();





  gfg: boolean = true;

  sidebarVisible: boolean = true;
  cUsuario: string = '';
  cDescRol: string = '';
  cDescEntidadFederativa: string = '';
  mostrarUnidad: boolean = false;

  private subscription: Subscription;
  permisos: any[] = [];

  isSidenavOpen = false;
  @ViewChild('sidenav') sidenav: MatSidenav;
  @ViewChild('drawerAvisos') drawerAvisos: any;
  usuario: any;

  listaAvisosActivos: AvisoDTO[] = [];
  cantidadAvisosActivos: number = 0;

  notificacionesParaTi: NotificacionDTO[] = [];
  cargandoNotificaciones: boolean = false;
  errorCargaNotificaciones: boolean = false;
  cargandoMasNotificaciones: boolean = false;
  hayMasNotificaciones: boolean = false;
  paginaNotificaciones: number = 1;
  ultimoTiempoConsultaContar: number = 0;
  intervaloNotificaciones: any = null;
  iNuevasNotificaciones: number = 0;
  totalAvisosNoRespondidos: number = 0;
  cantidadBadgeCampana: number = 0;

  toggleSidenav() {
    this.isSidenavOpen = !this.isSidenavOpen;
    this.sidenav.toggle();
  }

  closeSidenavOnMobile() {
    if (this.isMobile && this.sidenav) {
      this.sidenav.close();
      this.isSidenavOpen = false;
    }
  }

  toggleDrawerAvisos(soloAbrir: boolean = false) {
    if (this.drawerAvisos) {
      const abriendo = !this.drawerAvisos.opened;
      if (soloAbrir && !abriendo) return;
      this.drawerAvisos.toggle();
      if (abriendo) {
        this.cargarListaNotificaciones(1);
        this.marcarNotificacionesVistas();
      }
    }
  }

  // Abrir la campana cuenta como verlas: el número de nuevas se borra, la notificación sigue.
  marcarNotificacionesVistas() {
    if (this.iNuevasNotificaciones === 0) return;
    this._notificacionesService.MarcarVistas().pipe(takeUntil(this.destroyed)).subscribe({
      next: (res) => {
        if (res && res.status) {
          this.iNuevasNotificaciones = 0;
          this.actualizarBadgeCampana();
        }
      }
    });
  }

  maxInactivityTime: number = 30 * 60 * 1000; // 15 minutos en milisegundos
  inactivityTimer: any;


  constructor(
    private router: Router,
    private _UtilidadService: UtilidadService,
    private _SecurityService: SecurityService,
    private _UsuarioService: UsuarioService,
    private _tecnicosService: TecnicosService,
    private _avisosService: AvisosService,
    private _notificacionesService: NotificacionesService,

    breakpointObserver: BreakpointObserver,
    private http: HttpClient,
    private ngZone: NgZone
  ) {
    this.permisos =
      this._UtilidadService.obtenerSesionListaPermisosRolStorage();

    this.subscription = this._UtilidadService
      .getNotificationObservable()
      .subscribe(() => {
        // Cuando se notifica cierre/entrada a login, no reinvocamos ngOnInit completo
        // para evitar loops de navegación. Limpiamos estados y caches locales.
        this.onSesionClearNotification();
      });
    breakpointObserver.observe([
      Breakpoints.Handset,
      Breakpoints.TabletPortrait,
      Breakpoints.Small
    ]).pipe(takeUntil(this.destroyed))
      .subscribe(result => {
        this.isMobile = result.matches;
      });
  }




  async ngOnInit(): Promise<void> {

    this._notificacionesService.abrirCampana$.pipe(takeUntil(this.destroyed)).subscribe(() => this.toggleDrawerAvisos(true));

    this.ngZone.runOutsideAngular(() => {
      const onActivity = () => this.resetearTemporizadorInactividad();
      window.addEventListener('mousemove', onActivity, { passive: true });
      window.addEventListener('scroll', onActivity, { passive: true });
    });

    const usuario = await this._UtilidadService.obtenerSesionUsuarioStorage();


    this.actualizarNombreHeader(usuario);
    if (usuario && usuario.iCveUsuario) {
      this._UsuarioService.detalle(usuario.iCveUsuario).subscribe({
        next: (res) => {
          if (res && res.status && res.value) {
            this.actualizarNombreHeader(res.value);
          }
        }
      });
    }

    let permisos = this._UtilidadService.obtenerSesionListaPermisosRolStorage();

    this.iniciarMonitoreoNotificaciones();

    // Cargar versión desde assets/version.json
    try {
      this.http.get<any>('assets/version.json').subscribe(
        (v) => {
          this.appVersion = v?.version || '';
        },
        (err) => {
          console.warn('No se pudo leer assets/version.json', err);
        }
      );
    } catch (e) {
      console.warn('Error cargando versión', e);
    }
  }

  private actualizarNombreHeader(u: any) {
    if (!u) return;
    let full = u.cNombrePersona || u.cNombreCompleto;
    if (!full && u.cNombre) {
      full = `${u.cNombre} ${u.cPrimerApellido || ''} ${u.cSegundoApellido || ''}`.trim();
    }
    if (full && !full.includes('@')) {
      this.cUsuario = full.toUpperCase();
    } else if (u.cUsuario && !u.cUsuario.includes('@')) {
      this.cUsuario = u.cUsuario.toUpperCase();
    } else {
      this.cUsuario = u.cUsuario || '';
    }

    const idTec = u.iCveTecnico || u.iCveUsuario;
    if (idTec && (this.cUsuario.includes('@') || !this.cUsuario)) {
      this._tecnicosService.Leer_V_DatosTecnico(idTec).subscribe({
        next: (res) => {
          if (res && res.status && res.value) {
            const t = res.value;
            const nomTec = `${t.cNombre || ''} ${t.cPrimerApellido || ''} ${t.cSegundoApellido || ''}`.trim();
            if (nomTec) {
              this.cUsuario = nomTec.toUpperCase();
            }
          }
        }
      });
    }

    if (u.cDescRol) this.cDescRol = u.cDescRol;
    if (u.cDescEntidadFederativa) this.cDescEntidadFederativa = u.cDescEntidadFederativa;
  }

  /** Limpiar estados locales cuando se recibe la notificación global de sesión */
  private onSesionClearNotification(): void {
    try {
      this.usuario = null;
      this.cUsuario = '';
      this.cDescRol = '';
      this.cDescEntidadFederativa = '';
      this.permisos = [];
      // Cerrar menu lateral si está abierto
      if (this.sidenav && this.sidenav.opened) {
        this.sidenav.close();
      }
      // limpiar temporizador de inactividad
      clearTimeout(this.inactivityTimer);
    } catch (e) {
      console.warn('Error limpiando estado en LayoutComponent tras logout', e);
    }
  }



  async cerrarSesion() {
    if (this.menuTrigger?.menuOpen) {
      this.menuTrigger.closeMenu();
    }
    // Cerrar diálogos y notificaciones/alertas abiertas
    this._UtilidadService.cierrePopUps();
    try {
      const Swal = (window as any).Swal;
      if (Swal && typeof Swal.close === 'function') {
        Swal.close();
      }
    } catch (e) {
      console.warn('Error al cerrar SweetAlert2 en cerrarSesion', e);
    }
    this._SecurityService.LogOff();
    this._UtilidadService.cerrarSesion();
  }


  ngOnDestroy() {
    this.destroyed.next();
    this.destroyed.complete();
    this.subscription.unsubscribe();
    clearTimeout(this.inactivityTimer);
    clearInterval(this.intervaloNotificaciones);
  }


  @HostListener('document:click', ['$event'])
  @HostListener('document:keypress', ['$event'])
  handleUserActivity(event: Event) {
    this.resetearTemporizadorInactividad();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    const menuElement = document.querySelector('.mobile-menu');
    const menuButton = document.querySelector('.mobile-menu button');

    // Si el clic fue fuera del menú y no en el botón del menú
    if (this.menuTrigger?.menuOpen &&
      !menuElement?.contains(target) &&
      target !== menuButton) {
      this.menuTrigger.closeMenu();
    }
  }

  resetearTemporizadorInactividad() {
    const usuario = this._UtilidadService.obtenerSesionUsuarioStorage();
    const rolesSinInactividad = ['0', '3', '4', '6', '23'];
    if (usuario && !rolesSinInactividad.includes(String(usuario.iCveRol))) {
      this.iniciarTemporizadorInactividad();
    }
  }

  iniciarTemporizadorInactividad() {
    clearTimeout(this.inactivityTimer);

    const TIEMPO_ADVERTENCIA = 60000; // 1 minuto antes
    const tiempoHastaAdvertencia = this.maxInactivityTime - TIEMPO_ADVERTENCIA;

    this.inactivityTimer = setTimeout(() => {
      this.mostrarAdvertenciaInactividad();
      this.inactivityTimer = setTimeout(() => {
        this.manejarInactividad();
      }, TIEMPO_ADVERTENCIA);
    }, tiempoHastaAdvertencia);
  }

  mostrarAdvertenciaInactividad() {
    this._UtilidadService.mostrarAlerta('Debe realizar una actividad para continuar con la sesión, de lo contrario se cerrará automaticamente en un minuto', '!');
  }

  async manejarInactividad() {
    const rutaActual = this.router.url.toString();
    if (!['/login', '/', ''].includes(rutaActual)) {
      this._UtilidadService.mostrarAlerta('Cierre de sesión por inactividad', '!');
      await this._UtilidadService.eliminarSesionUsuario();
      await this._UtilidadService.cierrePopUps();
      await this._UtilidadService.cierreSwal();
      await this._SecurityService.LogOff();
      this.router.navigate(['/']);
    }
  }


  ValidarMenu(menu: string): boolean {
    if (!this.permisos || !Array.isArray(this.permisos)) return false;
    return this.permisos.some((permiso) => permiso.cDescHerramienta == menu);
  }

  ValidarMenuAdmin(menu: string): boolean {
    if (!this.permisos || !Array.isArray(this.permisos)) return false;
    return this.permisos.some((permiso) => permiso.cDescHerramienta == menu);
  }

  ValidarSubMenu(subMenu: string): boolean {
    if (!this.permisos || !Array.isArray(this.permisos)) return false;
    return this.permisos.some((permiso) => {
      const coincideRuta = permiso.cRuta === subMenu || permiso.cNombrePagina === subMenu || permiso.cRutaPagina === subMenu;
      const tieneAcceso = permiso.bAcceso === true || permiso.bAcceso === 1 || permiso.bConsulta === true || permiso.bConsulta === 1;
      return coincideRuta && tieneAcceso;
    });
  }


  closeCallback(obj: any) {

  }

  UsuariosAdmin(): boolean {
    const usuario = this._UtilidadService.obtenerSesionUsuarioStorage();
    return usuario?.iCveRol === '0';
  }

  esTecnico(): boolean {
    const usuario = this._UtilidadService.obtenerSesionUsuarioStorage();
    const id = usuario?.iCveTecnico;
    return id !== null && id !== undefined && id !== 0 && id !== '0' && id !== '';
  }

  esAdministrador(): boolean {
    const usuario = this._UtilidadService.obtenerSesionUsuarioStorage();
    const rol = Number(usuario?.iCveRol);
    return rol === 0;
  }

  esRol0(): boolean {
    const usuario = this._UtilidadService.obtenerSesionUsuarioStorage();
    return Number(usuario?.iCveRol) === 0;
  }

  esJcfUsuario(): boolean {
    return this.ValidarSubMenu('JCF_Inicio');
  }

  esJcfEncargada(): boolean {
    return this.ValidarSubMenu('JCF_CargaComponent');
  }

  esJcfEnlace(): boolean {
    return this.ValidarSubMenu('JCF_TableroEnlaceComponent');
  }

  esJcfTecnico(): boolean {
    return this.ValidarSubMenu('JCF_PadronTecnicoComponent');
  }

  getInicioRoute(): string {
    const usuario = this._UtilidadService.obtenerSesionUsuarioStorage();
    if (Number(usuario?.iCveRol) === 1) return 'MIG_TecnicoInicio';
    return this.ValidarSubMenu('JCF_Inicio') ? 'JCF_Inicio' : 'Inicio';
  }

  @ViewChild('menuTrigger') menuTrigger!: MatMenuTrigger;

  appVersion: string = '';

  closeMobileMenu() {
    if (this.menuTrigger) {
      this.menuTrigger.closeMenu();
    }
  }
  iniciarMonitoreoNotificaciones() {
    this.consultarContador();
    this.cargarAvisosGenerales();

    // Monitoreo en cambios de pantalla: máximo una vez por minuto
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd),
      takeUntil(this.destroyed)
    ).subscribe(() => {
      const ahora = Date.now();
      if (ahora - this.ultimoTiempoConsultaContar >= 60000) {
        this.consultarContador();
      }
    });

    // Monitoreo cada 5 minutos solo si la pestaña está visible
    this.intervaloNotificaciones = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        this.consultarContador();
      }
    }, 5 * 60 * 1000);
  }

  consultarContador() {
    this.ultimoTiempoConsultaContar = Date.now();
    this._notificacionesService.Contar().pipe(takeUntil(this.destroyed)).subscribe({
      next: (res) => {
        if (res && res.status && res.value) {
          this.iNuevasNotificaciones = res.value.iNuevas || 0;
        }
        this.actualizarBadgeCampana();
      },
      error: (err) => {
        console.warn('Fallback silencioso contador notificaciones:', err);
      }
    });
  }

  cargarAvisosGenerales() {
    this._avisosService.listar(true).pipe(takeUntil(this.destroyed)).subscribe({
      next: (res) => {
        if (res && res.status && res.value) {
          this.listaAvisosActivos = res.value || [];
        } else {
          this.listaAvisosActivos = [];
        }
        this.calcularAvisosNoRespondidos();
        this.actualizarBadgeCampana();
      },
      error: (err) => {
        console.warn('Error al cargar avisos generales:', err);
      }
    });
  }

  calcularAvisosNoRespondidos() {
    this.totalAvisosNoRespondidos = this.listaAvisosActivos.filter(a => !a.bConfirmadoPorMi).length;
  }

  actualizarBadgeCampana() {
    this.cantidadBadgeCampana = this.iNuevasNotificaciones + this.totalAvisosNoRespondidos;
    this.cantidadAvisosActivos = this.cantidadBadgeCampana;
    this._notificacionesService.cantidadCampana$.next(this.cantidadBadgeCampana);
  }

  cargarListaNotificaciones(pagina: number) {
    if (pagina === 1) {
      this.cargandoNotificaciones = true;
      this.errorCargaNotificaciones = false;
    } else {
      this.cargandoMasNotificaciones = true;
    }

    this._notificacionesService.Listar(pagina).pipe(takeUntil(this.destroyed)).subscribe({
      next: (res) => {
        this.cargandoNotificaciones = false;
        this.cargandoMasNotificaciones = false;
        if (res && res.status && res.value) {
          const items = res.value.items || [];
          if (pagina === 1) {
            this.notificacionesParaTi = items;
          } else {
            this.notificacionesParaTi = [...this.notificacionesParaTi, ...items];
          }
          this.hayMasNotificaciones = !!res.value.bHayMas;
          this.paginaNotificaciones = pagina;
        }
      },
      error: (err) => {
        this.cargandoNotificaciones = false;
        this.cargandoMasNotificaciones = false;
        this.errorCargaNotificaciones = true;
        console.warn('No se pudieron cargar notificaciones:', err);
      }
    });
  }

  cargarMasNotificaciones() {
    if (this.hayMasNotificaciones && !this.cargandoMasNotificaciones) {
      this.cargarListaNotificaciones(this.paginaNotificaciones + 1);
    }
  }

  responderNotificacion(notif: NotificacionDTO, respuesta: number) {
    this._notificacionesService.Responder(notif.iCveNotificacion, respuesta).pipe(takeUntil(this.destroyed)).subscribe({
      next: (res) => {
        if (res && res.status) {
          this.notificacionesParaTi = this.notificacionesParaTi.filter(n => n.iCveNotificacion !== notif.iCveNotificacion);
        }
      }
    });
  }

  responderAvisoGeneral(av: AvisoDTO, respuesta: number) {
    this._avisosService.confirmarLectura(av.iCveAviso, respuesta).pipe(takeUntil(this.destroyed)).subscribe({
      next: (res) => {
        if (res && res.status) {
          av.bConfirmadoPorMi = true;
          this.calcularAvisosNoRespondidos();
          this.actualizarBadgeCampana();
        }
      }
    });
  }

  navegarNotificacion(notif: NotificacionDTO) {
    if (notif.cRuta && notif.cRuta.startsWith('/pages/')) {
      if (this.drawerAvisos) this.drawerAvisos.close();
      const partes = notif.cRuta.split('?');
      const ruta = partes[0];
      const queryParams: any = {};
      if (partes.length > 1) {
        const searchParams = new URLSearchParams(partes[1]);
        searchParams.forEach((val, key) => { queryParams[key] = val; });
      }
      this.router.navigate([ruta], { queryParams });
    }
  }

  obtenerColorClass(notif: NotificacionDTO): string {
    switch (notif.cTipo) {
      case 'OBSERVACION':
      case 'OBSERVACION_OPCIONAL':
      case 'APERTURA':
        return 'notif-observacion';
      case 'INGRESO':
      case 'ANEXO_VII_FIRMADO':
        return 'notif-por-revisar';
      case 'CORRECCION':
      case 'REGRESO_FIRMADO':
        return 'notif-correccion';
      case 'RECORDATORIO':
      case 'ANEXO_VII_OBSERVADO_SUPERIOR':
        return 'notif-recordatorio';
      case 'ANEXO_VII_VALIDADO':
      case 'ANEXO_VII_FIRMADO_SUBIDO':
      case 'ETAPA':
      case 'VALIDADO':
        return 'notif-informativa';
      default:
        return 'notif-aviso-general';
    }
  }

  obtenerEtiquetaTipo(notif: NotificacionDTO): string {
    switch (notif.cTipo) {
      case 'OBSERVACION': return 'OBSERVACIÓN';
      case 'OBSERVACION_OPCIONAL': return 'OBSERVACIÓN OPCIONAL';
      case 'INGRESO': return 'POR REVISAR';
      case 'CORRECCION': return 'CORRECCIONES';
      case 'ANEXO_VII_VALIDADO': return 'ANEXO VII VALIDADO';
      case 'ANEXO_VII_FIRMADO': return 'FIRMADOS POR CONFIRMAR';
      case 'ANEXO_VII_FIRMADO_SUBIDO': return 'ANEXO VII FIRMADO SUBIDO';
      case 'ANEXO_VII_OBSERVADO_SUPERIOR': return 'AVISO ESPECIAL · ANEXO VII';
      case 'REGRESO_FIRMADO': return 'REGRESO DE FIRMADO';
      case 'ETAPA': return 'CAMBIO DE ETAPA';
      case 'VALIDADO': return 'AVANZA';
      case 'RECORDATORIO': return 'RECORDATORIO';
      case 'APERTURA': return 'ABIERTO PARA EDITAR';
      default: return notif.cTipo || 'NOTIFICACIÓN';
    }
  }

  get avisosGeneralesPendientes(): AvisoDTO[] {
    return this.listaAvisosActivos.filter(a => !a.bConfirmadoPorMi);
  }

  trackByNotificacion(index: number, item: NotificacionDTO): number {
    return item.iCveNotificacion;
  }

  trackByAviso(index: number, item: AvisoDTO): number {
    return item.iCveAviso;
  }
}