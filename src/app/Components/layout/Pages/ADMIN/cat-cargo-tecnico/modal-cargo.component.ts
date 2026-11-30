import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { REDABICatCargoTecnicoDTO } from 'src/app/Interfaces/REDABI-cat-cargo-tecnico-dto';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';

@Component({
  selector: 'app-modal-cargo',
  templateUrl: './modal-cargo.component.html',
  standalone: false
})
export class ModalCargoComponent implements OnInit {
  formularioCargo: FormGroup;
  tituloAccion: string = "Agregar";
  botonAccion: string = "Guardar";
  loading: boolean = false;

  constructor(
    private dialogoRef: MatDialogRef<ModalCargoComponent>,
    @Inject(MAT_DIALOG_DATA) public datosCargo: REDABICatCargoTecnicoDTO,
    private fb: FormBuilder,
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService
  ) {
    this.formularioCargo = this.fb.group({
      iCveCargoTecnico: [0],
      cDescCargoTecnico: ['', [Validators.required, Validators.maxLength(100)]],
      bActivo: [true]
    });

    if (this.datosCargo != null) {
      this.tituloAccion = "Editar";
      this.botonAccion = "Actualizar";
    }
  }

  ngOnInit(): void {
    if (this.datosCargo != null) {
      this.formularioCargo.patchValue(this.datosCargo);
    }
  }

  guardarEditar_Cargo() {
    if (this.formularioCargo.invalid) {
      this.formularioCargo.markAllAsTouched();
      return;
    }

    const _cargo: REDABICatCargoTecnicoDTO = {
      iCveCargoTecnico: this.formularioCargo.value.iCveCargoTecnico,
      cDescCargoTecnico: this.formularioCargo.value.cDescCargoTecnico.toUpperCase(),
      bActivo: this.formularioCargo.value.bActivo
    };

    this.loading = true;

    this._catalogosService.REDABI_CatCargoTecnico_Upsert(_cargo).subscribe({
      next: (data) => {
        if (data.status) {
          this._utilidadService.mostrarAlerta(`El cargo fue ${this.datosCargo ? 'actualizado' : 'registrado'}`, "Exito");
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
