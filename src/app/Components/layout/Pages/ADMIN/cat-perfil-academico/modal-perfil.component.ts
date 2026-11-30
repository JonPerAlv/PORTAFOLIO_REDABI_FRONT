import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { CatPerfilAcademicoDTO } from 'src/app/Interfaces/cat-perfil-academico-dto';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';

@Component({
  selector: 'app-modal-perfil',
  templateUrl: './modal-perfil.component.html',
  standalone: false
})
export class ModalPerfilComponent implements OnInit {
  formularioPerfil: FormGroup;
  tituloAccion: string = "Agregar";
  botonAccion: string = "Guardar";
  loading: boolean = false;

  constructor(
    private dialogoRef: MatDialogRef<ModalPerfilComponent>,
    @Inject(MAT_DIALOG_DATA) public datosPerfil: CatPerfilAcademicoDTO,
    private fb: FormBuilder,
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService
  ) {
    this.formularioPerfil = this.fb.group({
      iCvePerfilAcademico: [0],
      cDescPerfilAcademico: ['', [Validators.required, Validators.maxLength(100)]],
      bActivo: [true]
    });

    if (this.datosPerfil != null) {
      this.tituloAccion = "Editar";
      this.botonAccion = "Actualizar";
    }
  }

  ngOnInit(): void {
    if (this.datosPerfil != null) {
      this.formularioPerfil.patchValue(this.datosPerfil);
    }
  }

  guardarEditar_Perfil() {
    if (this.formularioPerfil.invalid) {
      this.formularioPerfil.markAllAsTouched();
      return;
    }

    const _perfil: CatPerfilAcademicoDTO = {
      iCvePerfilAcademico: this.formularioPerfil.value.iCvePerfilAcademico,
      cDescPerfilAcademico: this.formularioPerfil.value.cDescPerfilAcademico.toUpperCase(),
      bActivo: this.formularioPerfil.value.bActivo
    };

    this.loading = true;

    this._catalogosService.REDABI_CatPerfilAcademico_Upsert(_perfil).subscribe({
      next: (data) => {
        if (data.status) {
          this._utilidadService.mostrarAlerta(`El perfil fue ${this.datosPerfil ? 'actualizado' : 'registrado'}`, "Éxito");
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
