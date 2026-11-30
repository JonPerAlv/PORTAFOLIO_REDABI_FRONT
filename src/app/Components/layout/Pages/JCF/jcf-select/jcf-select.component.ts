import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges, forwardRef } from '@angular/core';
import { ControlValueAccessor, FormControl, NG_VALUE_ACCESSOR } from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

/**
 * Select de catálogo con búsqueda, para todo el módulo JCF.
 *
 * Reemplaza al <select class="jcf-select"> nativo donde la lista viene de un catálogo:
 * con 2,500 localidades o 500 técnicos no se puede elegir a golpe de rueda. Envuelve
 * mat-select + ngx-mat-select-search, que es lo que ya usa el registro de comunidad,
 * y filtra sin distinguir acentos ni mayúsculas.
 *
 * Funciona con [(ngModel)] como el nativo. Lo que en el nativo era (change) aquí es
 * (cambio): se emite después de actualizar el modelo, así el handler ya ve el valor.
 * Con campoClave la opción sale como "027 · Centro": es la clave INEGI del catálogo,
 * rellenada con ceros al ancho que se indique, y también se busca por ella.
 */
@Component({
  selector: 'app-jcf-select',
  templateUrl: './jcf-select.component.html',
  styleUrls: ['./jcf-select.component.css'],
  standalone: false,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => JCF_SelectComponent), multi: true }]
})
export class JCF_SelectComponent implements ControlValueAccessor, OnChanges, OnDestroy {
  private destroy$ = new Subject<void>();

  @Input() opciones: any[] = [];
  /** Propiedad de cada opción que va al modelo. Vacío si la lista es de cadenas. */
  @Input() campoValor: string = '';
  /** Propiedad que se muestra, o una función para nombres compuestos. Vacío: la cadena misma. */
  @Input() campoTexto: string | ((o: any) => string) = '';
  /** Propiedad con la clave INEGI, si se quiere ver junto al nombre. */
  @Input() campoClave: string | null = null;
  @Input() anchoClave: number = 0;
  /** Texto de la opción vacía; null para no ofrecerla. */
  @Input() vacio: string | null = 'Elegir';
  @Input() id: string = '';
  @Output() cambio = new EventEmitter<any>();

  valor: any = null;
  deshabilitado: boolean = false;
  filtro = new FormControl('');
  filtradas: any[] = [];

  private onChange: (v: any) => void = () => {};
  private onTouched: () => void = () => {};

  constructor() {
    this.filtro.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => this.filtrar());
  }

  ngOnChanges(cambios: SimpleChanges): void {
    if (cambios['opciones']) { this.filtrar(); }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  etiqueta(o: any): string {
    const texto = typeof this.campoTexto === 'function' ? this.campoTexto(o)
                : this.campoTexto ? String(o?.[this.campoTexto] ?? '') : String(o ?? '');
    if (!this.campoClave) { return texto; }
    const clave = String(o?.[this.campoClave] ?? '').padStart(this.anchoClave, '0');
    return clave ? `${clave} · ${texto}` : texto;
  }

  valorDe(o: any): any {
    return this.campoValor ? o?.[this.campoValor] : o;
  }

  /**
   * La opción seleccionada se queda en la lista aunque no coincida con lo escrito:
   * si mat-select deja de ver su opción, suelta el valor y el campo queda en blanco.
   */
  private filtrar(): void {
    const buscado = this.normalizar(this.filtro.value || '');
    const lista = this.opciones || [];
    this.filtradas = buscado ? lista.filter((o) => this.normalizar(this.etiqueta(o)).indexOf(buscado) >= 0) : lista.slice();
    if (this.valor !== null && !this.filtradas.some((o) => this.valorDe(o) === this.valor)) {
      const elegida = lista.find((o) => this.valorDe(o) === this.valor);
      if (elegida) { this.filtradas.unshift(elegida); }
    }
  }

  /** Al cerrar se limpia la búsqueda: al reabrir se ve la lista completa. */
  alAbrirOCerrar(abierto: boolean): void {
    if (!abierto && this.filtro.value) { this.filtro.setValue(''); }
  }

  private normalizar(s: string): string {
    return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  // ---- ControlValueAccessor ----
  writeValue(v: any): void { this.valor = v ?? null; this.filtrar(); }
  registerOnChange(fn: any): void { this.onChange = fn; }
  registerOnTouched(fn: any): void { this.onTouched = fn; }
  setDisabledState(d: boolean): void { this.deshabilitado = d; }

  seleccionar(v: any): void {
    this.valor = v ?? null;
    this.onChange(this.valor);
    this.onTouched();
    this.cambio.emit(this.valor);
  }
}
