import { Component, Input, OnInit, OnChanges, SimpleChanges, OnDestroy } from '@angular/core';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';
import { MatDialog } from '@angular/material/dialog';
import { RedabiPdfViewerDialogComponent } from '../redabi-pdf-viewer-dialog/redabi-pdf-viewer-dialog.component';
import { EdicionRevision, RevisionService } from 'src/app/Services/revision.service';

@Component({
  selector: 'app-redabi-documentos-comunidad',
  templateUrl: './redabi-documentos-comunidad.component.html',
  styleUrls: ['./redabi-documentos-comunidad.component.css'],
  standalone: false
})
export class RedabiDocumentosComunidadComponent implements OnInit, OnChanges, OnDestroy {

  @Input() iCveComunidad: number = 0;
  @Input() claveComunidad: string = '';
  @Input() bExpedienteCompletoTecnico: boolean = false;
  
  tiposDocumento: any[] = [];
  documentosSubidos: any[] = [];
  loading: boolean = false;

  idTipoDocumentoSubiendo: number | null = null;
  mensajeSubida: string = '';
  private timerSubida: any = null;

  urlApi: string = environment.endpoint;

  constructor(
    private http: HttpClient,
    private utilidadService: UtilidadService,
    private dialog: MatDialog,
    private _revisionService: RevisionService
  ) { }

  // Primera revisión: Anexo V y Anexos VII bloqueados salvo lo observado (Revision/EdicionPermitida).
  edicionRevision: EdicionRevision = new EdicionRevision();

  ngOnInit(): void {
    this.cargarTiposDocumento();
    if (this.iCveComunidad > 0) {
      this.cargarDocumentosSubidos();
      this.cargarEdicionRevision();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['iCveComunidad'] && !changes['iCveComunidad'].isFirstChange() && changes['iCveComunidad'].currentValue > 0) {
      this.cargarDocumentosSubidos();
      this.cargarEdicionRevision();
    }
  }

  cargarEdicionRevision() {
    this._revisionService.EdicionPermitida(this.iCveComunidad).subscribe({
      next: (res) => { if (res && res.status) { this.edicionRevision = new EdicionRevision(res.value || []); } }
    });
  }

  bloqueadoRevision(idTipo: number): boolean {
    return this.edicionRevision.enRevision && !this.edicionRevision.puede('COMUNIDAD_DOC', this.iCveComunidad, idTipo);
  }

  ngOnDestroy(): void {
    if (this.timerSubida) {
      clearTimeout(this.timerSubida);
      this.timerSubida = null;
    }
  }

  cargarTiposDocumento() {
    this.http.get<any>(`${this.urlApi}Documentos/ListarTiposDocumentoComunidad`).subscribe({
      next: (resp) => {
        if (resp.status) {
          this.tiposDocumento = resp.value || [];
        }
      },
      error: () => this.utilidadService.mostrarAlerta('Error al cargar tipos de documento', 'error')
    });
  }

  cargarDocumentosSubidos() {
    this.loading = true;
    // console.log('[REDABI DEBUG] Cargando documentos y estatus para iCveComunidad:', this.iCveComunidad);

    // Cargar documentos subidos
    this.http.get<any>(`${this.urlApi}Documentos/ListarDocumentosComunidad/${this.iCveComunidad}`).subscribe({
      next: (resp) => {
        // console.log('[REDABI DEBUG] Respuesta ListarDocumentosComunidad:', resp);
        if (resp.status) {
          this.documentosSubidos = resp.value || [];
        } else {
          this.documentosSubidos = [];
        }
        this.loading = false;
      },
      error: (e) => {
        // console.error('[REDABI DEBUG] Error ListarDocumentosComunidad:', e);
        this.loading = false;
        this.documentosSubidos = [];
      }
    });

    // Consultar estatus real de expediente completo directo de la comunidad
    this.http.get<any>(`${this.urlApi}Comunidades/Detalle/${this.iCveComunidad}`).subscribe({
      next: (resp) => {
        // console.log('[REDABI DEBUG] Respuesta Comunidades/Detalle:', resp);
        if (resp.status && resp.value) {
          this.bExpedienteCompletoTecnico = !!resp.value.bExpedienteCompletoTecnico;
          // console.log('[REDABI DEBUG] Valor bExpedienteCompletoTecnico asignado:', this.bExpedienteCompletoTecnico);
        }
      },
      error: (e) => {
        // console.error('[REDABI DEBUG] Error Comunidades/Detalle:', e);
      }
    });
  }

  tieneDocumento(idTipo: number): any {
    if (!this.documentosSubidos || !Array.isArray(this.documentosSubidos)) {
      return null;
    }
    return this.documentosSubidos.find(d => d.iCveTipoDocumentoComunidad === idTipo);
  }

  onFileSelected(event: any, tipoDocumento: any) {
    if (this.iCveComunidad === 0) {
      this.utilidadService.mostrarAlerta('Debes guardar la comunidad primero antes de subir documentos', 'warning');
      return;
    }

    const file = event.target.files[0];
    if (file) {
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        this.utilidadService.mostrarAlerta('Solo se permiten archivos en formato PDF.', 'warning');
        event.target.value = '';
        return;
      }

      const maxSize = 10 * 1024 * 1024; // 10 MB
      if (file.size > maxSize) {
        this.utilidadService.mostrarAlerta('El archivo excede el límite de 10 MB permitido.', 'warning');
        event.target.value = '';
        return;
      }

      this.subirArchivo(file, tipoDocumento.iCveTipoDocumentoComunidad);
    }
  }

  subirArchivo(file: File, idTipoDocumentoComunidad: number) {
    const usuario = this.utilidadService.obtenerSesionUsuarioStorage();
    const iCveUsuario = usuario?.iCveUsuario;
    if (!iCveUsuario) {
      this.utilidadService.mostrarAlerta('No se pudo identificar al usuario en sesion. Vuelve a iniciar sesion.', 'warning');
      return;
    }

    this.loading = true;
    this.idTipoDocumentoSubiendo = idTipoDocumentoComunidad;
    this.mensajeSubida = 'Subiendo documento a Google Drive... Por favor, no cierre esta ventana.';

    if (this.timerSubida) clearTimeout(this.timerSubida);
    this.timerSubida = setTimeout(() => {
      if (this.loading) {
        this.mensajeSubida = 'Google Drive está sincronizando el archivo de forma segura... Por favor espere, no cierre la ventana.';
      }
    }, 3000);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('iCveComunidad', this.iCveComunidad.toString());
    formData.append('claveComunidad', this.claveComunidad);
    formData.append('iCveTipoDocumentoComunidad', idTipoDocumentoComunidad.toString());
    formData.append('iCveUsuarioRegistro', iCveUsuario.toString());

    this.http.post<any>(`${this.urlApi}Documentos/SubirDocumentoComunidad`, formData).subscribe({
      next: (resp) => {
        if (resp.status) {
          const validacion = resp.value?.validacionAutomatica;
          if (validacion && validacion.codigo && validacion.codigo.startsWith('ADVERTENCIA_')) {
            this.utilidadService.mostrarAlerta(validacion.mensaje || 'Documento subido. Requiere revisión manual por discrepancia en texto.', 'warning');
          } else {
            this.utilidadService.mostrarAlerta('Documento subido con éxito', 'exito');
          }
          this.cargarDocumentosSubidos();
        } else {
          this.utilidadService.mostrarAlerta(resp.msg, 'error');
        }
        this.finalizarSubida();
      },
      error: () => {
        this.finalizarSubida();
        this.utilidadService.mostrarAlerta('Error al subir el documento', 'error');
      }
    });
  }

  private finalizarSubida(): void {
    if (this.timerSubida) {
      clearTimeout(this.timerSubida);
      this.timerSubida = null;
    }
    this.idTipoDocumentoSubiendo = null;
    this.mensajeSubida = '';
    this.loading = false;
  }

  descargar(doc: any) {
    const extension = doc.cNombreOriginalArchivo.substring(doc.cNombreOriginalArchivo.lastIndexOf('.'));
    const nuevoNombre = `${this.claveComunidad}_${doc.cDescTipoDocumento}${extension}`;
    const url = `${this.urlApi}Documentos/DescargarDocumento/${doc.cGoogleDriveFileId}/${nuevoNombre}`;

    this.loading = true;
    this.http.get(url, { responseType: 'blob' }).subscribe({
      next: (blob: Blob) => {
        this.loading = false;
        const blobUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = nuevoNombre;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(blobUrl);
      },
      error: () => {
        this.loading = false;
        this.utilidadService.mostrarAlerta('Error al descargar el documento', 'error');
      }
    });
  }

  /** Abre el visor de PDF en un modal con iframe */
  verPDF(doc: any) {
    const url = `${this.urlApi}Documentos/DescargarDocumento/${doc.cGoogleDriveFileId}/${doc.cNombreOriginalArchivo}`;
    this.loading = true;
    this.http.get(url, { responseType: 'blob' }).subscribe({
      next: (blob: Blob) => {
        this.loading = false;
        const blobUrl = window.URL.createObjectURL(blob);
        const dialogRef = this.dialog.open(RedabiPdfViewerDialogComponent, {
          width: '90vw',
          maxWidth: '1100px',
          height: '90vh',
          panelClass: 'pdf-viewer-dialog',
          data: { pdfUrl: blobUrl, titulo: doc.cNombreOriginalArchivo }
        });
        dialogRef.afterClosed().subscribe(() => {
          window.URL.revokeObjectURL(blobUrl);
        });
      },
      error: () => {
        this.loading = false;
        this.utilidadService.mostrarAlerta('Error al cargar la vista previa del documento', 'error');
      }
    });
  }

  /** Descarga todos los documentos de la comunidad en un ZIP */
  descargarTodosZip() {
    if (this.documentosSubidos.length === 0) return;
    const url = `${this.urlApi}Documentos/DescargarZipComunidad/${this.iCveComunidad}`;
    const nombreZip = `Documentos_${this.claveComunidad || this.iCveComunidad}.zip`;

    this.loading = true;
    this.http.get(url, { responseType: 'blob' }).subscribe({
      next: (blob: Blob) => {
        this.loading = false;
        const blobUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = nombreZip;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(blobUrl);
      },
      error: () => {
        this.loading = false;
        this.utilidadService.mostrarAlerta('Error al descargar el archivo ZIP', 'error');
      }
    });
  }

  eliminar(doc: any) {
    const mensaje = '¿Desea eliminar este documento?\nEl archivo se borrará de Drive y del sistema.';
    this.utilidadService.mostrarConfirmacion(mensaje, () => {
      this.loading = true;
      this.http.delete<any>(`${this.urlApi}Documentos/EliminarDocumentoComunidad/${doc.iCveComunidadDocumento}/${doc.cGoogleDriveFileId}`).subscribe({
        next: (resp) => {
          if (resp.status) {
            this.utilidadService.mostrarAlerta('Documento eliminado', 'exito');
            this.cargarDocumentosSubidos();
          } else {
            this.utilidadService.mostrarAlerta('Error al eliminar', 'error');
          }
          this.loading = false;
        },
        error: () => {
          this.loading = false;
          this.utilidadService.mostrarAlerta('Error al eliminar el documento', 'error');
        }
      });
    });
  }

  esModificatorioAnexoV(tipo: any): boolean {
    if (!tipo) return false;
    return tipo.iCveTipoDocumentoComunidad === 10 || 
           tipo.cAbreviatura === 'MOD_ANX_V' || 
           tipo.bRequerido === false ||
           (typeof tipo.cDescTipoDocumento === 'string' && tipo.cDescTipoDocumento.toLowerCase().includes('modificatorio'));
  }

  bloqueadoCarga(tipo: any): boolean {
    if (this.loading) return true;
    if (this.esModificatorioAnexoV(tipo)) return false;
    return this.bExpedienteCompletoTecnico || this.bloqueadoRevision(tipo.iCveTipoDocumentoComunidad);
  }

  bloqueadoEliminar(tipo: any): boolean {
    if (this.loading) return true;
    if (this.esModificatorioAnexoV(tipo)) return false;
    return this.bExpedienteCompletoTecnico || this.bloqueadoRevision(tipo.iCveTipoDocumentoComunidad);
  }

  get tiposGenerales(): any[] {
    const tipos = (this.tiposDocumento || []).filter(t => 
      t.iCveTipoDocumentoComunidad === 3 || t.iCveTipoDocumentoComunidad === 5 ||
      t.cAbreviatura === 'F04-AICMC' || t.cAbreviatura === 'ANX_VII_M' ||
      this.esModificatorioAnexoV(t)
    );

    return tipos.sort((a: any, b: any) => {
      const getPeso = (t: any) => {
        if (t.iCveTipoDocumentoComunidad === 3 || t.cAbreviatura === 'F04-AICMC') return 1;
        if (this.esModificatorioAnexoV(t)) return 2;
        if (t.iCveTipoDocumentoComunidad === 5 || t.cAbreviatura === 'ANX_VII_M') return 3;
        return 4;
      };
      return getPeso(a) - getPeso(b);
    });
  }

  get tiposMilpateca(): any[] {
    return (this.tiposDocumento || []).filter(t => 
      t.cMotivoApoyo === 'MILPATECA' || 
      [5, 6].includes(t.iCveTipoDocumentoComunidad) || 
      ['ANX_VII_M', 'ANX_VIII_M'].includes(t.cAbreviatura)
    );
  }

  get tiposKit(): any[] {
    return (this.tiposDocumento || []).filter(t => 
      t.cMotivoApoyo === 'KIT' || 
      [7, 8].includes(t.iCveTipoDocumentoComunidad) || 
      ['ANX_XII_K', 'ANX_VIII_K'].includes(t.cAbreviatura)
    );
  }

  get conteoMilpatecaCargados(): number {
    return this.tiposMilpateca.filter(t => !!this.tieneDocumento(t.iCveTipoDocumentoComunidad)).length;
  }

  get conteoKitCargados(): number {
    return this.tiposKit.filter(t => !!this.tieneDocumento(t.iCveTipoDocumentoComunidad)).length;
  }

  get totalMotivosCargados(): number {
    return this.conteoMilpatecaCargados + this.conteoKitCargados;
  }

  marcarExpedienteCompleto() {
    if (this.documentosSubidos.length === 0) {
      this.utilidadService.mostrarAlerta('Debe subir al menos un documento antes de marcar como completa la documentación.', 'warning');
      return;
    }
    this.loading = true;
    this.http.put<any>(`${this.urlApi}Comunidades/MarcarExpedienteCompleto/${this.iCveComunidad}/true`, {}).subscribe({
      next: (resp) => {
        if (resp.status) {
          this.bExpedienteCompletoTecnico = true;
          this.utilidadService.mostrarAlerta('Documentación de la comunidad marcada como completa y guardada en Base de Datos.', 'exito');
        } else {
          this.utilidadService.mostrarAlerta('Error al guardar el estatus en la Base de Datos', 'error');
        }
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.utilidadService.mostrarAlerta('Error al comunicarse con el servidor', 'error');
      }
    });
  }
}
