import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';


@Component({
  selector: 'app-notebook-consultas-estatal',
  standalone: true,
  templateUrl: './notebook-consultas-estatal.component.html',
  styleUrl: './notebook-consultas-estatal.component.css',
  imports: [
    CommonModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule
  ],
})
export class NotebookConsultasEstatalComponent {

  notebookUrl: string = 'https://notebook.google.com/notebook/32d7dd7e-672a-41be-b15e-d937f17a331d/preview';
  private ventanaNotebook: Window | null = null;

  abrirNotebook(): void {
    //window.open(this.notebookUrl, '_blank', this.opciones);
    
    // Pantalla chica (≤768px): abrir en nueva pestaña normal
    if (window.innerWidth <= 768) {
      window.open(this.notebookUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    // Si la ventana ya existe y sigue abierta, solo le hace focus
    if (this.ventanaNotebook && !this.ventanaNotebook.closed) {
      this.ventanaNotebook.focus();
      return;
    }

    // Pantalla normal: popup pegado al lado derecho, 25% del ancho de pantalla
    const w     = Math.round(screen.width * 0.25);
    const h     = screen.height;          // altura completa
    const left  = screen.width - w;       // pegado al borde derecho
    const top   = 0;

    this.ventanaNotebook = window.open(
      this.notebookUrl,
      'NotebookLM_REDABI',
      `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes,toolbar=no,menubar=no,location=no`
    );
    
  }

}
