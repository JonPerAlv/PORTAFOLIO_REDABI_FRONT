import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export interface FinalizarResumenData {
  filas: { etiqueta: string; valor: string }[];
}

@Component({
  selector: 'app-redabi-indicadores-maiz-finalizar-dialog',
  templateUrl: './redabi-indicadores-maiz-finalizar-dialog.component.html',
  styleUrls: ['./redabi-indicadores-maiz-finalizar-dialog.component.css'],
  standalone: false
})
export class RedabiIndicadoresMaizFinalizarDialogComponent {
  constructor(
    private dialogRef: MatDialogRef<RedabiIndicadoresMaizFinalizarDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: FinalizarResumenData
  ) { }

  cancelar(): void {
    this.dialogRef.close(false);
  }

  confirmar(): void {
    this.dialogRef.close(true);
  }
}
