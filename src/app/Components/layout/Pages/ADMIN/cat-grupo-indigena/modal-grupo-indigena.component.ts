import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { REDABICatGrupoIndigenaDTO } from 'src/app/Interfaces/REDABI-cat-grupo-indigena-dto';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';

@Component({
  selector: 'app-modal-grupo-indigena',
  templateUrl: './modal-grupo-indigena.component.html',
  standalone: false
})
export class ModalGrupoIndigenaComponent implements OnInit {
  formularioGrupo: FormGroup;
  tituloAccion: string = "Agregar";
  botonAccion: string = "Guardar";
  loading: boolean = false;

  constructor(
    private dialogoRef: MatDialogRef<ModalGrupoIndigenaComponent>,
    @Inject(MAT_DIALOG_DATA) public datosGrupo: REDABICatGrupoIndigenaDTO,
    private fb: FormBuilder,
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService
  ) {
    this.formularioGrupo = this.fb.group({
      iCveGrupoIndigena: [0],
      cDescGrupoIndigena: ['', [Validators.required, Validators.maxLength(100)]],
      bActivo: [true]
    });

    if (this.datosGrupo != null) {
      this.tituloAccion = "Editar";
      this.botonAccion = "Actualizar";
    }
  }

  ngOnInit(): void {
    if (this.datosGrupo != null) {
      this.formularioGrupo.patchValue(this.datosGrupo);
    }
  }

  guardarEditar_Grupo() {
    if (this.formularioGrupo.invalid) {
      this.formularioGrupo.markAllAsTouched();
      return;
    }

    const _grupo: REDABICatGrupoIndigenaDTO = {
      iCveGrupoIndigena: this.formularioGrupo.value.iCveGrupoIndigena,
      cDescGrupoIndigena: this.formularioGrupo.value.cDescGrupoIndigena.toUpperCase(),
      bActivo: this.formularioGrupo.value.bActivo
    };

    this.loading = true;

    const observable = this.datosGrupo 
      ? this._catalogosService.REDABI_Editar_CatGrupoIndigena(_grupo)
      : this._catalogosService.REDABI_Registro_CatGrupoIndigena(_grupo);

    observable.subscribe({
      next: (data) => {
        if (data.status) {
          this._utilidadService.mostrarAlerta(`El grupo fue ${this.datosGrupo ? 'actualizado' : 'registrado'}`, "Éxito");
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
