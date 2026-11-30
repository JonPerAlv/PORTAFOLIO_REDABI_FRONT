import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { REDABICatEstatusAcademicoDTO } from '../../../../../Interfaces/REDABI-cat-estatus-academico-dto';
import { CatalogosService } from '../../../../../Services/catalogos.service';
import { UtilidadService } from '../../../../../Reutilizable/utilidad.service';

@Component({
  selector: 'app-modal-estatus-academico',
  templateUrl: './modal-estatus-academico.component.html',
  standalone: false
})
export class ModalEstatusAcademicoComponent implements OnInit {
  formularioEstatus: FormGroup;
  tituloAccion: string = "Agregar";
  botonAccion: string = "Guardar";
  loading: boolean = false;

  constructor(
    private dialogoRef: MatDialogRef<ModalEstatusAcademicoComponent>,
    @Inject(MAT_DIALOG_DATA) public datosEstatus: REDABICatEstatusAcademicoDTO,
    private fb: FormBuilder,
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService
  ) {
    this.formularioEstatus = this.fb.group({
      iCveEstatusAcademico: [0],
      cDescEstatusAcademico: ['', [Validators.required, Validators.maxLength(100)]],
      iOrden: [0, [Validators.required, Validators.min(0)]],
      bActivo: [true]
    });

    if (this.datosEstatus != null) {
      this.tituloAccion = "Editar";
      this.botonAccion = "Actualizar";
    }
  }

  ngOnInit(): void {
    if (this.datosEstatus != null) {
      this.formularioEstatus.patchValue(this.datosEstatus);
    }
  }

  guardarEditar_Estatus() {
    if (this.formularioEstatus.invalid) {
      this.formularioEstatus.markAllAsTouched();
      return;
    }

    const _estatus: REDABICatEstatusAcademicoDTO = {
      iCveEstatusAcademico: this.formularioEstatus.value.iCveEstatusAcademico,
      cDescEstatusAcademico: this.formularioEstatus.value.cDescEstatusAcademico.toUpperCase(),
      iOrden: this.formularioEstatus.value.iOrden,
      bActivo: this.formularioEstatus.value.bActivo,
      bEstatus: this.formularioEstatus.value.bActivo ? 1 : 0
    };

    this.loading = true;

    const observable = this.datosEstatus 
      ? this._catalogosService.REDABI_Editar_CatEstatusAcademico(_estatus)
      : this._catalogosService.REDABI_Registro_CatEstatusAcademico(_estatus);

    observable.subscribe({
      next: (data) => {
        if (data.status) {
          this._utilidadService.mostrarAlerta(`El estatus fue ${this.datosEstatus ? 'actualizado' : 'registrado'}`, "Éxito");
          this.dialogoRef.close("true");
        } else {
          this._utilidadService.mostrarAlerta(data.msg || "No se pudo procesar la solicitud", "Error");
        }
      },
      error: (e) => {
        console.error(e);
        this._utilidadService.mostrarAlerta("Error de conexión", "Error");
      },
      complete: () => {
        this.loading = false;
      }
    });
  }
}
