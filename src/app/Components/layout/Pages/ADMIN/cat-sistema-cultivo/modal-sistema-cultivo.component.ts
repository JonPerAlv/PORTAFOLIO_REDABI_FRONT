import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { REDABICatCultivoSistemaDTO } from 'src/app/Interfaces/REDABI-cat-cultivo-sistema-dto';
import { REDABICatCategoriaCultivoDTO } from 'src/app/Interfaces/REDABI-cat-categoria-cultivo-dto';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';

@Component({
  selector: 'app-modal-sistema-cultivo',
  templateUrl: './modal-sistema-cultivo.component.html',
  standalone: false
})
export class ModalSistemaCultivoComponent implements OnInit {
  formularioSistema: FormGroup;
  tituloAccion: string = "Agregar";
  botonAccion: string = "Guardar";
  loading: boolean = false;
  listaCategorias: REDABICatCategoriaCultivoDTO[] = [];

  constructor(
    private dialogoRef: MatDialogRef<ModalSistemaCultivoComponent>,
    @Inject(MAT_DIALOG_DATA) public datos: any,
    private fb: FormBuilder,
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService
  ) {
    this.listaCategorias = datos.categorias || [];
    
    this.formularioSistema = this.fb.group({
      iCveCultivoSistema: [0],
      cDescCultivoSistema: ['', [Validators.required, Validators.maxLength(100)]],
      iCveCategoriaCultivo: [null, Validators.required],
      bActivo: [true]
    });

    if (datos.sistema != null) {
      this.tituloAccion = "Editar";
      this.botonAccion = "Actualizar";
    }
  }

  ngOnInit(): void {
    if (this.datos.sistema != null) {
      this.formularioSistema.patchValue(this.datos.sistema);
    }
  }

  guardarEditar_Sistema() {
    if (this.formularioSistema.invalid) {
      this.formularioSistema.markAllAsTouched();
      return;
    }

    const _sistema: REDABICatCultivoSistemaDTO = {
      iCveCultivoSistema: this.formularioSistema.value.iCveCultivoSistema,
      cDescCultivoSistema: this.formularioSistema.value.cDescCultivoSistema.toUpperCase(),
      iCveCategoriaCultivo: this.formularioSistema.value.iCveCategoriaCultivo,
      bActivo: this.formularioSistema.value.bActivo
    };

    this.loading = true;

    const observable = this.datos.sistema 
      ? this._catalogosService.REDABI_Editar_CatCultivoSistema(_sistema)
      : this._catalogosService.REDABI_Registro_CatCultivoSistema(_sistema);

    observable.subscribe({
      next: (data) => {
        if (data.status) {
          this._utilidadService.mostrarAlerta(`El sistema fue ${this.datos.sistema ? 'actualizado' : 'registrado'}`, "Éxito");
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
