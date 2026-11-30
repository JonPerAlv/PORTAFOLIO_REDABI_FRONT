import { Component, Input, OnInit, OnChanges, SimpleChanges, Output, EventEmitter, OnDestroy } from '@angular/core';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';
import { MatDialog } from '@angular/material/dialog';
import { RedabiPdfViewerDialogComponent } from '../redabi-pdf-viewer-dialog/redabi-pdf-viewer-dialog.component';
import { ProductorService } from 'src/app/Services/productor.service';
import { EdicionRevision, RevisionService } from 'src/app/Services/revision.service';
import {
  CredencialDeArchivo,
} from '../ine-lector/ine-lector.component';
import {
  compararConCurp,
  CoincidenciaProductor,
  esVencimientoDeducido,
} from '../ine-lector/ine-lectura.models';
import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import { saveAs } from 'file-saver';
import { DateTime } from 'luxon';
import Swal from 'sweetalert2';
import { DocumentosService, CartaSembrandoVidaDetalle } from 'src/app/Services/documentos.service';

@Component({
  selector: 'app-redabi-documentos-productor',
  templateUrl: './redabi-documentos-productor.component.html',
  styleUrls: ['./redabi-documentos-productor.component.css'],
  standalone: false
})
export class RedabiDocumentosProductorComponent implements OnInit, OnChanges, OnDestroy {

  @Input() iCveProductor: number = 0;
  @Input() curp: string = '';
  @Input() iCveComunidad: number = 0;
  @Input() listaParcelas: any[] = [];
  @Input() fechaIngresoPrograma: Date | null = null;
  @Input() numeroIdentificacion: string | null = null;
  @Input() domicilio: string | null = null;
  @Input() numeroDomicilio: string | null = null;
  @Input() codigoPostal: string | null = null;
  @Input() showAnexos: boolean = true;
  @Output() fechaSolicitudChange = new EventEmitter<Date | null>();
  @Output() fechaCartaChange = new EventEmitter<Date | null>();
  @Output() estadoSubiendoChange = new EventEmitter<boolean>();
  @Input() dFechaSolicitud: Date | null = null;
  @Input() dFechaCarta: Date | null = null;

  tiposDocumento: any[] = [];
  documentosSubidos: any[] = [];
  loading: boolean = false;
  loadingXVII: boolean = false;
  loadingXVIII: boolean = false;
  loadingII: boolean = false;
  loadingIII: boolean = false;

  idTipoDocumentoSubiendo: number | null = null;
  mensajeSubida: string = '';
  private timerSubida: any = null;

  urlApi: string = environment.endpoint;
  //dFechaSolicitud: Date | null = null;
  //dFechaCarta: Date | null = null;

  iFolioAnexo: number | null = null;
  cargandoFolio: boolean = false;

  // Carta Sembrando Vida (PSV)
  bEnListaPSV: boolean = false;
  cartaSV: CartaSembrandoVidaDetalle | null = null;
  cargandoCartaSV: boolean = false;
  subiendoCartaSV: boolean = false;
  esRolTecnico: boolean = false;

  // --- Lector de credencial INE ---------------------------------------------------
  /**
   * Tipo de documento al que se adjunta la credencial leida.
   *
   * 1 = "Identificación Oficial" (abreviatura 03_Identificacion), confirmado contra
   * dbo.REDABI_CatTipoDocumento el 2026-09-09. Se usa el id y no la descripcion porque el
   * id es la llave primaria y no cambia, mientras que el texto se puede reescribir.
   *
   * Aun asi el tipo se BUSCA en el catalogo que ya trae ListarTiposDocumento en vez de
   * darlo por hecho: si algun dia se desactiva, el bloque no se muestra y el resto de la
   * pantalla sigue funcionando igual.
   */
  private readonly idTipoIdentificacion = 1;
  tipoIdentificacion: any = null;

  /**
   * Oculta el lector de credencial INE de esta pantalla.
   *
   * No se borra el bloque: la lectura de uno en uno se retoma más adelante y el código que
   * la sostiene —`onCredencialIneLeida`, la comparación contra la CURP del productor y el
   * adjuntado— sigue entero y compilando. Poner esto en `true` la devuelve tal cual estaba.
   *
   * Mientras tanto, el reparto de identificaciones se hace por lotes desde la sección 7 del
   * registro de comunidad.
   */
  mostrarLectorIne = false;

  credencialIne: CredencialDeArchivo | null = null;
  coincidenciaIne: CoincidenciaProductor = 'sin-clave';
  vencimientoIneEstimado: boolean = false;

  constructor(
    private http: HttpClient,
    private utilidadService: UtilidadService,
    private dialog: MatDialog,
    private _productorService: ProductorService,
    private _revisionService: RevisionService,
    private _documentosService: DocumentosService
  ) { }

  // Primera revisión: INE, CURP y comprobante de presidente y tesorero bloqueados salvo lo observado.
  edicionRevision: EdicionRevision = new EdicionRevision();

  ngOnInit(): void {
    const usuario = this.utilidadService.obtenerSesionUsuarioStorage();
    this.esRolTecnico = usuario ? Number(usuario.iCveRol) === 1 : false;

    this.cargarTiposDocumento();
    if (this.iCveProductor > 0) {
      this.cargarDocumentosSubidos();
      this.cargarFolioAnexo();
      this.cargarCartaSembrandoVida();
    }
    this.cargarEdicionRevision();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['iCveProductor'] && !changes['iCveProductor'].isFirstChange() && this.iCveProductor > 0) {
      this.cargarDocumentosSubidos();
      this.cargarFolioAnexo();
      this.cargarCartaSembrandoVida();
    }
    if (changes['iCveComunidad'] && !changes['iCveComunidad'].isFirstChange()) {
      this.cargarEdicionRevision();
    }
  }

  cargarEdicionRevision() {
    if (!(this.iCveComunidad > 0)) return;
    this._revisionService.EdicionPermitida(this.iCveComunidad).subscribe({
      next: (res) => { if (res && res.status) { this.edicionRevision = new EdicionRevision(res.value || []); } }
    });
  }

  bloqueadoRevision(idTipo: number): boolean {
    return this.edicionRevision.enRevision && !this.edicionRevision.puede('PRODUCTOR_DOC', this.iCveProductor, idTipo);
  }

  ngOnDestroy(): void {
    if (this.timerSubida) {
      clearTimeout(this.timerSubida);
      this.timerSubida = null;
    }
  }

  iCveRol: number = 0;
  bExpedienteCompletoTecnico: boolean = false;

  cargarFolioAnexo() {
    this.cargandoFolio = true;
    const usuario = this.utilidadService.obtenerSesionUsuarioStorage();
    this.iCveRol = usuario.iCveRol || 0;

    this.http.get<any>(`${this.urlApi}Productor/ObtenerPorId/${this.iCveProductor}`).subscribe({
      next: (resp) => {
        if (resp.status && resp.value) {
          this.productorObj = resp.value;
          this.iFolioAnexo = resp.value.iFolioAnexo;
          this.bExpedienteCompletoTecnico = resp.value.bExpedienteCompletoTecnico || false;
        }
        this.cargandoFolio = false;
      },
      error: () => {
        this.cargandoFolio = false;
      }
    });
  }

  generarFolio() {
    this.cargandoFolio = true;
    this._productorService.generarFolioAnexo(this.iCveProductor).subscribe({
      next: (resp) => {
        if (resp.status) {
          this.iFolioAnexo = resp.value;
          this.utilidadService.mostrarAlerta('Folio de Anexo generado con éxito', 'exito');
        } else {
          this.utilidadService.mostrarAlerta(resp.msg, 'error');
        }
        this.cargandoFolio = false;
      },
      error: () => {
        this.cargandoFolio = false;
        this.utilidadService.mostrarAlerta('Error al generar folio', 'error');
      }
    });
  }

  productorObj: any = null;

  esProductorDatosCompletos(p: any): boolean {
    if (!p) return false;
    if (p.bDatosVerificados === true || p.bDatosVerificados === 1) return true;

    const tieneCurpValida = p.cCURP && p.cCURP.trim().length === 18;
    const tieneNombre = p.cNombre && p.cNombre.trim() !== '';
    const tienePrimerApellido = p.cPrimerApellido && p.cPrimerApellido.trim() !== '';
    const tieneTelefono = p.cTelefonoMovil && p.cTelefonoMovil.trim().length === 10;
    const tieneUbicacion = !!(p.cMunicipio || p.iCveMunicipio) && !!p.cLocalidad;

    return !!(tieneCurpValida && tieneNombre && tienePrimerApellido && tieneTelefono && tieneUbicacion);
  }


  descargarAnexoXVIII() {
    const faltantes: string[] = [];
    if (this.fechaIngresoPrograma) {
      if (this.dFechaCarta) {
        if (this.dFechaCarta > this.fechaIngresoPrograma) {
          faltantes.push('Fecha de Carta no puede ser mayor a Fecha de Ingreso al Programa');
        }
      }
      else {
        faltantes.push('Fecha de Carta');
      }
    }
    else {
      faltantes.push('Fecha de Ingreso al Programa');
    }


    if (faltantes.length > 0) {
      const itemsHtml = faltantes.map(f => `<li style="margin-bottom:6px;">${f}</li>`).join('');
      Swal.fire({
        title: 'Campos incompletos ',
        html: `<div style="text-align:left; font-size:14px; color:#333;">
                    <p>Para generar el Anexo XVIII debes llenar y guardar los siguientes campos correctamente:</p>                    
                    <ul style="color:#9b2247; font-weight:600; padding-left:20px; max-height: 250px; overflow-y: auto;">
                      ${itemsHtml}
                    </ul>
                  </div>`,
        icon: 'warning',
        confirmButtonText: 'Entendido',
        confirmButtonColor: '#611323'
      });

    }
    else {

      this.loadingXVIII = true;
      this.http.get<any>(`${this.urlApi}Comunidades/DescargarAnexoXVIII/${this.iCveProductor}`)
        .subscribe({
          next: (resp: any) => {
            if (resp.status && resp.value && resp.value.fileContents) {
              // El contenido del PDF viene en base64 en resp.value.fileContents
              const byteCharacters = atob(resp.value.fileContents);
              const byteNumbers = new Array(byteCharacters.length);
              for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
              }
              const byteArray = new Uint8Array(byteNumbers);
              const blob = new Blob([byteArray], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });

              const fileName = `Carta_Compromiso_AnexoXVIII_${this.curp || this.iCveProductor}.docx`;
              saveAs(blob, fileName);
            } else {
              this.utilidadService.mostrarAlerta(resp.msg || 'No se pudo generar la constancia.', 'error');
            }
            this.loadingXVIII = false;
          },
          error: (err) => {
            console.error(err);
            this.loadingXVIII = false;
            this.utilidadService.mostrarAlerta('Error de comunicación al descargar el anexo.', 'error');

          }
        });

    }

  }

  descargarAnexoXVII() {
    const validaIdentificacionRg = (/^\d{13}$/);
    const validaCodigoPostalRg = (/^\d{5}$/);
    const faltantes: string[] = [];
    if (this.fechaIngresoPrograma) {
      if (this.dFechaSolicitud) {
        if (this.dFechaSolicitud > this.fechaIngresoPrograma) {
          faltantes.push('Fecha de Solicitud no puede ser mayor a Fecha de Ingreso al Programa');
        }
      }
      else {
        faltantes.push('Fecha de Solicitud');
      }
    }
    else {
      faltantes.push('Fecha de Ingreso al Programa');
    }
    if (this.numeroIdentificacion === null || this.numeroIdentificacion.trim() === '') {
      faltantes.push('Número de Identificación');
    }
    else if (!validaIdentificacionRg.test(this.numeroIdentificacion.trim())) {
      faltantes.push('Número de Identificación debe ser de 13 dígitos');
    }
    if (this.domicilio === null || this.domicilio.trim() === '') {
      faltantes.push('Domicilio');
    }

    if (this.numeroDomicilio === null || this.numeroDomicilio.trim() === '') {
      faltantes.push('Número de Domicilio');
    }

    if (this.codigoPostal === null || this.codigoPostal.toString().trim() === '') {
      faltantes.push('Código Postal');
    }
    else if (!validaCodigoPostalRg.test(this.codigoPostal.toString().trim())) {
      faltantes.push('Código Postal debe ser de 5 dígitos');
    }

    if (faltantes.length > 0) {
      const itemsHtml = faltantes.map(f => `<li style="margin-bottom:6px;">${f}</li>`).join('');
      Swal.fire({
        title: 'Campos incompletos ',
        html: `<div style="text-align:left; font-size:14px; color:#333;">
                    <p>Para generar el Anexo XVII debes llenar y guardar los siguientes campos correctamente:</p>                    
                    <ul style="color:#9b2247; font-weight:600; padding-left:20px; max-height: 250px; overflow-y: auto;">
                      ${itemsHtml}
                    </ul>
                  </div>`,
        icon: 'warning',
        confirmButtonText: 'Entendido',
        confirmButtonColor: '#611323'
      });

    }
    else {
      this.loadingXVII = true;
      
      this.http.get<any>(`${this.urlApi}Comunidades/DescargarAnexoXVII/${this.iCveProductor}`)
        .subscribe({
          next: (resp: any) => {
            if (resp.status && resp.value && resp.value.fileContents) {
              // El contenido del PDF viene en base64 en resp.value.fileContents
              const byteCharacters = atob(resp.value.fileContents);
              const byteNumbers = new Array(byteCharacters.length);
              for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
              }
              const byteArray = new Uint8Array(byteNumbers);
              const blob = new Blob([byteArray], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });

              const fileName = `Solicitud_AnexoXVII_${this.curp || this.iCveProductor}.docx`;
              saveAs(blob, fileName);
            } else {
              this.utilidadService.mostrarAlerta(resp.msg || 'No se pudo generar la constancia.', 'error');
            }
            this.loadingXVII = false;
          },
          error: (err) => {
            console.error(err);
            this.loadingXVII = false;
            this.utilidadService.mostrarAlerta('Error de comunicación al descargar el anexo.', 'error');

          }
        });
    }



  }


  descargarAnexo() {
    if (this.productorObj && !this.esProductorDatosCompletos(this.productorObj)) {
      this.utilidadService.mostrarAlerta('No se puede descargar la Constancia (Anexo IV) porque los datos obligatorios del productor están incompletos.', 'warning');
      return;
    }
    this.loading = true;
    this.http.get(`${this.urlApi}Productor/DescargarConstanciaProductor/${this.iCveProductor}`, {
      responseType: 'blob',
      observe: 'response'
    }).subscribe({
      next: async (res: any) => {
        try {
          const contentType = res.headers?.get('content-type') || res.body?.type || '';
          if (contentType.includes('application/json')) {
            const text = await res.body.text();
            const json = JSON.parse(text);
            if (json.status && json.value && json.value.fileContents) {
              const byteCharacters = atob(json.value.fileContents);
              const byteNumbers = new Array(byteCharacters.length);
              for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
              }
              const byteArray = new Uint8Array(byteNumbers);
              const blob = new Blob([byteArray], { type: 'application/pdf' });
              const fileName = `Anexo_${this.curp || this.iCveProductor}.pdf`;
              saveAs(blob, fileName);
            } else {
              this.utilidadService.mostrarAlerta(json.msg || 'No se pudo generar la constancia.', 'error');
            }
          } else {
            const fileName = `Anexo_${this.curp || this.iCveProductor}.pdf`;
            saveAs(res.body, fileName);
          }
        } catch (e) {
          console.error(e);
          this.utilidadService.mostrarAlerta('Error al procesar el archivo recibido.', 'error');
        }
        this.loading = false;
      },
      error: async (err: any) => {
        console.error(err);
        this.loading = false;
        let mensaje = 'Error de comunicación al descargar el anexo.';
        if (err.error instanceof Blob) {
          try {
            const txt = await err.error.text();
            const json = JSON.parse(txt);
            mensaje = json.msg || json.message || mensaje;
          } catch {
            // No es JSON legible
          }
        } else if (err.error?.msg) {
          mensaje = err.error.msg;
        } else if (err.status === 401) {
          mensaje = 'Su sesión ha expirado. Por favor, vuelva a iniciar sesión.';
        } else if (err.status === 403) {
          mensaje = 'Acceso denegado: el productor no pertenece a su asignación territorial.';
        } else if (err.status === 404) {
          mensaje = 'Productor no encontrado.';
        }
        this.utilidadService.mostrarAlerta(mensaje, 'error');
      }
    });
  }

  formatearFolio(folio: number | null): string {
    if (folio === null || folio === undefined) return '';
    return folio.toString().padStart(7, '0');
  }

  cargarTiposDocumento() {
    this.http.get<any>(`${this.urlApi}Documentos/ListarTiposDocumento`).subscribe({
      next: (resp) => {
        if (resp.status) {
          this.tiposDocumento = resp.value || [];
          this.tipoIdentificacion = this.buscarTipoIdentificacion(this.tiposDocumento);
        }
      },
      error: () => this.utilidadService.mostrarAlerta('Error al cargar tipos de documento', 'error')
    });
  }

  cargarDocumentosSubidos() {
    this.loading = true;
    this.http.get<any>(`${this.urlApi}Documentos/ListarDocumentosProductor/${this.iCveProductor}`).subscribe({
      next: (resp) => {
        if (resp.status) {
          this.documentosSubidos = resp.value || [];
        } else {
          this.documentosSubidos = [];
        }
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.documentosSubidos = [];
        this.utilidadService.mostrarAlerta('Error al cargar documentos del productor', 'error');
      }
    });
  }

  tieneDocumento(idTipo: number): any {
    if (!this.documentosSubidos || !Array.isArray(this.documentosSubidos)) {
      return null;
    }
    return this.documentosSubidos.find(d => d.iCveTipoDocumento === idTipo);
  }

  onFileSelected(event: any, tipoDocumento: any) {
    if (this.iCveProductor === 0) {
      this.utilidadService.mostrarAlerta('Debes guardar el productor primero antes de subir documentos', 'warning');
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

      this.subirArchivo(file, tipoDocumento.iCveTipoDocumento);
    }
  }

  subirArchivo(file: File, idTipoDocumento: number) {
    const usuario = this.utilidadService.obtenerSesionUsuarioStorage();
    const iCveUsuario = usuario?.iCveUsuario;
    if (!iCveUsuario) {
      this.utilidadService.mostrarAlerta('No se pudo identificar al usuario en sesion. Vuelve a iniciar sesion.', 'warning');
      return;
    }

    this.loading = true;
    this.idTipoDocumentoSubiendo = idTipoDocumento;
    this.mensajeSubida = 'Subiendo documento a Google Drive... Por favor, no cierre esta ventana.';
    this.estadoSubiendoChange.emit(true);

    if (this.timerSubida) clearTimeout(this.timerSubida);
    this.timerSubida = setTimeout(() => {
      if (this.loading) {
        this.mensajeSubida = 'Google Drive está sincronizando el archivo de forma segura... Por favor espere, no cierre la ventana.';
      }
    }, 3000);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('iCveProductor', this.iCveProductor.toString());
    formData.append('curp', this.curp);
    formData.append('iCveTipoDocumento', idTipoDocumento.toString());
    formData.append('iCveUsuarioRegistro', iCveUsuario.toString());

    this.http.post<any>(`${this.urlApi}Documentos/SubirDocumento`, formData).subscribe({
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
    this.estadoSubiendoChange.emit(false);
  }


  // --- Lector de credencial INE -----------------------------------------------------

  /** Localiza el tipo de identificacion en el catalogo. Null apaga el bloque del lector. */
  private buscarTipoIdentificacion(tipos: any[]): any {
    return tipos.find((t) => t.iCveTipoDocumento === this.idTipoIdentificacion) || null;
  }

  /**
   * Llega una credencial leida. NO se sube nada todavia: primero se contrasta contra la
   * CURP del productor que esta abierto y se muestra el resultado, porque adjuntar la
   * identificacion de otra persona al expediente es un error caro de encontrar despues.
   */
  onCredencialIneLeida(evento: CredencialDeArchivo): void {
    this.credencialIne = evento;
    this.coincidenciaIne = compararConCurp(
      evento.credencial.campos.claveVinculacion.valor,
      this.curp
    );
    this.vencimientoIneEstimado = esVencimientoDeducido(evento.credencial.campos.fechaVencimiento);
  }

  descartarCredencialIne(): void {
    this.credencialIne = null;
    this.coincidenciaIne = 'sin-clave';
    this.vencimientoIneEstimado = false;
  }

  /** Adjunta al expediente el mismo PDF que se leyo, como tipo identificacion. */
  adjuntarIdentificacionIne(): void {
    if (!this.credencialIne || !this.tipoIdentificacion) return;

    if (this.coincidenciaIne === 'no-coincide') {
      this.utilidadService.mostrarAlerta(
        'La credencial no corresponde a este productor: la fecha de nacimiento o el sexo no coinciden con su CURP.',
        'warning'
      );
      return;
    }

    // subirArchivo ya gestiona `loading` y recarga la lista al terminar; aqui solo se
    // limpia el panel de lectura para que no quede una credencial ya archivada en pantalla.
    this.subirArchivo(this.credencialIne.archivo, this.tipoIdentificacion.iCveTipoDocumento);
    this.descartarCredencialIne();
  }

  descargar(doc: any) {
    const extension = doc.cNombreOriginalArchivo.substring(doc.cNombreOriginalArchivo.lastIndexOf('.'));
    const nuevoNombre = `${this.curp}_${doc.iCveTipoDocumento}${extension}`;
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

  /** Abre el visor de PDF en un modal con iframe usando la URL de descarga del backend */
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

  /** Descarga todos los documentos del productor en un ZIP */
  descargarTodosZip() {
    if (this.documentosSubidos.length === 0) return;
    const url = `${this.urlApi}Documentos/DescargarZipProductor/${this.iCveProductor}`;
    const nombreZip = `Documentos_${this.curp || this.iCveProductor}.zip`;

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
      this.http.delete<any>(`${this.urlApi}Documentos/EliminarDocumento/${doc.iCveProductorDocumento}/${doc.cGoogleDriveFileId}`).subscribe({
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

  marcarCompleto(bCompleto: boolean) {
    this.loading = true;
    this._productorService.marcarExpedienteCompleto(this.iCveProductor, bCompleto).subscribe({
      next: (resp) => {
        if (resp.status) {
          this.bExpedienteCompletoTecnico = bCompleto;
          this.utilidadService.mostrarAlerta(
            bCompleto ? 'El expediente ha sido marcado como completo y bloqueado.' : 'El expediente ha sido desbloqueado.',
            'exito'
          );
        } else {
          this.utilidadService.mostrarAlerta(resp.msg, 'error');
        }
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.utilidadService.mostrarAlerta('Error al cambiar el estatus del expediente.', 'error');
      }
    });
  }

  onFechaSolicitudChange(fecha: Date | null) {
    this.dFechaSolicitud = fecha;
    this.fechaSolicitudChange.emit(fecha);
  }

  onFechaCartaChange(fecha: Date | null) {
    this.dFechaCarta = fecha;
    this.fechaCartaChange.emit(fecha);
  }

  descargarAnexoII() {
    if (!this.iCveComunidad || this.iCveComunidad <= 0) {
      this.utilidadService.mostrarAlerta('No se identificó la comunidad asociada para generar el Anexo II.', 'warning');
      return;
    }
    this.loadingII = true;
    this.http.get(`${this.urlApi}Comunidades/DescargarAnexoII/${this.iCveComunidad}`, { responseType: 'blob' }).subscribe({
      next: (blob: Blob) => {
        saveAs(blob, `Croquis_Delimitacion_AnexoII_${this.curp || this.iCveProductor}.docx`);
        this.utilidadService.mostrarAlerta('Anexo II descargado con éxito.', 'exito');
        this.loadingII = false;
      },
      error: () => {
        this.loadingII = false;
        this.utilidadService.mostrarAlerta('Error al descargar Anexo II.', 'error');
      }
    });
  }

  descargarAnexoIII(parcelaId?: number) {
    let pId = parcelaId;
    if (!pId && this.listaParcelas && this.listaParcelas.length > 0) {
      const p = this.listaParcelas.find(x => x.iCveParcela > 0);
      if (p) pId = p.iCveParcela;
    }
    if (!pId || pId <= 0) {
      if (this.iCveProductor > 0) {
        this.loadingIII = true;
        this.http.get<any>(`${this.urlApi}Parcelas/ListarParcelasPorProductor/${this.iCveProductor}`).subscribe({
          next: (res) => {
            const list = res?.value || res || [];
            if (Array.isArray(list) && list.length > 0 && list[0].iCveParcela > 0) {
              this.loadingIII = false;
              this.descargarAnexoIII(list[0].iCveParcela);
            } else {
              this.loadingIII = false;
              this.utilidadService.mostrarAlerta('Debe registrar y guardar al menos una parcela con clave válida para generar el Anexo III.', 'warning');
            }
          },
          error: () => {
            this.loadingIII = false;
            this.utilidadService.mostrarAlerta('Debe registrar y guardar al menos una parcela con clave válida para generar el Anexo III.', 'warning');
          }
        });
        return;
      }
      this.utilidadService.mostrarAlerta('Debe registrar y guardar al menos una parcela con clave válida para generar el Anexo III.', 'warning');
      return;
    }
    this.loadingIII = true;
    this.http.get(`${this.urlApi}Comunidades/GenerarValidacionTerritorialParcelaAnexoIIIPdf/${pId}`, { responseType: 'blob' }).subscribe({
      next: (blob: Blob) => {
        saveAs(blob, `Validacion_Territorial_Parcela_AnexoIII_${this.curp || this.iCveProductor}.docx`);
        this.utilidadService.mostrarAlerta('Anexo III descargado con éxito.', 'exito');
        this.loadingIII = false;
      },
      error: () => {
        this.loadingIII = false;
        this.utilidadService.mostrarAlerta('Error al generar Anexo III.', 'error');
      }
    });
  }

  obtenerEstadoDocumento(tipoId: number): { texto: string, clase: string, color: string, bg: string, motivo?: string } {
    if (this.idTipoDocumentoSubiendo === tipoId) {
      return { texto: 'Guardando...', clase: 'badge-estado-guardando', color: '#1e293b', bg: '#fef08a' };
    }
    const doc = this.tieneDocumento(tipoId);
    if (!doc) {
      return { texto: 'Faltante', clase: 'badge-estado-incompleto', color: '#64748b', bg: '#f1f5f9' };
    }
    if (doc.bValidadoEstatal === false || doc.bValidadoNC === false) {
      const motivo = doc.cObservacionesValidacionEstatal || doc.cObservacionesValidacionNC || 'Documento con observaciones';
      return { texto: 'Observado', clase: 'badge-estado-observado', color: '#dc2626', bg: '#fee2e2', motivo };
    }
    if (doc.bCorregido || doc.bEnRevision) {
      return { texto: 'Corregido en revisión', clase: 'badge-estado-corregido', color: '#ea8a2e', bg: '#ffedd5' };
    }
    if (doc.bValidadoEstatal === true && (doc.bValidadoNC === true || doc.bValidadoNC === null)) {
      return { texto: 'Validado', clase: 'badge-estado-completo', color: '#1e7a46', bg: '#dcfce7' };
    }
    return { texto: 'Cargado en revisión', clase: 'badge-estado-revision', color: '#2563eb', bg: '#dbeafe' };
  }

  cargarCartaSembrandoVida(): void {
    if (!this.iCveProductor) return;
    this.cargandoCartaSV = true;
    this._documentosService.CartaSembrandoVida(this.iCveProductor).subscribe({
      next: (resp) => {
        this.cargandoCartaSV = false;
        if (resp.status && resp.value) {
          this.bEnListaPSV = !!resp.value.bEnLista;
          this.cartaSV = resp.value.carta || null;
        } else {
          this.bEnListaPSV = false;
          this.cartaSV = null;
        }
      },
      error: () => {
        this.cargandoCartaSV = false;
        this.bEnListaPSV = false;
        this.cartaSV = null;
      }
    });
  }

  onFileSelectedCartaSV(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      this.utilidadService.mostrarAlerta('Solo se permiten archivos en formato PDF.', 'error');
      input.value = '';
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    formData.append('iCveProductor', this.iCveProductor.toString());

    this.subiendoCartaSV = true;
    this._documentosService.SubirCartaSembrandoVida(formData).subscribe({
      next: (resp) => {
        this.subiendoCartaSV = false;
        input.value = '';
        if (resp.status) {
          this.utilidadService.mostrarAlerta('Carta de Sembrando Vida subida exitosamente.', 'success');
          this.cargarCartaSembrandoVida();
        } else {
          this.utilidadService.mostrarAlerta(resp.msg || 'No se pudo subir la carta.', 'error');
        }
      },
      error: (err) => {
        this.subiendoCartaSV = false;
        input.value = '';
        const msg = err?.error?.msg || 'Error al subir la carta.';
        this.utilidadService.mostrarAlerta(msg, 'error');
      }
    });
  }

  descargarCartaSV(): void {
    if (!this.cartaSV?.cFileId) return;
    const url = `${this.urlApi}Documentos/DescargarDocumento/${this.cartaSV.cFileId}/${encodeURIComponent(this.cartaSV.cNombreArchivo || 'Carta_Sembrando_Vida.pdf')}`;
    window.open(url, '_blank');
  }

  eliminarCartaSV(): void {
    if (!this.cartaSV?.iCveCartaFirmada) return;
    this.utilidadService.mostrarConfirmacion(
      '¿Estás seguro de eliminar la carta de Sembrando Vida?',
      () => {
        this._documentosService.EliminarCartaSembrandoVida(this.cartaSV!.iCveCartaFirmada).subscribe({
          next: (resp) => {
            if (resp.status) {
              this.utilidadService.mostrarAlerta('Carta de Sembrando Vida eliminada.', 'success');
              this.cargarCartaSembrandoVida();
            } else {
              this.utilidadService.mostrarAlerta(resp.msg || 'No se pudo eliminar la carta.', 'error');
            }
          },
          error: (err) => {
            const msg = err?.error?.msg || 'Error al eliminar la carta.';
            this.utilidadService.mostrarAlerta(msg, 'error');
          }
        });
      }
    );
  }
}
