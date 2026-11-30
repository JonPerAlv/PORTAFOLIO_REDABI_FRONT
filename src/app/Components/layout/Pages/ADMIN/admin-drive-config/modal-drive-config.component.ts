import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ConfiguracionDrive } from 'src/app/Services/drive-config.service';

@Component({
  selector: 'app-modal-drive-config',
  templateUrl: './modal-drive-config.component.html',
  standalone: false
})
export class ModalDriveConfigComponent implements OnInit {
  formulario: FormGroup;
  guardando: boolean = false;
  esEdicion: boolean = false;
  tituloAccion: string = 'Activar Nueva Unidad Compartida';
  botonAccion: string = 'Activar Unidad';

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<ModalDriveConfigComponent>,
    @Inject(MAT_DIALOG_DATA) public dataDrive: ConfiguracionDrive | null
  ) {
    this.formulario = this.fb.group({
      iCveConfiguracionDrive: [0],
      cNombreUnidad: ['', [Validators.required, Validators.maxLength(200)]],
      cDriveId: ['', [Validators.maxLength(100)]],
      cFolderIdProductor: ['', [Validators.required, Validators.maxLength(100)]],
      cFolderIdComunidad: ['', [Validators.required, Validators.maxLength(100)]],
      bActivo: [true],
      cObservaciones: ['', [Validators.maxLength(500)]]
    });
  }

  ngOnInit(): void {
    if (this.dataDrive && this.dataDrive.iCveConfiguracionDrive > 0) {
      this.esEdicion = true;
      this.tituloAccion = 'Editar Unidad de Almacenamiento';
      this.botonAccion = 'Guardar Cambios';

      this.formulario.patchValue({
        iCveConfiguracionDrive: this.dataDrive.iCveConfiguracionDrive,
        cNombreUnidad: this.dataDrive.cNombreUnidad,
        cDriveId: this.dataDrive.cDriveId || '',
        cFolderIdProductor: this.dataDrive.cFolderIdProductor,
        cFolderIdComunidad: this.dataDrive.cFolderIdComunidad,
        bActivo: this.dataDrive.bActivo,
        cObservaciones: this.dataDrive.cObservaciones || ''
      });
    }
  }

  guardar(): void {
    if (this.formulario.invalid) return;

    const data: ConfiguracionDrive = {
      iCveConfiguracionDrive: this.formulario.value.iCveConfiguracionDrive || 0,
      cNombreUnidad: this.formulario.value.cNombreUnidad.trim(),
      cDriveId: this.formulario.value.cDriveId ? this.formulario.value.cDriveId.trim() : null,
      cFolderIdProductor: this.formulario.value.cFolderIdProductor.trim(),
      cFolderIdComunidad: this.formulario.value.cFolderIdComunidad.trim(),
      bActivo: Boolean(this.formulario.value.bActivo),
      dFechaRegistro: this.dataDrive?.dFechaRegistro || new Date().toISOString(),
      dFechaLlenado: this.dataDrive?.dFechaLlenado || null,
      cObservaciones: this.formulario.value.cObservaciones ? this.formulario.value.cObservaciones.trim() : null
    };

    this.dialogRef.close(data);
  }
}
