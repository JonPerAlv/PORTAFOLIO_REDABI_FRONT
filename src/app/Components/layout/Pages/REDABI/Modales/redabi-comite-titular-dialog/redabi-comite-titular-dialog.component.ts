import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ComunidadesService } from 'src/app/Services/comunidades.service';
import { ProductorService } from 'src/app/Services/productor.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import Swal from 'sweetalert2';
import { EdicionRevision, RevisionService } from 'src/app/Services/revision.service';

@Component({
  selector: 'app-redabi-comite-titular-dialog',
  templateUrl: './redabi-comite-titular-dialog.component.html',
  styleUrls: ['./redabi-comite-titular-dialog.component.css'],
  standalone: false
})
export class RedabiComiteTitularDialogComponent implements OnInit {

  formTitular: FormGroup;
  cargoNombre: string = '';
  listaProductores: any[] = [];
  productorSeleccionado: any = null;
  cargando: boolean = false;
  subiendoDocumento: boolean = false;
  idUsuario: number = 0;

  get productorId(): number {
    return this.formTitular.get('iCveProductor')?.value || 0;
  }

  get productorCurp(): string {
    return this.productorSeleccionado?.cCURP || '';
  }

  get domicilio(): string {
    return this.formTitular.get('cDomicilio')?.value || '';
  }

  get numeroDomicilio(): string {
    return this.formTitular.get('cNumero')?.value || '';
  }

  get codigoPostal(): string {
    const cp = this.formTitular.get('iCP')?.value;
    return cp ? String(cp) : '';
  }

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<RedabiComiteTitularDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private _comunidadesService: ComunidadesService,
    private _productorService: ProductorService,
    private _utilidadService: UtilidadService,
    private _revisionService: RevisionService
  ) {
    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    this.idUsuario = usuario ? Number(usuario.iCveUsuario || 0) : 0;

    this.cargoNombre = data?.cargo === 'PRESIDENTE' ? 'Presidente Propietario' : 'Tesorero Propietario';
    this.listaProductores = data?.listaProductores || [];

    this.formTitular = this.fb.group({
      iCveProductor: [data?.iCveProductor || null, Validators.required],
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

  // Primera revisión: asignar o editar al titular tiene candado propio, COMUNIDAD_TITULARES (así lo revisa el back);
  // se abre con el bloque "Titulares".
  bBloqueadoRevision: boolean = false;

  ngOnInit(): void {
    if (this.data?.iCveComunidad) {
      this._revisionService.EdicionPermitida(this.data.iCveComunidad).subscribe({
        next: (res) => {
          if (!res || !res.status) return;
          const edicion = new EdicionRevision(res.value || []);
          this.bBloqueadoRevision = edicion.enRevision && !edicion.puede('COMUNIDAD_TITULARES', this.data.iCveComunidad);
        }
      });
    }
    if (this.data?.iCveProductor) {
      this.cargarDatosProductor(this.data.iCveProductor);
    }

    this.formTitular.get('iCveProductor')?.valueChanges.subscribe(id => {
      if (id && id > 0) {
        this.cargarDatosProductor(id);
      } else {
        this.productorSeleccionado = null;
        this.formTitular.patchValue({
          cNombre: '',
          cPrimerApellido: '',
          cSegundoApellido: '',
          cTelefonoMovil: '',
          cEmail: '',
          cDomicilio: '',
          cNumero: '',
          iCP: null
        }, { emitEvent: false });
      }
    });
  }

  cargarDatosProductor(idProductor: number) {
    this.cargando = true;
    this.productorSeleccionado = this.listaProductores.find(p => p.iCveProductor === idProductor) || null;

    this._productorService.obtenerPorId(idProductor).subscribe({
      next: (res) => {
        this.cargando = false;
        if (res && res.status && res.value) {
          const p = res.value;
          this.productorSeleccionado = p;
          this.formTitular.patchValue({
            cNombre: p.cNombre || '',
            cPrimerApellido: p.cPrimerApellido || '',
            cSegundoApellido: p.cSegundoApellido || '',
            cTelefonoMovil: p.cTelefonoMovil || '',
            cEmail: p.cEmail || '',
            cDomicilio: p.cDomicilio || '',
            cNumero: p.cNumero || '',
            iCP: p.iCP || null
          }, { emitEvent: false });
        } else if (this.productorSeleccionado) {
          // Fallback al productor que ya viene en la lista
          const p = this.productorSeleccionado;
          this.formTitular.patchValue({
            cNombre: p.cNombre || '',
            cPrimerApellido: p.cPrimerApellido || '',
            cSegundoApellido: p.cSegundoApellido || '',
            cTelefonoMovil: p.cTelefonoMovil || '',
            cEmail: p.cEmail || '',
            cDomicilio: p.cDomicilio || '',
            cNumero: p.cNumero || '',
            iCP: p.iCP || null
          }, { emitEvent: false });
        }
      },
      error: () => {
        this.cargando = false;
      }
    });
  }

  onEstadoSubiendoChange(subiendo: boolean) {
    this.subiendoDocumento = subiendo;
    this.dialogRef.disableClose = subiendo;
  }

  guardar(): void {
    if (this.formTitular.invalid) {
      this.formTitular.markAllAsTouched();
      this._utilidadService.mostrarAlerta(
        'Por favor completa todos los datos obligatorios para la asignación de tarjeta (Nombre, Teléfono a 10 dígitos, Correo válido, Calle, Número y Código Postal a 5 dígitos).',
        'Advertencia'
      );
      return;
    }

    const val = this.formTitular.value;
    const req = {
      iCveComunidad: this.data.iCveComunidad,
      cCargo: this.data.cargo,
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

    this.cargando = true;
    this._comunidadesService.guardarDatosComiteTitular(req).subscribe({
      next: (res) => {
        this.cargando = false;
        if (res && res.status) {
          Swal.fire({
            title: 'Datos Guardados',
            text: `Se han actualizado con éxito los datos y la asignación del ${this.cargoNombre}.`,
            icon: 'success',
            confirmButtonColor: '#2e5a44'
          }).then(() => {
            this.dialogRef.close({
              guardado: true,
              cargo: this.data.cargo,
              iCveProductor: val.iCveProductor,
              productor: {
                ...this.productorSeleccionado,
                ...val
              }
            });
          });
        } else {
          this._utilidadService.mostrarAlerta(res.msg || 'No se pudieron guardar los datos.', 'error');
        }
      },
      error: (err) => {
        this.cargando = false;
        console.error(err);
        this._utilidadService.mostrarAlerta('Error al comunicarse con el servidor al guardar los datos del titular.', 'error');
      }
    });
  }

  cancelar(): void {
    this.dialogRef.close(null);
  }
}
