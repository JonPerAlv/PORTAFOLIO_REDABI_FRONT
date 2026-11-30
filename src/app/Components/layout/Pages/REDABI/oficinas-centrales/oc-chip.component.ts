import { Component, Input, OnChanges } from '@angular/core';
import { NIVELES, Nivel, NivelVista } from './oc-comun';

/** Chip del semáforo: icono + texto (o la palabra del nivel). El color nunca va solo: lleva icono. */
@Component({
  selector: 'app-oc-chip',
  template: `<span class="oc-chip" [style.background]="vista.fondo" [style.color]="vista.texto">
    <mat-icon aria-hidden="true">{{ vista.icono }}</mat-icon>{{ texto || vista.palabra }}</span>`,
  styles: [`
    .oc-chip { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: 999px;
      font-size: 12.5px; font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .oc-chip mat-icon { font-size: 15px; width: 15px; height: 15px; }
  `],
  standalone: false
})
export class OcChipComponent implements OnChanges {
  @Input() nivel: Nivel = 'verde';
  @Input() texto: string = '';

  vista: NivelVista = NIVELES.verde;

  ngOnChanges(): void { this.vista = NIVELES[this.nivel] || NIVELES.verde; }
}
