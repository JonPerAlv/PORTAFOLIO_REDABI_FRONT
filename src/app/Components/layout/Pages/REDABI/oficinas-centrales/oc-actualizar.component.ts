import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { OficinasCentralesService } from 'src/app/Services/oficinas-centrales.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { REDABI_OCActualizarDTO } from 'src/app/Interfaces/REDABI-oficinas-centrales-dto';
import { hora } from './oc-comun';

/**
 * "Actualizar ahora" de la selección (estado o país). La API espera el cálculo: hasta ~90 s para el
 * país, así que el botón queda ocupado y lo dice. El tope de 20 min y el cálculo en curso llegan como
 * status:true con cResultado; solo un fallo real del cálculo es status:false.
 */
@Component({
  selector: 'app-oc-actualizar',
  templateUrl: './oc-actualizar.component.html',
  styleUrls: ['./oc-actualizar.component.css'],
  standalone: false
})
export class OcActualizarComponent implements OnChanges, OnDestroy {
  @Input() iCveEntidadFederativa: number | null = null;
  @Output() actualizado = new EventEmitter<void>();

  actualizando: boolean = false;
  mensaje: string = '';
  disponible: string = '';

  private destroy$ = new Subject<void>();

  constructor(
    private _ocService: OficinasCentralesService,
    private _utilidadServicio: UtilidadService
  ) { }

  // El tope es por alcance: al cambiar de estado, lo dicho del anterior ya no aplica.
  ngOnChanges(): void {
    this.mensaje = '';
    this.disponible = '';
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  actualizar(): void {
    if (this.actualizando) return;
    this.actualizando = true;
    this.mensaje = '';
    this._ocService.Actualizar(this.iCveEntidadFederativa)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          this.actualizando = false;
          if (this._utilidadServicio.hayErrorApi(res, 'No se pudo actualizar')) return;
          const v: REDABI_OCActualizarDTO = res.value;
          this.disponible = hora(v.dDisponible);
          if (v.cResultado === 'Actualizado') {
            this.mensaje = `Datos actualizados a las ${hora(v.dCalculo)}.`;
            this.actualizado.emit();
          } else {
            // El mensaje de Tope ya dice la hora en que se puede volver a pedir.
            this.mensaje = v.cMensaje;
            this.disponible = '';
          }
        },
        error: () => {
          this.actualizando = false;
          this._utilidadServicio.mostrarAlerta('No se pudo actualizar; intente de nuevo.', 'Error');
        }
      });
  }
}
