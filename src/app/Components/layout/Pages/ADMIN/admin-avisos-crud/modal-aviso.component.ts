import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { AvisoDTO } from 'src/app/Services/avisos.service';

@Component({
  selector: 'app-modal-aviso',
  templateUrl: './modal-aviso.component.html',
  standalone: false
})
export class ModalAvisoComponent implements OnInit {
  formulario: FormGroup;
  tituloAccion: string = 'Nuevo Aviso';
  botonAccion: string = 'Guardar';
  tiposAviso: string[] = ['VIGENTE', 'INFORMATIVO', 'PROGRAMADO'];

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<ModalAvisoComponent>,
    @Inject(MAT_DIALOG_DATA) public dataAviso: AvisoDTO
  ) {
    this.formulario = this.fb.group({
      iCveAviso: [0],
      cTitulo: ['', [Validators.required, Validators.maxLength(200)]],
      cContenido: ['', Validators.required],
      cTipo: ['INFORMATIVO', Validators.required],
      dFechaVigencia: [null],
      bActivo: [true, Validators.required],
      bRequiereConfirmacion: [false]
    });
  }

  ngOnInit(): void {
    if (this.dataAviso) {
      this.tituloAccion = 'Editar Aviso';
      this.botonAccion = 'Actualizar';
      this.formulario.patchValue({
        iCveAviso: this.dataAviso.iCveAviso,
        cTitulo: this.dataAviso.cTitulo,
        cContenido: this.dataAviso.cContenido,
        cTipo: this.dataAviso.cTipo,
        dFechaVigencia: this.dataAviso.dFechaVigencia ? new Date(this.dataAviso.dFechaVigencia) : null,
        bActivo: this.dataAviso.bActivo,
        bRequiereConfirmacion: this.dataAviso.bRequiereConfirmacion ?? false
      });
    }
  }

  guardar(): void {
    if (this.formulario.invalid) return;

    const data: AvisoDTO = {
      ...this.formulario.value,
      dFechaVigencia: this.formulario.value.dFechaVigencia 
        ? new Date(this.formulario.value.dFechaVigencia).toISOString() 
        : null
    };

    this.dialogRef.close(data);
  }
}
