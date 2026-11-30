import { Component, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { JcfService } from 'src/app/Services/jcf.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';

@Component({
  selector: 'app-jcf-solicitud-baja-modal',
  templateUrl: './jcf-solicitud-baja-modal.component.html',
  styleUrls: ['./jcf-solicitud-baja-modal.component.css'],
  standalone: false
})
export class JCF_SolicitudBajaModalComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  @Input() aprendiz: any;
  @Output() cerrar = new EventEmitter<void>();
  /** La solicitud ya quedó en la base: el padrón recarga sus bajas en curso. */
  @Output() enviada = new EventEmitter<void>();

  enviando: boolean = false;
  cargandoHistorial: boolean = false;

  motivoSeleccionadoId: number | null = null;
  // Hora local: con toISOString() a secas, despues de las 18:00 en México el valor
  // por omisión era mañana y el tope permitía elegir una fecha futura.
  fechaEvento: string = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().substring(0, 10);
  /** Tope del selector: el evento que motiva la baja ya pasó, no puede ser futuro. */
  fechaMaxima: string = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().substring(0, 10);
  descripcion: string = '';

  /** Mis solicitudes previas, para el seguimiento del flujo. */
  misSolicitudes: any[] = [];

  /** Causales del catálogo, del backend. */
  motivosCat: any[] = [];
  cargandoMotivos: boolean = false;

  /** El motivo elegido tiene bRequiereEvidencia: sin el PDF no se envía. */
  requiereEvidencia: boolean = false;
  evidencia: File | null = null;
  readonly tamanoMaximoEvidencia: number = 5 * 1024 * 1024;

  constructor(
    private _jcfService: JcfService,
    private _util: UtilidadService
  ) {}

  ngOnInit(): void {
    this.cargarMotivos();
    this.cargarMisSolicitudes();
  }

  cargarMotivos(): void {
    this.cargandoMotivos = true;
    this._jcfService.catalogoMotivoBaja()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.cargandoMotivos = false;
          this.motivosCat = res.status && res.value ? res.value : [];
          if (!this.motivosCat.length) {
            this._util.mostrarAlerta(
              'No se pudo cargar el catálogo de motivos. Sin él no es posible solicitar la baja.',
              'Catálogo no disponible'
            );
          }
        },
        error: () => {
          this.cargandoMotivos = false;
          this.motivosCat = [];
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  cargarMisSolicitudes(): void {
    this.cargandoHistorial = true;
    const sesion = this._util.obtenerSesionUsuarioStorage();
    const idTecnico = sesion?.iCveTecnico;

    this._jcfService.listarSolicitudesBaja(idTecnico)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.cargandoHistorial = false;
          this.misSolicitudes = res.status && res.value ? res.value : [];
        },
        error: () => {
          this.cargandoHistorial = false;
          this.misSolicitudes = [];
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

  claseEstado(solicitud: any): string {
    const estado = this.estado(solicitud);
    if (estado === 'CONFIRMADA' || estado === 'VERIFICADA') { return 'jcf-chip--success'; }
    if (estado === 'TRAMITADA') { return 'jcf-chip--warning'; }
    if (estado === 'DEVUELTA') { return 'jcf-chip--guinda'; }
    // La reconciliación cancela la solicitud que nadie alcanzó a dictaminar cuando el
    // joven sale del archivo: ni éxito ni pendiente, es un trámite que se abandonó.
    if (estado === 'CANCELADA') { return 'jcf-chip--neutral'; }
    return 'jcf-chip--info';
  }

  alCambiarMotivo(id: number | null): void {
    this.motivoSeleccionadoId = id;
    const motivo: any = this.motivosCat.find(m => m.iCveMotivoBaja === id);
    this.requiereEvidencia = motivo?.bRequiereEvidencia === true;
    // Solo se manda el PDF cuando el motivo lo pide: al cambiar a uno que no, se suelta.
    if (!this.requiereEvidencia) {
      this.evidencia = null;
    }
  }

  /** Por normativa la evidencia es PDF; el back revisa además la firma del contenido. */
  alElegirEvidencia(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const archivo: File | null = input.files && input.files.length ? input.files[0] : null;
    this.evidencia = null;
    if (!archivo) { return; }

    const esPdf: boolean = archivo.type === 'application/pdf' || archivo.name.toLowerCase().endsWith('.pdf');
    if (!esPdf) {
      input.value = '';
      this._util.mostrarAlerta('La evidencia debe ser un archivo PDF.', 'Archivo no válido');
      return;
    }
    if (archivo.size > this.tamanoMaximoEvidencia) {
      input.value = '';
      this._util.mostrarAlerta('La evidencia no puede pasar de 5 MB.', 'Archivo muy grande');
      return;
    }
    this.evidencia = archivo;
  }

  enviarSolicitud(): void {
    if (!this.motivoSeleccionadoId) {
      this._util.mostrarAlerta('Seleccione un motivo del catálogo.', 'Motivo requerido');
      return;
    }
    if (!this.descripcion.trim()) {
      this._util.mostrarAlerta('Describa por qué se solicita la baja.', 'Descripción requerida');
      return;
    }
    if (this.requiereEvidencia && !this.evidencia) {
      this._util.mostrarAlerta('Este motivo requiere adjuntar la evidencia en PDF.', 'Evidencia requerida');
      return;
    }

    const sesion = this._util.obtenerSesionUsuarioStorage();

    const datos = new FormData();
    datos.append('iCveAprendiz', String(this.aprendiz?.iCveAprendiz));
    datos.append('iCveMotivoBaja', String(this.motivoSeleccionadoId));
    datos.append('cDescripcion', this.descripcion.trim());
    if (sesion?.iCveTecnico) { datos.append('iCveTecnico', String(sesion.iCveTecnico)); }
    if (this.fechaEvento) { datos.append('dFechaEvento', this.fechaEvento); }
    if (this.evidencia) { datos.append('evidencia', this.evidencia, this.evidencia.name); }

    this.enviando = true;
    this._jcfService.solicitarBaja(datos)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.enviando = false;
          if (res.status) {
            this._util.mostrarAlerta(
              'La solicitud quedó PENDIENTE y la revisará el enlace de su entidad.',
              'Solicitud enviada'
            );
            this.enviada.emit();
            this.cerrar.emit();
          } else {
            this._util.mostrarAlerta('No se pudo enviar la solicitud: ' + res.msg, 'Error');
          }
        },
        error: () => {
          this.enviando = false;
          this._util.mostrarAlerta('Error de servidor al enviar la solicitud de baja.', 'Error');
        }
      });
  }

  trackPorSolicitud(_indice: number, solicitud: any): number {
    return solicitud.iCveSolicitudBaja;
  }

  cerrarModal(): void {
    this.cerrar.emit();
  }
}
