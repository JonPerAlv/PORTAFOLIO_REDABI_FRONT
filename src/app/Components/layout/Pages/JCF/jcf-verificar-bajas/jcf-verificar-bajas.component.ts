import { Component, OnDestroy, OnInit } from '@angular/core';
import { forkJoin, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { JcfService } from 'src/app/Services/jcf.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-jcf-verificar-bajas',
  templateUrl: './jcf-verificar-bajas.component.html',
  styleUrls: ['./jcf-verificar-bajas.component.css'],
  standalone: false
})
export class JCF_VerificarBajasComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  cargando: boolean = false;
  solicitudes: any[] = [];
  solicitudEnfocada: any = null;
  notaVerificacion: string = '';
  entidad: string = '';
  iCveEntidad: number = 0;
  iCveUsuario: number = 0;

  /** Selección para la verificación en lote. */
  seleccionadas: { [id: number]: boolean } = {};
  totalSeleccionadas: number = 0;

  conteos = {
    solicitadas: 0,
    devueltas: 0,
    verificadas: 0
  };

  constructor(
    private _jcfService: JcfService,
    private _util: UtilidadService
  ) {}

  ngOnInit(): void {
    const usr = this._util.obtenerSesionUsuarioStorage();
    this.entidad = usr?.cDescEntidadFederativa || '';
    this.iCveEntidad = usr?.iCveEntidadFederativa || 0;
    this.iCveUsuario = usr?.iCveUsuario || 0;
    this.cargarSolicitudes();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Solo las solicitudes de la entidad del enlace. Sin el filtro la cola traía las del
   * país entero bajo el rótulo de su estado.
   */
  cargarSolicitudes(): void {
    this.cargando = true;
    this._jcfService.listarSolicitudesBaja(undefined, this.iCveEntidad)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.cargando = false;
          // Sólo lo que esta pantalla sabe dictaminar. Sin el filtro entraban también
          // las CONFIRMADA —418 al 2026-09-07, todas de la reconciliación— y como
          // solicitudEnfocada cae en la primera de la lista, el panel ofrecía Verificar
          // y Devolver sobre una baja ya cerrada: un paso hacia atrás en el flujo.
          const todas: any[] = res.status && res.value ? res.value : [];
          // CANCELADA queda fuera por no estar en la lista: es la solicitud que el
          // joven se llevo al salir del archivo, y ya no hay nada que dictaminar.
          this.solicitudes = todas.filter(
            (s) => ['PENDIENTE', 'DEVUELTA', 'VERIFICADA'].indexOf(this.estado(s)) >= 0
          );
          this.calcularConteos();
          this.seleccionadas = {};
          this.totalSeleccionadas = 0;
          this.solicitudEnfocada = this.solicitudes.find(
            (s) => this.estado(s) === 'PENDIENTE'
          ) || this.solicitudes[0] || null;
          this.notaVerificacion = '';
        },
        error: () => {
          this.cargando = false;
          this.solicitudes = [];
          this._util.mostrarAlerta('Error de servidor al obtener las solicitudes de baja.', 'Error');
        }
      });
  }

  /**
   * El estatus tal como lo guarda la base. jcf.SP_SolicitarBaja inserta PENDIENTE y
   * nadie escribe SOLICITADA, aunque tres procedimientos la nombren y esta pantalla
   * la comparara: la cola del enlace descartaba todas las solicitudes nuevas y el
   * boton de verificar nunca se habilitaba. SOLICITADA se sigue aceptando por si
   * queda alguna fila vieja, mapeada al mismo estado.
   */
  estado(solicitud: any): string {
    const crudo = (solicitud?.cEstatusDictamen || 'PENDIENTE').toUpperCase();
    return crudo === 'SOLICITADA' ? 'PENDIENTE' : crudo;
  }

  private calcularConteos(): void {
    this.conteos.solicitadas = this.solicitudes.filter((s) => this.estado(s) === 'PENDIENTE').length;
    this.conteos.devueltas = this.solicitudes.filter((s) => this.estado(s) === 'DEVUELTA').length;
    this.conteos.verificadas = this.solicitudes.filter((s) => this.estado(s) === 'VERIFICADA').length;
  }

  enfocar(solicitud: any): void {
    this.solicitudEnfocada = solicitud;
    this.notaVerificacion = '';
  }

  alternarSeleccion(solicitud: any): void {
    const id = solicitud.iCveSolicitudBaja;
    this.seleccionadas[id] = !this.seleccionadas[id];
    this.totalSeleccionadas = Object.keys(this.seleccionadas)
      .filter((k) => this.seleccionadas[Number(k)]).length;
  }

  /** Antigüedad en días desde que el técnico la solicitó. */
  antiguedad(solicitud: any): number {
    const fecha = solicitud?.dFechaSolicitud;
    if (!fecha) { return 0; }
    const dias = (Date.now() - new Date(fecha).getTime()) / 86400000;
    return Math.max(0, Math.floor(dias));
  }

  verificarBaja(solicitud: any): void {
    if (!solicitud) { return; }
    Swal.fire({
      title: '¿Verificar la solicitud de baja?',
      text: `La baja de "${solicitud.cNombreAprendiz}" pasará a VERIFICADA.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#1E5B4F',
      cancelButtonColor: '#6B6B6B',
      confirmButtonText: 'Sí, verificar',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        this.dictaminar(solicitud, 'VERIFICADA',
          this.notaVerificacion.trim() || 'Solicitud verificada por el enlace estatal');
      }
    });
  }

  devolverConNota(solicitud: any): void {
    if (!solicitud) { return; }
    const nota = this.notaVerificacion.trim();
    if (!nota) {
      this._util.mostrarAlerta(
        'La nota de verificación es obligatoria para devolver la solicitud al técnico.',
        'Nota requerida'
      );
      return;
    }
    this.dictaminar(solicitud, 'DEVUELTA', nota);
  }

  private dictaminar(solicitud: any, dictamen: string, observaciones: string): void {
    this.cargando = true;
    this._jcfService.dictaminarBaja({
      iCveSolicitudBaja: solicitud.iCveSolicitudBaja,
      cDictamen: dictamen,
      cNota: observaciones,
      iCveUsuario: this.iCveUsuario
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.cargando = false;
          if (res.status) {
            this._util.mostrarAlerta(
              dictamen === 'DEVUELTA'
                ? 'Solicitud devuelta al técnico correctamente.'
                : 'Solicitud verificada correctamente.',
              'Dictamen registrado'
            );
            this.cargarSolicitudes();
          } else {
            this._util.mostrarAlerta('No se pudo registrar el dictamen: ' + res.msg, 'Error');
          }
        },
        error: () => {
          this.cargando = false;
          this._util.mostrarAlerta('Error al procesar el dictamen.', 'Error');
        }
      });
  }

  /** Verifica en lote las solicitudes marcadas en la cola. */
  verificarSeleccionadas(): void {
    const ids = Object.keys(this.seleccionadas)
      .filter((k) => this.seleccionadas[Number(k)])
      .map(Number);
    if (!ids.length) { return; }

    this._util.mostrarConfirmacion(
      `Se verificarán ${ids.length} solicitudes de baja.`,
      () => {
        this.cargando = true;
        forkJoin(
          ids.map((id) => this._jcfService.dictaminarBaja({
            iCveSolicitudBaja: id,
            cDictamen: 'VERIFICADA',
            cNota: this.notaVerificacion.trim() || 'Verificación en lote por el enlace estatal',
            iCveUsuario: this.iCveUsuario
          }))
        )
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.cargando = false;
              this._util.mostrarAlerta(`${ids.length} solicitudes verificadas.`, 'Dictamen registrado');
              this.cargarSolicitudes();
            },
            error: () => {
              this.cargando = false;
              this._util.mostrarAlerta('Error al verificar el lote de solicitudes.', 'Error');
            }
          });
      }
    );
  }

  claseEstado(solicitud: any): string {
    const estado = this.estado(solicitud);
    if (estado === 'CONFIRMADA') { return 'jcf-chip--success'; }
    if (estado === 'VERIFICADA') { return 'jcf-chip--success'; }
    if (estado === 'TRAMITADA') { return 'jcf-chip--warning'; }
    if (estado === 'DEVUELTA') { return 'jcf-chip--guinda'; }
    // La reconciliación cancela la solicitud que nadie alcanzó a dictaminar cuando el
    // joven sale del archivo: ni éxito ni pendiente, es un trámite que se abandonó.
    if (estado === 'CANCELADA') { return 'jcf-chip--neutral'; }
    return 'jcf-chip--info';
  }

  verEvidencia(solicitud: any): void {
    window.open(this._jcfService.urlEvidenciaBaja(solicitud), '_blank');
  }

  trackPorSolicitud(_indice: number, solicitud: any): number {
    return solicitud.iCveSolicitudBaja;
  }
}
