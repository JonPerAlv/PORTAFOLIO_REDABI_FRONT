import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { REDABICatUniversidadDTO } from 'src/app/Interfaces/REDABI-cat-universidad-dto';
import { CatEntidadFederativaDTO } from 'src/app/Interfaces/cat-entidad-federativa-dto';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';

@Component({
  selector: 'app-modal-universidad',
  templateUrl: './modal-universidad.component.html',
  standalone: false
})
export class ModalUniversidadComponent implements OnInit {
  formularioUniv: FormGroup;
  tituloAccion: string = "Agregar";
  botonAccion: string = "Guardar";
  loading: boolean = false;
  listaEntidades: CatEntidadFederativaDTO[] = [];

  constructor(
    private dialogoRef: MatDialogRef<ModalUniversidadComponent>,
    @Inject(MAT_DIALOG_DATA) public datosUniv: REDABICatUniversidadDTO,
    private fb: FormBuilder,
    private _catalogosService: CatalogosService,
    private _unidadesService: UnidadesService,
    private _utilidadService: UtilidadService
  ) {
    this.formularioUniv = this.fb.group({
      iCveUniversidad: [0],
      cDescUniversidad: ['', [Validators.required, Validators.maxLength(500)]],
      cRazonSocial: ['', [Validators.maxLength(500)]],
      iCveEntidadFederativa: [null, Validators.required],
      bActivo: [true]
    });

    if (this.datosUniv != null) {
      this.tituloAccion = "Editar";
      this.botonAccion = "Actualizar";
    }
  }

  ngOnInit(): void {
    this.cargarEntidades();
    if (this.datosUniv != null) {
      this.formularioUniv.patchValue(this.datosUniv);
    }
  }

  cargarEntidades() {
    this._unidadesService.Leer_CatEntidadFederativa_Todas().subscribe({
      next: (data) => {
        if (data.status) this.listaEntidades = data.value;
      }
    });
  }

  guardarEditar_Univ() {
    if (this.formularioUniv.invalid) {
      this.formularioUniv.markAllAsTouched();
      return;
    }

    const _univ: REDABICatUniversidadDTO = {
      iCveUniversidad: this.formularioUniv.value.iCveUniversidad,
      cDescUniversidad: this.formularioUniv.value.cDescUniversidad.toUpperCase(),
      cRazonSocial: this.formularioUniv.value.cRazonSocial?.toUpperCase(),
      iCveEntidadFederativa: this.formularioUniv.value.iCveEntidadFederativa,
      bActivo: this.formularioUniv.value.bActivo
    };

    this.loading = true;

    this._catalogosService.REDABI_CatUniversidad_Upsert(_univ).subscribe({
      next: (data) => {
        if (data.status) {
          this._utilidadService.mostrarAlerta(`La universidad fue ${this.datosUniv ? 'actualizada' : 'registrada'}`, "Exito");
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
