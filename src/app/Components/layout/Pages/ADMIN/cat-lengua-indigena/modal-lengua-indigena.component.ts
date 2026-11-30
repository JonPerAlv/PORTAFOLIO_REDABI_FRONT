import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { REDABICatLenguaIndigenaDTO } from 'src/app/Interfaces/REDABI-cat-lengua-indigena-dto';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';

@Component({
  selector: 'app-modal-lengua-indigena',
  templateUrl: './modal-lengua-indigena.component.html',
  standalone: false
})
export class ModalLenguaIndigenaComponent implements OnInit {
  formularioLengua: FormGroup;
  tituloAccion: string = "Agregar";
  botonAccion: string = "Guardar";
  loading: boolean = false;

  constructor(
    private dialogoRef: MatDialogRef<ModalLenguaIndigenaComponent>,
    @Inject(MAT_DIALOG_DATA) public datosLengua: REDABICatLenguaIndigenaDTO,
    private fb: FormBuilder,
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService
  ) {
    this.formularioLengua = this.fb.group({
      iCveLenguaIndigena: [0],
      cDescLenguaIndigena: ['', [Validators.required, Validators.maxLength(100)]],
      bActivo: [true]
    });

    if (this.datosLengua != null) {
      this.tituloAccion = "Editar";
      this.botonAccion = "Actualizar";
    }
  }

  ngOnInit(): void {
    if (this.datosLengua != null) {
      this.formularioLengua.patchValue(this.datosLengua);
    }
  }

  guardarEditar_Lengua() {
    if (this.formularioLengua.invalid) {
      this.formularioLengua.markAllAsTouched();
      return;
    }

    const _lengua: REDABICatLenguaIndigenaDTO = {
      iCveLenguaIndigena: this.formularioLengua.value.iCveLenguaIndigena,
      cDescLenguaIndigena: this.formularioLengua.value.cDescLenguaIndigena.toUpperCase(),
      bActivo: this.formularioLengua.value.bActivo
    };

    this.loading = true;

    const observable = this.datosLengua 
      ? this._catalogosService.REDABI_Editar_CatLenguaIndigena(_lengua)
      : this._catalogosService.REDABI_Registro_CatLenguaIndigena(_lengua);

    observable.subscribe({
      next: (data) => {
        if (data.status) {
          this._utilidadService.mostrarAlerta(`La lengua fue ${this.datosLengua ? 'actualizada' : 'registrada'}`, "Éxito");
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
