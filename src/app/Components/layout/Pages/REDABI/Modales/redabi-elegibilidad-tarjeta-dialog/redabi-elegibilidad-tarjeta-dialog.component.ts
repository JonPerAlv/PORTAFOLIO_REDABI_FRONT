import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { HttpClient } from '@angular/common/http';
import { ComunidadesService } from 'src/app/Services/comunidades.service';
import { ProductorService } from 'src/app/Services/productor.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { RedabiProductorDialogComponent } from '../../redabi-productor-dialog/redabi-productor-dialog.component';
import { RedabiPdfViewerDialogComponent } from '../../redabi-pdf-viewer-dialog/redabi-pdf-viewer-dialog.component';
import { Router } from '@angular/router';
import { EdicionRevision, RevisionService } from 'src/app/Services/revision.service';
import { environment } from 'src/environments/environment';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-redabi-elegibilidad-tarjeta-dialog',
  templateUrl: './redabi-elegibilidad-tarjeta-dialog.component.html',
  styleUrls: ['./redabi-elegibilidad-tarjeta-dialog.component.css'],
  standalone: false
})
export class RedabiElegibilidadTarjetaDialogComponent implements OnInit {

  elegibilidad: any = null;
  cargando: boolean = false;
  guardandoPresidente: boolean = false;
  guardandoTesorero: boolean = false;
  subiendoDoc: string | null = null;

  // Estado de revisión de expediente
  infoRevision: any = null;
  iCveExpedienteRevision: number = 0;
  cEtapaRevision: string = '';
  bPuedeRetirar: boolean = false;
  cargandoRevision: boolean = false;
  enviandoRevision: boolean = false;
  retirandoRevision: boolean = false;
  idUsuario: number = 0;
  esTecnico: boolean = false;
  // Qué se puede editar con la comunidad en revisión (lo observado se abre); mismo criterio que el back.
  edicionRevision: EdicionRevision = new EdicionRevision();
  private urlApi: string = environment.endpoint;

  // Documentos cargados para visualización directa
  docsComunidad: any[] = [];
  docsPresi: any[] = [];
  docsTeso: any[] = [];

  // Formulario Presidente
  formPresi: FormGroup;
  // Formulario Tesorero
  formTeso: FormGroup;

  // Lista de productores disponibles en la comunidad
  listaProductores: any[] = [];

  // Filtros de tabla de productores SADER
  filtroEstadoProductores: 'todos' | 'cumplen' | 'pendientes' = 'todos';
  filtroTextoProductores: string = '';
  tabSeleccionado: number = 0;

  constructor(
    private dialogRef: MatDialogRef<RedabiElegibilidadTarjetaDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private fb: FormBuilder,
    private dialog: MatDialog,
    private http: HttpClient,
    private _comunidadesService: ComunidadesService,
    private _productorService: ProductorService,
    private _utilidadService: UtilidadService,
    private router: Router,
    private _revisionService: RevisionService
  ) {
    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    this.idUsuario = usuario ? Number(usuario.iCveUsuario || 0) : 0;
    this.esTecnico = usuario ? Number(usuario.iCveRol) === 1 : false;
    this.listaProductores = data?.listaProductores || [];

    this.formPresi = this.fb.group({
      iCveProductor: [null, Validators.required],
      cNombre: ['', Validators.required],
      cPrimerApellido: ['', Validators.required],
      cSegundoApellido: [''],
      cTelefonoMovil: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
      cEmail: ['', [Validators.required, Validators.email]],
      cDomicilio: ['', [Validators.required, Validators.minLength(3)]],
      cNumero: ['', Validators.required],
      iCP: [null, [Validators.required, Validators.pattern(/^\d{5}$/)]]
    });

    this.formTeso = this.fb.group({
      iCveProductor: [null, Validators.required],
      cNombre: ['', Validators.required],
      cPrimerApellido: ['', Validators.required],
      cSegundoApellido: [''],
      cTelefonoMovil: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
      cEmail: ['', [Validators.required, Validators.email]],
      cDomicilio: ['', [Validators.required, Validators.minLength(3)]],
      cNumero: ['', Validators.required],
      iCP: [null, [Validators.required, Validators.pattern(/^\d{5}$/)]]
    });
  }

  ngOnInit(): void {
    if (this.data?.pestañaInicial !== undefined && this.data?.pestañaInicial !== null) {
      this.tabSeleccionado = Number(this.data.pestañaInicial);
    }
    this.cargarAuditoria();
    this.consultarRevision();

    // Cargar productores de la comunidad si no se enviaron en memoria
    if ((!this.listaProductores || this.listaProductores.length === 0) && this.data?.iCveComunidad) {
      this._productorService.lista(undefined, this.data.iCveComunidad).subscribe(res => {
        if (res && res.status && res.value) {
          this.listaProductores = res.value;
        }
      });
    }

    // Cuando se cambie de productor en los selects, cargar sus datos correspondientes
    this.formPresi.get('iCveProductor')?.valueChanges.subscribe(id => {
      if (id && id > 0) {
        this.cargarDatosProductor(id, 'PRESIDENTE');
        this.cargarDocsTitular('PRESIDENTE', id);
      }
    });

    this.formTeso.get('iCveProductor')?.valueChanges.subscribe(id => {
      if (id && id > 0) {
        this.cargarDatosProductor(id, 'TESORERO');
        this.cargarDocsTitular('TESORERO', id);
      }
    });
  }

  cargarAuditoria(mostrarMensajeExito: boolean = false): void {
    if (!this.data?.iCveComunidad) return;
    this.cargando = true;
    this._comunidadesService.validarElegibilidadTarjeta(this.data.iCveComunidad).subscribe({
      next: (res) => {
        this.cargando = false;
        if (res && res.status && res.value) {
          this.elegibilidad = res.value;

          // Cargar documentos de comunidad para visualización directa
          this.cargarDocsComunidad();

          // Sincronizar form de Presidente
          const presi = this.elegibilidad.presidente;
          if (presi && presi.iCveProductor) {
            this.formPresi.patchValue({
              iCveProductor: presi.iCveProductor,
              cTelefonoMovil: presi.cTelefonoMovil || '',
              cEmail: presi.cEmail || '',
              cDomicilio: presi.cDomicilio || '',
              cNumero: presi.cNumero || '',
              iCP: presi.iCP || null
            }, { emitEvent: false });
            this.cargarDatosProductor(presi.iCveProductor, 'PRESIDENTE', false);
            this.cargarDocsTitular('PRESIDENTE', presi.iCveProductor);
          }

          // Sincronizar form de Tesorero
          const teso = this.elegibilidad.tesorero;
          if (teso && teso.iCveProductor) {
            this.formTeso.patchValue({
              iCveProductor: teso.iCveProductor,
              cTelefonoMovil: teso.cTelefonoMovil || '',
              cEmail: teso.cEmail || '',
              cDomicilio: teso.cDomicilio || '',
              cNumero: teso.cNumero || '',
              iCP: teso.iCP || null
            }, { emitEvent: false });
            this.cargarDatosProductor(teso.iCveProductor, 'TESORERO', false);
            this.cargarDocsTitular('TESORERO', teso.iCveProductor);
          }

          if (mostrarMensajeExito) {
            this._utilidadService.mostrarAlerta('Auditoría actualizada con éxito.', 'exito');
          }
        } else {
          this.cargando = false;
          console.warn('Respuesta sin datos en auditoría:', res);
          this._utilidadService.mostrarAlerta(res?.msg || 'No se pudo obtener la auditoría de requisitos.', 'warning');
        }
      },
      error: (err) => {
        this.cargando = false;
        console.error('Error al consultar auditoría elegibilidad:', err);
        const mensaje = err?.error?.msg || err?.message || 'Error al consultar la auditoría de elegibilidad.';
        this._utilidadService.mostrarAlerta(mensaje, 'error');
      }
    });
  }

  cargarDocsComunidad(): void {
    if (!this.data?.iCveComunidad) return;
    this.http.get<any>(`${this.urlApi}Documentos/ListarDocumentosComunidad/${this.data.iCveComunidad}`).subscribe({
      next: (resp) => {
        if (resp && resp.status) {
          this.docsComunidad = resp.value || [];
        }
      }
    });
  }

  cargarDocsTitular(cargo: 'PRESIDENTE' | 'TESORERO', idProductor: number): void {
    if (!idProductor || idProductor <= 0) return;
    this.http.get<any>(`${this.urlApi}Documentos/ListarDocumentosProductor/${idProductor}`).subscribe({
      next: (resp) => {
        if (resp && resp.status) {
          if (cargo === 'PRESIDENTE') this.docsPresi = resp.value || [];
          else this.docsTeso = resp.value || [];
        }
      }
    });
  }

  getDocComunidad(tipo: number): any {
    return this.docsComunidad.find(d => d.iCveTipoDocumentoComunidad === tipo && d.bActivo !== false);
  }

  getDocTitular(cargo: 'PRESIDENTE' | 'TESORERO', tipo: number): any {
    const list = cargo === 'PRESIDENTE' ? this.docsPresi : this.docsTeso;
    return list.find(d => d.iCveTipoDocumento === tipo && d.bActivo !== false);
  }

  subirDocumentoComunidad(event: any, tipoDoc: number, nombreDoc: string): void {
    const file = event.target.files[0];
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      this._utilidadService.mostrarAlerta('Solo se permiten archivos en formato PDF.', 'warning');
      event.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this._utilidadService.mostrarAlerta('El archivo no puede exceder 10 MB.', 'warning');
      event.target.value = '';
      return;
    }

    this.subiendoDoc = `COMUNIDAD_${tipoDoc}`;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('iCveComunidad', this.data.iCveComunidad.toString());
    formData.append('claveComunidad', this.data.cClaveComunidad || '');
    formData.append('iCveTipoDocumentoComunidad', tipoDoc.toString());
    formData.append('iCveUsuarioRegistro', this.idUsuario.toString());

    this.http.post<any>(`${this.urlApi}Documentos/SubirDocumentoComunidad`, formData).subscribe({
      next: (resp) => {
        this.subiendoDoc = null;
        event.target.value = '';
        if (resp && resp.status) {
          this._utilidadService.mostrarAlerta(`${nombreDoc} subido con éxito`, 'exito');
          this.cargarAuditoria();
    this.consultarRevision();
        } else {
          this._utilidadService.mostrarAlerta(resp?.msg || 'Error al subir documento', 'error');
        }
      },
      error: (err) => {
        this.subiendoDoc = null;
        event.target.value = '';
        this._utilidadService.mostrarAlerta(err?.error?.msg || 'Error al subir el archivo.', 'error');
      }
    });
  }

  subirDocumentoTitular(event: any, cargo: 'PRESIDENTE' | 'TESORERO', tipoDoc: number, nombreDoc: string): void {
    const form = cargo === 'PRESIDENTE' ? this.formPresi : this.formTeso;
    const idProductor = form.get('iCveProductor')?.value;
    const curp = (cargo === 'PRESIDENTE' ? this.elegibilidad?.presidente?.cCURP : this.elegibilidad?.tesorero?.cCURP) || '';

    if (!idProductor) {
      this._utilidadService.mostrarAlerta('Primero debe seleccionar y guardar el productor asignado.', 'warning');
      event.target.value = '';
      return;
    }

    const file = event.target.files[0];
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      this._utilidadService.mostrarAlerta('Solo se permiten archivos en formato PDF.', 'warning');
      event.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this._utilidadService.mostrarAlerta('El archivo no puede exceder 10 MB.', 'warning');
      event.target.value = '';
      return;
    }

    this.subiendoDoc = `${cargo}_${tipoDoc}`;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('iCveProductor', idProductor.toString());
    formData.append('curp', curp);
    formData.append('iCveTipoDocumento', tipoDoc.toString());
    formData.append('iCveUsuarioRegistro', this.idUsuario.toString());

    this.http.post<any>(`${this.urlApi}Documentos/SubirDocumento`, formData).subscribe({
      next: (resp) => {
        this.subiendoDoc = null;
        event.target.value = '';
        if (resp && resp.status) {
          this._utilidadService.mostrarAlerta(`${nombreDoc} subido con éxito`, 'exito');
          this.cargarAuditoria();
    this.consultarRevision();
        } else {
          this._utilidadService.mostrarAlerta(resp?.msg || 'Error al subir documento', 'error');
        }
      },
      error: (err) => {
        this.subiendoDoc = null;
        event.target.value = '';
        this._utilidadService.mostrarAlerta(err?.error?.msg || 'Error al subir el archivo.', 'error');
      }
    });
  }

  verPdf(fileId: string, titulo: string): void {
    if (!fileId) {
      this._utilidadService.mostrarAlerta('El documento no cuenta con identificador de visualización.', 'warning');
      return;
    }
    const pdfUrl = `${this.urlApi}Documentos/DescargarDocumento/${fileId}/documento.pdf`;
    this.dialog.open(RedabiPdfViewerDialogComponent, {
      width: '85vw',
      height: '90vh',
      maxWidth: '95vw',
      maxHeight: '95vh',
      data: {
        pdfUrl: pdfUrl,
        titulo: titulo,
        modoValidacion: false
      }
    });
  }

  cargarDatosProductor(idProductor: number, cargo: 'PRESIDENTE' | 'TESORERO', sobrescribirCampos: boolean = true): void {
    const targetForm = cargo === 'PRESIDENTE' ? this.formPresi : this.formTeso;

    // Poblar de inmediato con los datos en memoria si existen para respuesta instantánea
    if (this.listaProductores && this.listaProductores.length > 0) {
      const pMem = this.listaProductores.find(p => p.iCveProductor === idProductor);
      if (pMem) {
        targetForm.patchValue({
          cNombre: pMem.cNombre || '',
          cPrimerApellido: pMem.cPrimerApellido || '',
          cSegundoApellido: pMem.cSegundoApellido || '',
          cTelefonoMovil: sobrescribirCampos ? (pMem.cTelefonoMovil || '') : (targetForm.value.cTelefonoMovil || pMem.cTelefonoMovil || ''),
          cEmail: sobrescribirCampos ? (pMem.cEmail || '') : (targetForm.value.cEmail || pMem.cEmail || ''),
          cDomicilio: sobrescribirCampos ? (pMem.cDomicilio || '') : (targetForm.value.cDomicilio || pMem.cDomicilio || ''),
          cNumero: sobrescribirCampos ? (pMem.cNumero || '') : (targetForm.value.cNumero || pMem.cNumero || ''),
          iCP: sobrescribirCampos ? (pMem.iCP || null) : (targetForm.value.iCP || pMem.iCP || null)
        }, { emitEvent: false });
      }
    }

    this._productorService.obtenerPorId(idProductor).subscribe({
      next: (res) => {
        if (res && res.status && res.value) {
          const p = res.value;
          targetForm.patchValue({
            cNombre: p.cNombre || '',
            cPrimerApellido: p.cPrimerApellido || '',
            cSegundoApellido: p.cSegundoApellido || '',
            cTelefonoMovil: sobrescribirCampos ? (p.cTelefonoMovil || '') : (targetForm.value.cTelefonoMovil || p.cTelefonoMovil || ''),
            cEmail: sobrescribirCampos ? (p.cEmail || '') : (targetForm.value.cEmail || p.cEmail || ''),
            cDomicilio: sobrescribirCampos ? (p.cDomicilio || '') : (targetForm.value.cDomicilio || p.cDomicilio || ''),
            cNumero: sobrescribirCampos ? (p.cNumero || '') : (targetForm.value.cNumero || p.cNumero || ''),
            iCP: sobrescribirCampos ? (p.iCP || null) : (targetForm.value.iCP || p.iCP || null)
          }, { emitEvent: false });
        }
      }
    });
  }

  guardarTitular(cargo: 'PRESIDENTE' | 'TESORERO'): void {
    const form = cargo === 'PRESIDENTE' ? this.formPresi : this.formTeso;
    const nombreCargo = cargo === 'PRESIDENTE' ? 'Presidente Propietario' : 'Tesorero Propietario';

    if (form.invalid) {
      form.markAllAsTouched();
      this._utilidadService.mostrarAlerta(
        `Por favor completa los datos obligatorios del ${nombreCargo}: Nombre, Teléfono a 10 dígitos, Correo válido, Calle, Número y CP a 5 dígitos.`,
        'Advertencia'
      );
      return;
    }

    const val = form.value;
    const req = {
      iCveComunidad: this.data.iCveComunidad,
      cCargo: cargo,
      iCveProductor: val.iCveProductor,
      cNombre: val.cNombre,
      cPrimerApellido: val.cPrimerApellido,
      cSegundoApellido: val.cSegundoApellido,
      cTelefonoMovil: val.cTelefonoMovil,
      cEmail: val.cEmail,
      cDomicilio: val.cDomicilio,
      cNumero: val.cNumero,
      iCP: Number(val.iCP),
      iCveUsuarioModifico: this.idUsuario
    };

    if (cargo === 'PRESIDENTE') this.guardandoPresidente = true;
    else this.guardandoTesorero = true;

    this._comunidadesService.guardarDatosComiteTitular(req).subscribe({
      next: (res) => {
        if (cargo === 'PRESIDENTE') this.guardandoPresidente = false;
        else this.guardandoTesorero = false;

        if (res && res.status) {
          Swal.fire({
            title: 'Titular Guardado',
            text: `Datos y asignación del ${nombreCargo} guardados con éxito.`,
            icon: 'success',
            confirmButtonColor: '#2e5a44'
          });
          this.cargarAuditoria();
    this.consultarRevision();
        } else {
          this._utilidadService.mostrarAlerta(res.msg || 'No se pudieron guardar los datos.', 'error');
        }
      },
      error: (err) => {
        if (cargo === 'PRESIDENTE') this.guardandoPresidente = false;
        else this.guardandoTesorero = false;
        console.error(err);
        this._utilidadService.mostrarAlerta('Error de comunicación al guardar titular.', 'error');
      }
    });
  }

  editarProductor(prodSader: any): void {
    const idProductor = prodSader.iCveProductor;
    this.cargando = true;

    this._productorService.obtenerPorId(idProductor).subscribe({
      next: (res) => {
        this.cargando = false;
        const productorCompleto = (res && res.status && res.value) ? res.value : prodSader;

        this.dialog.open(RedabiProductorDialogComponent, {
          disableClose: true,
          width: '90vw',
          maxWidth: '95vw',
          data: {
            iCveComunidad: this.data.iCveComunidad,
            cNombreComunidad: this.data.cNombreComunidad,
            productor: productorCompleto
          }
        }).afterClosed().subscribe(resDialog => {
          if (resDialog === 'true' || resDialog === true) {
            this.cargarAuditoria();
    this.consultarRevision();
          }
        });
      },
      error: () => {
        this.cargando = false;
      }
    });
  }

  get productoresFiltrados(): any[] {
    if (!this.elegibilidad || !Array.isArray(this.elegibilidad.productores)) return [];
    let list = this.elegibilidad.productores;

    if (this.filtroEstadoProductores === 'cumplen') {
      list = list.filter((p: any) => p.bCumpleSader);
    } else if (this.filtroEstadoProductores === 'pendientes') {
      list = list.filter((p: any) => !p.bCumpleSader);
    }

    if (this.filtroTextoProductores && this.filtroTextoProductores.trim()) {
      const q = this.filtroTextoProductores.trim().toLowerCase();
      list = list.filter((p: any) => {
        const text = `${p.cNombreCompleto || ''} ${p.cCURP || ''}`.toLowerCase();
        return text.includes(q);
      });
    }

    return list;
  }

  consultarRevision(): void {
    if (!this.data?.iCveComunidad) return;
    this._revisionService.EdicionPermitida(this.data.iCveComunidad).subscribe({
      next: (res) => { if (res && res.status) { this.edicionRevision = new EdicionRevision(res.value || []); } }
    });
    this.cargandoRevision = true;
    this._revisionService.Detalle(this.data.iCveComunidad).subscribe({
      next: (res) => {
        this.cargandoRevision = false;
        if (res && res.status && res.value) {
          this.infoRevision = res.value;
          this.iCveExpedienteRevision = res.value.encabezado?.iCveExpedienteRevision || 0;
          this.cEtapaRevision = res.value.encabezado?.cEtapa || '';
          this.bPuedeRetirar = !!res.value.encabezado?.bPuedeRetirar;
        } else {
          this.infoRevision = null;
          this.iCveExpedienteRevision = 0;
          this.cEtapaRevision = '';
          this.bPuedeRetirar = false;
        }
      },
      error: () => {
        this.cargandoRevision = false;
      }
    });
  }

  enviarARevision(): void {
    if (!this.data?.iCveComunidad) return;
    Swal.fire({
      title: '¿Enviar comunidad a revisión?',
      text: 'El expediente pasará a la etapa de revisión por el Coordinador de Zona.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#611232',
      cancelButtonColor: '#94a3b8',
      confirmButtonText: 'Sí, enviar',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        this.enviandoRevision = true;
        this._revisionService.Enviar(this.data.iCveComunidad).subscribe({
          next: (res) => {
            this.enviandoRevision = false;
            if (res && res.status) {
              this._utilidadService.mostrarAlerta('La comunidad fue enviada a revisión exitosamente.', 'exito');
              this.consultarRevision();
              this.cargarAuditoria();
            } else {
              this._utilidadService.mostrarAlerta(res?.msg || 'No fue posible enviar la comunidad a revisión.', 'error');
            }
          },
          error: (err) => {
            this.enviandoRevision = false;
            this._utilidadService.mostrarAlerta(err?.error?.msg || 'Error al enviar a revisión.', 'error');
          }
        });
      }
    });
  }

  retirarDeRevision(): void {
    if (!this.data?.iCveComunidad) return;
    Swal.fire({
      title: '¿Retirar de revisión?',
      text: 'El expediente saldrá del flujo de revisión y podrás realizar las modificaciones necesarias.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#b7791f',
      cancelButtonColor: '#94a3b8',
      confirmButtonText: 'Sí, retirar',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        this.retirandoRevision = true;
        this._revisionService.Retirar(this.data.iCveComunidad).subscribe({
          next: (res) => {
            this.retirandoRevision = false;
            if (res && res.status) {
              this._utilidadService.mostrarAlerta('La comunidad fue retirada de revisión exitosamente.', 'exito');
              this.consultarRevision();
              this.cargarAuditoria();
            } else {
              this._utilidadService.mostrarAlerta(res?.msg || 'No fue posible retirar la comunidad.', 'error');
              // El CZ pudo empezar a revisarla con el diálogo abierto: quitar el botón.
              this.consultarRevision();
            }
          },
          error: (err) => {
            this.retirandoRevision = false;
            this._utilidadService.mostrarAlerta(err?.error?.msg || 'Error al retirar de revisión.', 'error');
          }
        });
      }
    });
  }

  irARevisiones(): void {
    this.dialogRef.close();
    this.router.navigate(['/pages/REDABI_Revisiones'], { queryParams: { comunidad: this.data.iCveComunidad } });
  }

  obtenerTextoEtapa(etapa: string): string {
    switch (etapa) {
      case 'CZ': return 'Coordinador de Zona';
      case 'ESTATAL': return 'N23 Estatal';
      case 'SUB': return 'Subgerencia Territorial';
      case 'NACIONAL': return 'N23 Nacional';
      case 'VALIDADO': return 'Avanza';
      default: return etapa || 'En Revisión';
    }
  }

  /** Anexo V o Anexos VII bloqueados por la revisión. */
  bloqueadoDocComunidad(tipo: number): boolean {
    return this.edicionRevision.enRevision && !this.edicionRevision.puede('COMUNIDAD_DOC', this.data?.iCveComunidad, tipo);
  }

  /** Igual que el back: guardar datos del titular actual del cargo revisa PRODUCTOR_DATOS (abierto mientras no
   *  cumpla); elegir a otro productor es cambio de designación y revisa COMUNIDAD_TITULARES. */
  bloqueadoTitular(cargo: string): boolean {
    if (!this.edicionRevision.enRevision) return false;
    const form = cargo === 'PRESIDENTE' ? this.formPresi : this.formTeso;
    const id = Number(form?.get('iCveProductor')?.value) || 0;
    const actual = Number(cargo === 'PRESIDENTE' ? this.elegibilidad?.presidente?.iCveProductor
                                                 : this.elegibilidad?.tesorero?.iCveProductor) || 0;
    return !!id && id === actual
      ? !this.edicionRevision.puede('PRODUCTOR_DATOS', id)
      : !this.edicionRevision.puede('COMUNIDAD_TITULARES', this.data?.iCveComunidad);
  }

  bloqueadoDocTitular(cargo: string, tipo: number): boolean {
    const form = cargo === 'PRESIDENTE' ? this.formPresi : this.formTeso;
    const id = Number(form?.get('iCveProductor')?.value) || 0;
    return this.edicionRevision.enRevision && !!id && !this.edicionRevision.puede('PRODUCTOR_DOC', id, tipo);
  }

  getDocAnexoVII(): any {
    return this.getDocComunidad(5) || this.getDocComunidad(9);
  }

  // El 5 es el Anexo VII de siempre (firmado); el 9, el sin firmas opcional de la primera revisión.
  esAnexoVIIFirmado(): boolean {
    return !!this.getDocComunidad(5);
  }

  cerrar(): void {
    this.dialogRef.close({
      actualizado: true,
      elegibilidad: this.elegibilidad,
      cEtapaRevision: this.cEtapaRevision
    });
  }
}
