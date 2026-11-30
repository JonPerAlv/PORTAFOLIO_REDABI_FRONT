import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Subject, takeUntil } from 'rxjs';
import { ComunidadesService } from 'src/app/Services/comunidades.service';
import { DocumentosService, REDABISembrandoVidaDocumentoSuspensionDTO } from 'src/app/Services/documentos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { REDABISembrandoVidaProductorDTO } from 'src/app/Interfaces/REDABI-sembrando-vida-dto';
import { HttpEventType } from '@angular/common/http';
import { saveAs } from 'file-saver';

const IMAGEN_O_PDF = '.jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf';
const MAX_IMAGEN = 10 * 1024 * 1024;
const MAX_PDF = 50 * 1024 * 1024;

export interface FormatoSuspension {
  tipo: number;
  nombre: string;
  accept: string;
  extensiones: string[];
  leyenda: string;
}

export const FORMATOS_SUSPENSION: FormatoSuspension[] = [
  { tipo: 1, nombre: 'Cédula de notificación', accept: '.pdf,application/pdf', extensiones: ['pdf'], leyenda: 'Obligatorio · PDF' },
  { tipo: 2, nombre: 'Resolución de suspensión', accept: '.pdf,application/pdf', extensiones: ['pdf'], leyenda: 'Opcional · PDF' },
  { tipo: 3, nombre: 'Citatorio', accept: IMAGEN_O_PDF, extensiones: ['jpg', 'jpeg', 'png', 'pdf'], leyenda: 'Opcional · imagen o PDF' },
  { tipo: 4, nombre: 'Instructivo', accept: IMAGEN_O_PDF, extensiones: ['jpg', 'jpeg', 'png', 'pdf'], leyenda: 'Opcional · imagen o PDF' }
];

/**
 * Productores de la lista PSV de una comunidad. El técnico (rol 1) declara por cada uno
 * "Sí es de Sembrando Vida" o sube la carta de no pertenencia; cada acción se guarda al momento.
 * Sí y carta son excluyentes. Otros roles la ven en solo lectura.
 */
@Component({
  selector: 'app-redabi-sembrando-vida-dialog',
  templateUrl: './redabi-sembrando-vida-dialog.component.html',
  styleUrls: ['./redabi-sembrando-vida-dialog.component.css'],
  standalone: false
})
export class RedabiSembrandoVidaDialogComponent implements OnInit, OnDestroy {

  cargando: boolean = false;
  errorCarga: boolean = false;
  esTecnico: boolean = false;

  productores: REDABISembrandoVidaProductorDTO[] = [];
  productoresFiltrados: REDABISembrandoVidaProductorDTO[] = [];
  filtroBusqueda: string = '';
  procesando = new Set<number>();
  huboCambios: boolean = false;

  totalPSV: number = 0;
  totalPendientes: number = 0;
  totalSi: number = 0;
  totalCarta: number = 0;
  totalSinCedula: number = 0;

  /** false si el endpoint de formatos no existe (back anterior): la ventana sigue como antes */
  formatosDisponibles: boolean = false;
  errorCargaFormatos: boolean = false;
  formatosPorProductor = new Map<number, Map<number, REDABISembrandoVidaDocumentoSuspensionDTO>>();
  expandidos = new Set<number>();
  subiendoFormato = new Set<string>();
  progresoFormato = new Map<string, number>();

  readonly formatos = FORMATOS_SUSPENSION;

  private destroy$ = new Subject<void>();

  constructor(
    private dialogRef: MatDialogRef<RedabiSembrandoVidaDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private _comunidadesService: ComunidadesService,
    private _documentosService: DocumentosService,
    private _utilidadService: UtilidadService
  ) {
    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    this.esTecnico = usuario ? Number(usuario.iCveRol) === 1 : false;
    this.dialogRef.disableClose = true;
    this.dialogRef.backdropClick().subscribe(() => this.cerrar());
  }

  ngOnInit(): void {
    this.cargarProductores();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  cargarProductores(): void {
    this.cargando = true;
    this.errorCarga = false;
    this._comunidadesService.sembrandoVida(this.data.iCveComunidad)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          if (res.status) {
            this.productores = res.value || [];
            this.aplicarFiltro();
            this.recalcularTotales();
            this.cargarFormatos();
          } else {
            this.errorCarga = true;
            this._utilidadService.mostrarAlerta(res.msg || 'No se pudo cargar la lista de productores PSV', 'Error');
          }
          this.cargando = false;
        },
        error: () => {
          this.errorCarga = true;
          this.cargando = false;
          this._utilidadService.mostrarAlerta('No se pudo cargar la lista de productores PSV', 'Error');
        }
      });
  }

  aplicarFiltro(): void {
    const q = (this.filtroBusqueda || '').trim().toUpperCase();
    this.productoresFiltrados = !q
      ? this.productores
      : this.productores.filter(p => (p.cNombreCompleto || '').toUpperCase().includes(q) || (p.cCURP || '').toUpperCase().includes(q));
  }

  tieneCarta(p: REDABISembrandoVidaProductorDTO): boolean {
    return !!p.iCveCartaFirmada;
  }

  recalcularTotales(): void {
    this.totalPSV = this.productores.length;
    this.totalSi = this.productores.filter(p => p.bDeclaradoSi).length;
    this.totalCarta = this.productores.filter(p => !p.bDeclaradoSi && this.tieneCarta(p)).length;
    this.totalPendientes = this.totalPSV - this.totalSi - this.totalCarta;
    this.totalSinCedula = this.formatosDisponibles ? this.productores.filter(p => !this.formato(p, 1)).length : 0;
  }

  /** Agrupa por productor al cargar; ante 404 se oculta la sección, ante otro error conserva lo cargado y avisa */
  cargarFormatos(): void {
    this.errorCargaFormatos = false;
    this._documentosService.SuspensionSembrandoVida(this.data.iCveComunidad)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          if (!res.status) {
            this.errorCargaFormatos = true;
            this._utilidadService.mostrarAlerta(res.msg || 'No se pudieron actualizar los formatos de suspensión.', 'Advertencia');
          } else {
            const mapa = new Map<number, Map<number, REDABISembrandoVidaDocumentoSuspensionDTO>>();
            for (const d of (res.value as REDABISembrandoVidaDocumentoSuspensionDTO[]) || []) {
              if (!mapa.has(d.iCveProductor)) mapa.set(d.iCveProductor, new Map());
              mapa.get(d.iCveProductor)!.set(d.iTipoDocumento, d);
            }
            this.formatosPorProductor = mapa;
            this.formatosDisponibles = true;
            this.errorCargaFormatos = false;
          }
          this.recalcularTotales();
        },
        error: (err) => {
          if (err?.status === 404) {
            this.formatosDisponibles = false;
            this.formatosPorProductor.clear();
            this.errorCargaFormatos = false;
          } else {
            // Error de red, 500, etc.: conservar lo cargado y ofrecer reintento
            this.errorCargaFormatos = true;
            this._utilidadService.mostrarAlerta('No se pudieron actualizar los formatos de suspensión por problema de conexión.', 'Advertencia');
          }
          this.recalcularTotales();
        }
      });
  }

  formato(p: REDABISembrandoVidaProductorDTO, tipo: number): REDABISembrandoVidaDocumentoSuspensionDTO | undefined {
    return this.formatosPorProductor.get(p.iCveProductor)?.get(tipo);
  }

  totalFormatos(p: REDABISembrandoVidaProductorDTO): number {
    return this.formatosPorProductor.get(p.iCveProductor)?.size || 0;
  }

  alternarFormatos(p: REDABISembrandoVidaProductorDTO): void {
    if (this.expandidos.has(p.iCveProductor)) {
      this.expandidos.delete(p.iCveProductor);
    } else {
      this.expandidos.clear();
      this.expandidos.add(p.iCveProductor);
    }
  }

  private llave(p: REDABISembrandoVidaProductorDTO, tipo: number): string {
    return `${p.iCveProductor}-${tipo}`;
  }

  ocupado(p: REDABISembrandoVidaProductorDTO, tipo: number): boolean {
    return this.subiendoFormato.has(this.llave(p, tipo));
  }

  avance(p: REDABISembrandoVidaProductorDTO, tipo: number): number {
    return this.progresoFormato.get(this.llave(p, tipo)) || 0;
  }

  seleccionarFormato(p: REDABISembrandoVidaProductorDTO, tipo: number, input: HTMLInputElement): void {
    if (!this.esTecnico || this.ocupado(p, tipo)) return;
    input.value = '';
    input.click();
  }

  alElegirFormato(p: REDABISembrandoVidaProductorDTO, f: FormatoSuspension, event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    input.value = '';
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!f.extensiones.includes(ext)) {
      this._utilidadService.mostrarAlerta(`${f.nombre}: formato no permitido. ${f.leyenda}.`, 'Error');
      return;
    }
    const limite = ext === 'pdf' ? MAX_PDF : MAX_IMAGEN;
    if (file.size > limite) {
      this._utilidadService.mostrarAlerta(`El archivo excede el máximo de ${ext === 'pdf' ? '50' : '10'} MB.`, 'Error');
      return;
    }
    const subir = () => this.subirFormato(p, f, file);
    if (this.formato(p, f.tipo)) {
      this._utilidadService.mostrarConfirmacion(`¿Reemplazar «${f.nombre}» de ${p.cNombreCompleto}?`, subir);
    } else {
      subir();
    }
  }

  private subirFormato(p: REDABISembrandoVidaProductorDTO, f: FormatoSuspension, file: File): void {
    const clave = this.llave(p, f.tipo);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('iCveProductor', p.iCveProductor.toString());
    formData.append('iTipoDocumento', f.tipo.toString());
    this.subiendoFormato.add(clave);
    this.progresoFormato.set(clave, 0);
    this._documentosService.SubirSuspensionSembrandoVida(formData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (ev) => {
          if (ev.type === HttpEventType.UploadProgress && ev.total) {
            this.progresoFormato.set(clave, Math.round(100 * ev.loaded / ev.total));
          } else if (ev.type === HttpEventType.Response) {
            this.terminarSubida(clave);
            const res = ev.body;
            if (res?.status) {
              this._utilidadService.mostrarAlerta(`${f.nombre} guardado`, 'Éxito');
              this.cargarFormatos();
            } else {
              this._utilidadService.mostrarAlerta(res?.msg || 'No se pudo subir el formato. Intenta de nuevo.', 'Error');
            }
          }
        },
        error: (err) => {
          this.terminarSubida(clave);
          this._utilidadService.mostrarAlerta(err?.error?.msg || 'No se pudo subir el formato. Intenta de nuevo.', 'Error');
        }
      });
  }

  private terminarSubida(clave: string): void {
    this.subiendoFormato.delete(clave);
    this.progresoFormato.delete(clave);
  }

  private static readonly ETIQUETAS_FORMATO: Record<number, string> = {
    1: 'Cedula',
    2: 'Resolucion',
    3: 'Citatorio',
    4: 'Instructivo'
  };

  descargarFormato(p: REDABISembrandoVidaProductorDTO, f: FormatoSuspension, d: REDABISembrandoVidaDocumentoSuspensionDTO): void {
    const curp = (p.cCURP || p.iCveProductor.toString()).trim().toUpperCase();
    const etiqueta = RedabiSembrandoVidaDialogComponent.ETIQUETAS_FORMATO[f.tipo] || 'Documento';
    const ext = (d.cNombreArchivo ? d.cNombreArchivo.split('.').pop() || 'pdf' : 'pdf').toLowerCase();
    const nombreDescarga = `${curp}_SV_${etiqueta}.${ext}`;

    this._documentosService.DescargarSuspensionSembrandoVida(d.iCveDocumentoSuspension)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (blob) => saveAs(blob, nombreDescarga),
        error: () => this._utilidadService.mostrarAlerta('No se pudo descargar el archivo', 'Error')
      });
  }

  eliminarFormato(p: REDABISembrandoVidaProductorDTO, f: FormatoSuspension, d: REDABISembrandoVidaDocumentoSuspensionDTO): void {
    if (!this.esTecnico) return;
    this._utilidadService.mostrarConfirmacion(`¿Eliminar «${f.nombre}» de ${p.cNombreCompleto}?`, () => {
      this._documentosService.EliminarSuspensionSembrandoVida(d.iCveDocumentoSuspension)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (res) => {
            if (res.status) {
              this.cargarFormatos();
            } else {
              this._utilidadService.mostrarAlerta(res.msg || 'No se pudo eliminar el formato', 'Error');
            }
          },
          error: (err) => this._utilidadService.mostrarAlerta(err?.error?.msg || 'No se pudo eliminar el formato', 'Error')
        });
    });
  }

  trackByProductor(index: number, p: REDABISembrandoVidaProductorDTO): number {
    return p.iCveProductor;
  }

  declararSi(p: REDABISembrandoVidaProductorDTO): void {
    if (!this.esTecnico || this.procesando.has(p.iCveProductor)) return;
    const aviso = this.tieneCarta(p)
      ? `${p.cNombreCompleto} tiene una carta de no pertenencia. Al declarar que SÍ es de Sembrando Vida la carta se desactivará. ¿Deseas continuar?`
      : `¿Confirmas que ${p.cNombreCompleto} SÍ es de Sembrando Vida?`;
    this._utilidadService.mostrarConfirmacion(aviso, () => {
      this.procesando.add(p.iCveProductor);
      this._comunidadesService.declararSi(p.iCveProductor)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (res) => {
            this.procesando.delete(p.iCveProductor);
            if (res.status) {
              this._utilidadService.mostrarAlerta('Declaración guardada', 'Éxito');
              this.huboCambios = true;
              this.recargarSilencioso();
            } else {
              this._utilidadService.mostrarAlerta(res.msg || 'No se pudo guardar la declaración', 'Error');
            }
          },
          error: (err) => {
            this.procesando.delete(p.iCveProductor);
            this._utilidadService.mostrarAlerta(err?.error?.msg || 'No se pudo guardar la declaración', 'Error');
          }
        });
    });
  }

  seleccionarCarta(p: REDABISembrandoVidaProductorDTO, input: HTMLInputElement): void {
    if (!this.esTecnico || this.procesando.has(p.iCveProductor)) return;
    input.value = '';
    input.click();
  }

  alElegirArchivo(p: REDABISembrandoVidaProductorDTO, event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    input.value = '';
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      this._utilidadService.mostrarAlerta('Solo se permiten archivos en formato PDF.', 'Error');
      return;
    }
    const aviso = p.bDeclaradoSi
      ? `${p.cNombreCompleto} está declarado como SÍ de Sembrando Vida. Al subir la carta de no pertenencia se quitará esa declaración. ¿Deseas continuar?`
      : `¿Subir la carta de no pertenencia de ${p.cNombreCompleto}?`;
    this._utilidadService.mostrarConfirmacion(aviso, () => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('iCveProductor', p.iCveProductor.toString());
      this.procesando.add(p.iCveProductor);
      this._documentosService.SubirCartaSembrandoVida(formData)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (res) => {
            this.procesando.delete(p.iCveProductor);
            if (res.status) {
              this._utilidadService.mostrarAlerta('Carta de Sembrando Vida subida', 'Éxito');
              this.huboCambios = true;
              this.recargarSilencioso();
            } else {
              this._utilidadService.mostrarAlerta(res.msg || 'No se pudo subir la carta', 'Error');
            }
          },
          error: (err) => {
            this.procesando.delete(p.iCveProductor);
            this._utilidadService.mostrarAlerta(err?.error?.msg || 'No se pudo subir la carta', 'Error');
          }
        });
    });
  }

  private recargarSilencioso(): void {
    this._comunidadesService.sembrandoVida(this.data.iCveComunidad)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          if (res.status) {
            this.productores = res.value || [];
            this.aplicarFiltro();
            this.recalcularTotales();
          }
        }
      });
  }

  cerrar(): void {
    if (this.subiendoFormato.size > 0) {
      this._utilidadService.mostrarConfirmacion(
        'Hay archivos subiéndose actualmente. Si cierras la ventana se cancelarán las subidas en curso. ¿Deseas cerrar de todas formas?',
        () => this.forzarCierre()
      );
      return;
    }
    this.forzarCierre();
  }

  private forzarCierre(): void {
    if (this.huboCambios) {
      this.dialogRef.close({ iProductoresPSV: this.totalPSV, iProductoresPSVPendientes: this.totalPendientes });
    } else {
      this.dialogRef.close(null);
    }
  }
}
