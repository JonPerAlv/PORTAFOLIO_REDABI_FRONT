import { Component, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { OficinasCentralesService } from 'src/app/Services/oficinas-centrales.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { REDABI_OCResumenDTO } from 'src/app/Interfaces/REDABI-oficinas-centrales-dto';
import { textoCorte } from './oc-comun';

interface OpcionEstado {
  iCve: number | null;
  cNombre: string;
}

/**
 * Encabezado de Cuellos de botella y Técnicos: título, hora del corte, selector de estado y "Actualizar
 * ahora" (lo que la pantalla agregue va en medio). Las opciones salen de Resumen: sin fila nacional, el
 * usuario es estatal y el selector queda fijo en su estado (el back lo fuerza de todos modos).
 * Avisa la primera selección por estadoChange cuando ya sabe el alcance, para que la pantalla cargue una
 * sola vez.
 */
@Component({
  selector: 'app-oc-encabezado',
  templateUrl: './oc-encabezado.component.html',
  styleUrls: ['./oc-encabezado.component.css'],
  standalone: false
})
export class OcEncabezadoComponent implements OnInit, OnDestroy {
  @Input() titulo: string = '';
  @Input() estado: number | null = null;
  @Output() estadoChange = new EventEmitter<number | null>();
  @Output() resumen = new EventEmitter<REDABI_OCResumenDTO[]>();
  @Output() actualizado = new EventEmitter<void>();

  opciones: OpcionEstado[] = [];
  fijo: boolean = false;
  subtitulo: string = '';

  private filas: REDABI_OCResumenDTO[] = [];
  private primeraVez: boolean = true;
  private destroy$ = new Subject<void>();

  constructor(
    private _ocService: OficinasCentralesService,
    private _utilidadServicio: UtilidadService
  ) { }

  ngOnInit(): void { this.cargar(); }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  elegir(iCve: number | null): void {
    this.estado = iCve;
    this.ponerSubtitulo();
    this.estadoChange.emit(iCve);
  }

  alActualizar(): void {
    this.cargar();
    this.actualizado.emit();
  }

  trackPorCve(_: number, o: OpcionEstado): number | null { return o.iCve; }

  private cargar(): void {
    this._ocService.Resumen()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          if (!this._utilidadServicio.hayErrorApi(res, 'Resumen')) {
            this.filas = res.value || [];
            const estados = this.filas.filter(f => f.iCveEntidadFederativa !== 0);
            this.fijo = !this.filas.some(f => f.iCveEntidadFederativa === 0);
            this.opciones = (this.fijo ? [] : [{ iCve: null, cNombre: 'Todo el país' }])
              .concat(estados.map(f => ({ iCve: f.iCveEntidadFederativa, cNombre: f.cEstado })));
            if (this.fijo) this.estado = estados[0]?.iCveEntidadFederativa ?? null;
            this.ponerSubtitulo();
            this.resumen.emit(this.filas);
          }
          this.avisarPrimera();
        },
        error: () => this.avisarPrimera()
      });
  }

  private avisarPrimera(): void {
    if (!this.primeraVez) return;
    this.primeraVez = false;
    this.estadoChange.emit(this.estado);
  }

  private ponerSubtitulo(): void {
    const fila = this.filas.find(f => f.iCveEntidadFederativa === (this.estado ?? 0));
    this.subtitulo = fila ? textoCorte(fila.dCalculo) : '';
  }
}
