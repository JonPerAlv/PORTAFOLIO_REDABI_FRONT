import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { REDABICatGradoAcademicoDTO } from '../../../../../Interfaces/REDABI-cat-grado-academico-dto';
import { CatalogosService } from '../../../../../Services/catalogos.service';
import { UtilidadService } from '../../../../../Reutilizable/utilidad.service';

@Component({
  selector: 'app-modal-grado-academico',
  templateUrl: './modal-grado-academico.component.html',
  standalone: false
})
export class ModalGradoAcademicoComponent implements OnInit {
  formularioGrado: FormGroup;
  tituloAccion: string = "Agregar";
  botonAccion: string = "Guardar";
  loading: boolean = false;

  constructor(
    private dialogoRef: MatDialogRef<ModalGradoAcademicoComponent>,
    @Inject(MAT_DIALOG_DATA) public datosGrado: REDABICatGradoAcademicoDTO,
    private fb: FormBuilder,
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService
  ) {
    this.formularioGrado = this.fb.group({
      iCveGradoAcademico: [0],
      cDescGradoAcademico: ['', [Validators.required, Validators.maxLength(100)]],
      iOrden: [0, [Validators.required, Validators.min(0)]],
      bActivo: [true]
    });

    if (this.datosGrado != null) {
      this.tituloAccion = "Editar";
      this.botonAccion = "Actualizar";
    }
  }

  ngOnInit(): void {
    if (this.datosGrado != null) {
      this.formularioGrado.patchValue(this.datosGrado);
    }
  }

  guardarEditar_Grado() {
    if (this.formularioGrado.invalid) {
      this.formularioGrado.markAllAsTouched();
      return;
    }

    const _grado: REDABICatGradoAcademicoDTO = {
      iCveGradoAcademico: this.formularioGrado.value.iCveGradoAcademico,
      cDescGradoAcademico: this.formularioGrado.value.cDescGradoAcademico.toUpperCase(),
      iOrden: this.formularioGrado.value.iOrden,
      bActivo: this.formularioGrado.value.bActivo,
      bEstatus: this.formularioGrado.value.bActivo ? 1 : 0
    };

    this.loading = true;

    const observable = this.datosGrado 
      ? this._catalogosService.REDABI_Editar_CatGradoAcademico(_grado)
      : this._catalogosService.REDABI_Registro_CatGradoAcademico(_grado);

    observable.subscribe({
      next: (data) => {
        if (data.status) {
          this._utilidadService.mostrarAlerta(`El grado fue ${this.datosGrado ? 'actualizado' : 'registrado'}`, "Éxito");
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
