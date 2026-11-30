import { Component, OnDestroy, OnInit } from '@angular/core';
import { forkJoin, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { JcfService } from 'src/app/Services/jcf.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';

/**
 * Panel de la encargada nacional. Recibe lo que el enlace estatal ya verificó y lleva
 * el acuse de lo que ella captura en la plataforma de la Secretaría del Trabajo: la
 * baja se hace allá, aquí solo queda registrado que ya se hizo.
 *
 * La baja no se confirma con este acuse. Se confirma sola cuando el siguiente archivo
 * de la STPS ya no trae al joven y la reconciliación cierra el ciclo. Mientras eso
 * pasa, la tramitada sigue en la cola, al final y marcada: si desapareciera al
 * acusar, la encargada no tendría forma de ver qué está esperando al próximo corte.
 */
@Component({
  selector: 'app-jcf-tramitar-bajas',
  templateUrl: './jcf-tramitar-bajas.component.html',
  styleUrls: ['./jcf-tramitar-bajas.component.css'],
  standalone: false
})
export class JCF_TramitarBajasComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  cargando: boolean = false;
  iCveUsuario: number = 0;

  /** Verificadas primero (las que le tocan), tramitadas al final hasta que el corte las confirme. */
  solicitudes: any[] = [];
  pendientes: number = 0;
  seleccionadas: { [id: number]: boolean } = {};
  totalSeleccionadas: number = 0;

  solicitudEnfocada: any = null;
  notaDevolucion: string = '';

  /**
   * Catálogo de motivos: qué ofrece el modal del técnico y cuáles exigen evidencia en
   * PDF. Se carga hasta que la encargada lo abre; la 24 no se muestra porque la usa la
   * reconciliación para las bajas externas y el back rechaza editarla.
   */
  private readonly MOTIVO_BAJA_EXTERNA: number = 24;
  catalogoAbierto: boolean = false;
  cargandoCatalogo: boolean = false;
  guardandoMotivo: boolean = false;
  motivos: any[] = [];
  nuevoMotivo: { cDescMotivoBaja: string; bRequiereEvidencia: boolean } = { cDescMotivoBaja: '', bRequiereEvidencia: false };

  constructor(
    private _jcfService: JcfService,
    private _util: UtilidadService
  ) {}

  ngOnInit(): void {
    const usr = this._util.obtenerSesionUsuarioStorage();
    this.iCveUsuario = usr?.iCveUsuario || 0;
    this.cargarSolicitudes();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  cargarSolicitudes(): void {
    this.cargando = true;
    forkJoin({
      verificadas: this._jcfService.listarSolicitudesBaja(undefined, undefined, 'VERIFICADA'),
      tramitadas: this._jcfService.listarSolicitudesBaja(undefined, undefined, 'TRAMITADA')
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.cargando = false;
          const verificadas: any[] = res.verificadas.status && res.verificadas.value ? res.verificadas.value : [];
          const tramitadas: any[] = res.tramitadas.status && res.tramitadas.value ? res.tramitadas.value : [];
          this.pendientes = verificadas.length;
          this.solicitudes = verificadas.concat(tramitadas);
          this.seleccionadas = {};
          this.totalSeleccionadas = 0;
          this.solicitudEnfocada = verificadas[0] || null;
          this.notaDevolucion = '';
          if (!res.verificadas.status) {
            this._util.mostrarAlerta('No se pudo obtener la cola: ' + res.verificadas.msg, 'Error');
          }
        },
        error: () => {
          this.cargando = false;
          this.solicitudes = [];
          this._util.mostrarAlerta('Error de servidor al obtener las solicitudes verificadas.', 'Error');
        }
      });
  }

  esTramitada(solicitud: any): boolean {
    return solicitud?.cEstatusDictamen === 'TRAMITADA';
  }

  enfocar(solicitud: any): void {
    this.solicitudEnfocada = solicitud;
    this.notaDevolucion = '';
  }

  alternarSeleccion(solicitud: any): void {
    const id = solicitud.iCveSolicitudBaja;
    this.seleccionadas[id] = !this.seleccionadas[id];
    this.totalSeleccionadas = Object.keys(this.seleccionadas)
      .filter((k) => this.seleccionadas[Number(k)]).length;
  }

  /** Días desde que el enlace la verificó y quedó esperando captura. */
  antiguedad(solicitud: any): number {
    const fecha = solicitud?.dFechaSolicitud;
    if (!fecha) { return 0; }
    const dias = (Date.now() - new Date(fecha).getTime()) / 86400000;
    return Math.max(0, Math.floor(dias));
  }

  private idsSeleccionados(): number[] {
    return Object.keys(this.seleccionadas)
      .filter((k) => this.seleccionadas[Number(k)])
      .map(Number);
  }

  /** Acuse de que la baja ya se capturó en la plataforma de la STPS. */
  marcarTramitadas(): void {
    const ids = this.idsSeleccionados();
    if (!ids.length) { return; }

    this._util.mostrarConfirmacion(
      `Se marcarán ${ids.length} bajas como capturadas en la plataforma de la STPS.`,
      () => {
        this.cargando = true;
        forkJoin(
          ids.map((id) => this._jcfService.dictaminarBaja({
            iCveSolicitudBaja: id,
            cDictamen: 'TRAMITADA',
            cNota: '',
            iCveUsuario: this.iCveUsuario
          }))
        )
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.cargando = false;
              this._util.mostrarAlerta(
                `${ids.length} bajas marcadas como tramitadas. Se confirmarán solas cuando el próximo archivo ya no las traiga.`,
                'Acuse registrado'
              );
              this.cargarSolicitudes();
            },
            error: () => {
              this.cargando = false;
              this._util.mostrarAlerta('Error al registrar el acuse del lote.', 'Error');
              this.cargarSolicitudes();
            }
          });
      }
    );
  }

  marcarUnaTramitada(solicitud: any): void {
    if (!solicitud) { return; }
    this.cargando = true;
    this._jcfService.dictaminarBaja({
      iCveSolicitudBaja: solicitud.iCveSolicitudBaja,
      cDictamen: 'TRAMITADA',
      cNota: '',
      iCveUsuario: this.iCveUsuario
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.cargando = false;
          if (res.status) {
            this._util.mostrarAlerta('Baja marcada como tramitada.', 'Acuse registrado');
            this.cargarSolicitudes();
          } else {
            this._util.mostrarAlerta('No se pudo registrar el acuse: ' + res.msg, 'Error');
          }
        },
        error: () => {
          this.cargando = false;
          this._util.mostrarAlerta('Error al registrar el acuse.', 'Error');
        }
      });
  }

  /** Acción secundaria: regresar la solicitud al técnico con el motivo. */
  devolver(solicitud: any): void {
    if (!solicitud) { return; }
    const nota = this.notaDevolucion.trim();
    if (!nota) {
      this._util.mostrarAlerta(
        'La nota es obligatoria para devolver la solicitud al técnico.',
        'Nota requerida'
      );
      return;
    }

    this.cargando = true;
    this._jcfService.dictaminarBaja({
      iCveSolicitudBaja: solicitud.iCveSolicitudBaja,
      cDictamen: 'DEVUELTA',
      cNota: nota,
      iCveUsuario: this.iCveUsuario
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.cargando = false;
          if (res.status) {
            this._util.mostrarAlerta('Solicitud devuelta al técnico.', 'Dictamen registrado');
            this.cargarSolicitudes();
          } else {
            this._util.mostrarAlerta('No se pudo devolver la solicitud: ' + res.msg, 'Error');
          }
        },
        error: () => {
          this.cargando = false;
          this._util.mostrarAlerta('Error al devolver la solicitud.', 'Error');
        }
      });
  }

  verEvidencia(solicitud: any): void {
    window.open(this._jcfService.urlEvidenciaBaja(solicitud), '_blank');
  }

  trackPorSolicitud(_indice: number, solicitud: any): number {
    return solicitud.iCveSolicitudBaja;
  }

  // ==================== CATÁLOGO DE MOTIVOS ====================

  alternarCatalogo(): void {
    this.catalogoAbierto = !this.catalogoAbierto;
    if (this.catalogoAbierto && !this.motivos.length) {
      this.cargarCatalogo();
    }
  }

  cargarCatalogo(): void {
    this.cargandoCatalogo = true;
    this._jcfService.catalogoMotivoBaja(false)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.cargandoCatalogo = false;
          const todos: any[] = res.status && res.value ? res.value : [];
          this.motivos = todos.filter(m => m.iCveMotivoBaja !== this.MOTIVO_BAJA_EXTERNA);
          if (!res.status) {
            this._util.mostrarAlerta('No se pudo cargar el catálogo: ' + res.msg, 'Error');
          }
        },
        error: () => {
          this.cargandoCatalogo = false;
          this._util.mostrarAlerta('Error de servidor al cargar el catálogo de motivos.', 'Error');
        }
      });
  }

  guardarMotivo(motivo: any): void {
    if (!(motivo.cDescMotivoBaja || '').trim()) {
      this._util.mostrarAlerta('La descripción del motivo es obligatoria.', 'Motivo incompleto');
      return;
    }
    this.guardandoMotivo = true;
    this._jcfService.editarMotivoBaja(motivo.iCveMotivoBaja, {
      cDescMotivoBaja: motivo.cDescMotivoBaja.trim(),
      bRequiereEvidencia: motivo.bRequiereEvidencia,
      bActivo: motivo.bActivo
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe(this.alGuardarMotivo('Motivo actualizado.'));
  }

  agregarMotivo(): void {
    const descripcion: string = (this.nuevoMotivo.cDescMotivoBaja || '').trim();
    if (!descripcion) {
      this._util.mostrarAlerta('Escriba la descripción del motivo nuevo.', 'Motivo incompleto');
      return;
    }
    this.guardandoMotivo = true;
    this._jcfService.crearMotivoBaja({
      cDescMotivoBaja: descripcion,
      bRequiereEvidencia: this.nuevoMotivo.bRequiereEvidencia
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe(this.alGuardarMotivo('Motivo agregado. El técnico ya lo ve al solicitar una baja.', true));
  }

  /** Mismo cierre para alta y edición: recarga para que la tabla refleje lo que quedó en la base. */
  private alGuardarMotivo(mensaje: string, limpiarNuevo: boolean = false) {
    return {
      next: (res: any) => {
        this.guardandoMotivo = false;
        if (res.status) {
          if (limpiarNuevo) {
            this.nuevoMotivo = { cDescMotivoBaja: '', bRequiereEvidencia: false };
          }
          this._util.mostrarAlerta(mensaje, 'Catálogo actualizado');
        } else {
          this._util.mostrarAlerta('No se guardó el motivo: ' + res.msg, 'Error');
        }
        this.cargarCatalogo();
      },
      error: (err: any) => {
        this.guardandoMotivo = false;
        const msg: string = err?.status === 403
          ? 'Solo la encargada nacional puede modificar el catálogo de motivos.'
          : 'Error de servidor al guardar el motivo.';
        this._util.mostrarAlerta(msg, 'Error');
        this.cargarCatalogo();
      }
    };
  }

  trackPorMotivo(_indice: number, motivo: any): number {
    return motivo.iCveMotivoBaja;
  }
}
