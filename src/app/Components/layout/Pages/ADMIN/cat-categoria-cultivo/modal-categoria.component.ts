import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { REDABICatCategoriaCultivoDTO } from 'src/app/Interfaces/REDABI-cat-categoria-cultivo-dto';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';

@Component({
  selector: 'app-modal-categoria',
  templateUrl: './modal-categoria.component.html',
  standalone: false
})
export class ModalCategoriaComponent implements OnInit {
  formularioCategoria: FormGroup;
  tituloAccion: string = "Agregar";
  botonAccion: string = "Guardar";
  loading: boolean = false;

  constructor(
    private dialogoRef: MatDialogRef<ModalCategoriaComponent>,
    @Inject(MAT_DIALOG_DATA) public datosCategoria: REDABICatCategoriaCultivoDTO,
    private fb: FormBuilder,
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService
  ) {
    this.formularioCategoria = this.fb.group({
      iCveCategoriaCultivo: [0],
      cDescCategoriaCultivo: ['', [Validators.required, Validators.maxLength(100)]],
      bActivo: [true]
    });

    if (this.datosCategoria != null) {
      this.tituloAccion = "Editar";
      this.botonAccion = "Actualizar";
    }
  }

  ngOnInit(): void {
    if (this.datosCategoria != null) {
      this.formularioCategoria.patchValue(this.datosCategoria);
    }
  }

  guardarEditar_Categoria() {
    if (this.formularioCategoria.invalid) {
      this.formularioCategoria.markAllAsTouched();
      return;
    }

    const _categoria: REDABICatCategoriaCultivoDTO = {
      iCveCategoriaCultivo: this.formularioCategoria.value.iCveCategoriaCultivo,
      cDescCategoriaCultivo: this.formularioCategoria.value.cDescCategoriaCultivo.toUpperCase(),
      bActivo: this.formularioCategoria.value.bActivo
    };

    this.loading = true;

    this._catalogosService.REDABI_CatCategoriaCultivo_Upsert(_categoria).subscribe({
      next: (data) => {
        if (data.status) {
          this._utilidadService.mostrarAlerta(`La categoría fue ${this.datosCategoria ? 'actualizada' : 'registrada'}`, "Éxito");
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
