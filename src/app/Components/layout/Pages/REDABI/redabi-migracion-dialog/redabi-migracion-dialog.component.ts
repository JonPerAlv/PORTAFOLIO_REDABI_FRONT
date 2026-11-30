import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ProductorService } from 'src/app/Services/productor.service';
import { TecnicosService } from 'src/app/Services/tecnicos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';

@Component({
  selector: 'app-redabi-migracion-dialog',
  templateUrl: './redabi-migracion-dialog.component.html',
  styleUrls: ['./redabi-migracion-dialog.component.css'],
  standalone: false
})
export class RedabiMigracionDialogComponent implements OnInit {
  formMigracion: FormGroup;
  listaTecnicos: any[] = [];
  isLoading = false;

  constructor(
    private fb: FormBuilder,
    private _productorService: ProductorService,
    private _tecnicosService: TecnicosService,
    private _utilidadService: UtilidadService,
    private dialogRef: MatDialogRef<RedabiMigracionDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.formMigracion = this.fb.group({
      iCveTecnicoDestino: ['', Validators.required],
      cMotivo: ['', [Validators.required, Validators.minLength(10)]]
    });
  }

  ngOnInit(): void {
    this.cargarTecnicosDestino();
  }

  async cargarTecnicosDestino() {
    this._tecnicosService.REDABI_Leer_Lista_V_DatosTecnico_Conteos({}).subscribe({
      next: (data) => {
        if (data.status) {
          // Filtrar para no incluir al técnico origen
          this.listaTecnicos = data.value.filter((t: any) => t.iCveTecnico !== this.data.iCveTecnicoOrigen);
        }
      }
    });
  }

  confirmarMigracion() {
    if (this.formMigracion.invalid) return;

    this.isLoading = true;
    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    
    this._productorService.migrar(
      this.data.iCveTecnicoOrigen,
      this.formMigracion.value.iCveTecnicoDestino,
      usuario.iCveUsuario,
      this.formMigracion.value.cMotivo
    ).subscribe({
      next: (res) => {
        if (res.status) {
          this._utilidadService.mostrarAlerta("Productores migrados exitosamente", "Exito");
          this.dialogRef.close(true);
        } else {
          this._utilidadService.mostrarAlerta(res.msg, "Error");
        }
      },
      complete: () => this.isLoading = false
    });
  }
}
