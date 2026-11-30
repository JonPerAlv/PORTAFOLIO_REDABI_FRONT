import { Component, Inject, HostListener, DoCheck, OnDestroy } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import Swal from 'sweetalert2';

import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeResourceUrl, SafeUrl } from '@angular/platform-browser';

export interface PdfViewerDialogData {
  pdfUrl: string;
  titulo: string;
  // Contexto opcional de Validación Documental o Navegación
  modoValidacion?: boolean;
  permiteNavegacion?: boolean;
  comunidad?: string;
  tecnico?: string;
  titulares?: string;
  productor?: string;
  curp?: string;
  docIndex?: number;
  totalDocs?: number;
  idRol?: number; // 0, 6 (NC), 13/otro (Estatal)
  documentoActual?: any;
  hasAnterior?: boolean;
  hasSiguiente?: boolean;
  onValidarEstatal?: (doc: any, bValidado: boolean, obs?: string) => void;
  onValidarNC?: (doc: any, bValidado: boolean, obs?: string) => void;
  onSiguiente?: () => void;
  onAnterior?: () => void;
  // Modo revisión (pantalla Revisiones): [A] sin observación, [R] observar con texto obligatorio.
  // Si no se activa, el visor se comporta igual que antes para las demás pantallas.
  modoRevision?: boolean;
  estadoRevision?: string;
  onSinObservacion?: () => void;
  onObservar?: (texto: string) => void;
  // URL directa del PDF: con ella aparece el botón para abrirlo en otra pestaña (otra pantalla).
  urlExterna?: string;
  // Aviso de que el PDF salió del visor (otra pestaña o descarga), para la bitácora de consulta.
  onAccion?: (cAccion: 'PESTANA' | 'DESCARGA') => void;
}

@Component({
  selector: 'app-redabi-pdf-viewer-dialog',
  templateUrl: './redabi-pdf-viewer-dialog.component.html',
  styleUrls: ['./redabi-pdf-viewer-dialog.component.css'],
  standalone: false
})
export class RedabiPdfViewerDialogComponent implements DoCheck, OnDestroy {

  zoomLevel: number = 100;
  iframeSrc: SafeResourceUrl | null = null;
  downloadUrl: SafeUrl | null = null;

  private previousPdfUrl: string = '';
  private objectUrl: string | null = null; // Guardar referencia para revocarla

  constructor(
    public dialogRef: MatDialogRef<RedabiPdfViewerDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: PdfViewerDialogData,
    private http: HttpClient,
    private sanitizer: DomSanitizer
  ) {}

  ngDoCheck(): void {
    if (this.data.pdfUrl && this.data.pdfUrl !== this.previousPdfUrl) {
      this.previousPdfUrl = this.data.pdfUrl;
      this.descargarYMostrarPdf();
    }
  }

  ngOnDestroy(): void {
    this.limpiarUrlAnterior();
  }

  private limpiarUrlAnterior(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
      this.iframeSrc = null;
      this.downloadUrl = null;
    }
  }

  descargarYMostrarPdf(): void {
    this.limpiarUrlAnterior();

    this.http.get(this.data.pdfUrl, { responseType: 'blob' }).subscribe(blob => {
      try {
        this.objectUrl = URL.createObjectURL(blob);
        this.iframeSrc = this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl);
        this.downloadUrl = this.sanitizer.bypassSecurityTrustUrl(this.objectUrl);
      } catch (e) {
        console.error('Error al crear la URL del objeto:', e);
        this.limpiarUrlAnterior();
      }
    }, error => {
      console.error('Error al descargar el PDF:', error);
      this.limpiarUrlAnterior();
    });
  }

  cerrar(): void {
    this.dialogRef.close();
  }

  // Hotkeys dentro del visor PDF
  @HostListener('window:keydown', ['$event'])
  manejarHotkeysVisor(event: KeyboardEvent) {
    const target = event.target as HTMLElement;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
      return;
    }

    // Flechas de dirección para navegación continuada del expediente
    if (event.key === 'ArrowRight' && this.data.hasSiguiente) {
      event.preventDefault();
      this.siguiente();
      return;
    }
    if (event.key === 'ArrowLeft' && this.data.hasAnterior) {
      event.preventDefault();
      this.anterior();
      return;
    }

    if (this.data.modoRevision) {
      if (event.key === 'a' || event.key === 'A') {
        event.preventDefault();
        this.sinObservacionRevision();
      }
      if (event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        this.observarRevision();
      }
      return;
    }

    // Atajos de dictaminación (A / R) SOLO disponibles en modoValidacion
    if (!this.data.modoValidacion) return;

    const esNC = this.data.idRol === 0 || this.data.idRol === 3 || this.data.idRol === 6 || this.data.idRol === 14;

    // Tecla A / Shift+A: Aprobar según el rol del usuario
    if (event.key === 'a' || event.key === 'A') {
      event.preventDefault();
      if (esNC) {
        this.aprobarNC();
      } else {
        this.aprobarEstatal();
      }
    }

    // Tecla R / Shift+R: Rechazar según el rol del usuario
    if (event.key === 'r' || event.key === 'R') {
      event.preventDefault();
      if (esNC) {
        this.rechazarNC();
      } else {
        this.rechazarEstatal();
      }
    }
  }

  aprobarEstatal() {
    if (this.data.onValidarEstatal) {
      this.data.onValidarEstatal(this.data.documentoActual, true, '');
    }
  }

  rechazarEstatal() {
    Swal.fire({
      title: 'Rechazar Documento (Estatal)',
      text: 'Ingrese el motivo del rechazo u observación:',
      input: 'textarea',
      inputPlaceholder: 'Escriba las observaciones aquí...',
      showCancelButton: true,
      confirmButtonText: 'Registrar Rechazo',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#d33',
      inputValidator: (val) => !val ? '¡Debe ingresar un motivo de rechazo!' : null
    }).then((res) => {
      if (res.isConfirmed && res.value && this.data.onValidarEstatal) {
        this.data.onValidarEstatal(this.data.documentoActual, false, res.value);
      }
    });
  }

  aprobarNC() {
    if (this.data.onValidarNC) {
      this.data.onValidarNC(this.data.documentoActual, true, '');
    }
  }

  rechazarNC() {
    Swal.fire({
      title: 'Rechazar Documento (Nivel Central)',
      text: 'Ingrese el motivo del rechazo u observación:',
      input: 'textarea',
      inputPlaceholder: 'Escriba las observaciones aquí...',
      showCancelButton: true,
      confirmButtonText: 'Registrar Rechazo',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#d33',
      inputValidator: (val) => !val ? '¡Debe ingresar un motivo de rechazo!' : null
    }).then((res) => {
      if (res.isConfirmed && res.value && this.data.onValidarNC) {
        this.data.onValidarNC(this.data.documentoActual, false, res.value);
      }
    });
  }

  sinObservacionRevision() {
    if (this.data.onSinObservacion) {
      this.data.onSinObservacion();
    }
  }

  observarRevision() {
    Swal.fire({
      title: 'Observar',
      text: 'Escribe qué hay que corregir. Le llega al técnico.',
      input: 'textarea',
      inputPlaceholder: 'Qué hay que corregir...',
      inputAttributes: { maxlength: '1000' },
      showCancelButton: true,
      confirmButtonText: 'Guardar observación',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#9b1c1c',
      inputValidator: (val) => !val || !val.trim() ? 'Escribe qué hay que corregir.' : null
    }).then((res) => {
      if (res.isConfirmed && res.value && this.data.onObservar) {
        this.data.onObservar(res.value.trim());
      }
    });
  }

  siguiente() {
    if (this.data.onSiguiente) {
      this.data.onSiguiente();
    }
  }

  anterior() {
    if (this.data.onAnterior) {
      this.data.onAnterior();
    }
  }
}
