import {
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { IneLectorService, ProgresoAnalisisIne } from './ine-lector.service';
import {
  AVISO_LECTURA_PARCIAL,
  BandaConfianza,
  CampoIne,
  ConfiguracionModuloIne,
  CredencialLeida,
  ETIQUETA_ORIGEN,
  ETIQUETA_VERIFICACION_INE,
  EstadoLectura,
  IneLecturaResultado,
  esVencimientoDeducido,
  nombreCompleto,
} from './ine-lectura.models';

/**
 * Lo que se emite por cada credencial detectada.
 *
 * Va el ARCHIVO ademas de la credencial porque quien escucha casi siempre quiere las dos
 * cosas: los datos para mostrarlos y el PDF para archivarlo. Obligar a quien monta el
 * componente a guardarse el File por su cuenta, emparejandolo a mano con el resultado, es
 * justo el tipo de detalle que se hace mal cuando hay varios documentos en vuelo.
 */
export interface CredencialDeArchivo {
  archivo: File;
  credencial: CredencialLeida;
}

/** Una credencial dentro de la lista de resultados, ya aplanada para la tabla. */
export interface FilaCredencial {
  nombreArchivo: string;
  credencial: CredencialLeida;
  numero: string;
  nombre: string;
  vencimiento: string;
  vencimientoDeducido: boolean;
  estado: EstadoLectura;
}

export interface ItemLecturaIne {
  id: string;
  archivo: File;
  cargando: boolean;
  progreso: number;
  faseTexto: string;
  /** Segundos que lleva el servidor trabajando. Solo se muestra si se pasa del estimado. */
  segundos: number;
  error?: string | null;
  resultado?: IneLecturaResultado | null;
  filas: FilaCredencial[];
  temporizador?: any;
}

export interface ResumenAnalisisIne {
  total: number;
  analizados: number;
  conError: number;
  /** Documentos de los que salio al menos una credencial. */
  conCredencial: number;
}

/** Fase que se muestra mientras el documento espera turno de analisis. */
const TEXTO_EN_ESPERA = 'En espera de turno';

@Component({
  selector: 'app-ine-lector',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './ine-lector.component.html',
  styleUrls: ['./ine-lector.component.scss'],
})
export class IneLectorComponent implements OnInit, OnDestroy {
  private readonly servicio = inject(IneLectorService);
  private readonly destroyRef = inject(DestroyRef);

  /**
   * Un solo documento en vez de un lote.
   *
   * Para colgarle la identificacion a UN productor: ahi no tiene sentido soltar cinco
   * archivos, porque solo uno va a acabar en el expediente y el resto es ruido en pantalla.
   */
  @Input() modoUnico: boolean = false;

  /** Se emite por cada credencial detectada, en cuanto se detecta. */
  @Output() credencialLeida = new EventEmitter<CredencialDeArchivo>();

  /** Se emite una sola vez, cuando ya no queda ningun documento en proceso. */
  @Output() analisisCompletado = new EventEmitter<ResumenAnalisisIne>();

  // --- Estado de la vista -----------------------------------------------------------
  items: ItemLecturaIne[] = [];
  arrastrando = false;
  errorGlobal: string | null = null;
  analizando = false;

  /**
   * Conteos del lote. Son CAMPOS y no getters ni metodos llamados desde la plantilla:
   * recorrer la lista en cada ciclo de deteccion de cambios cuesta caro con decenas de
   * documentos, y ademas la lista solo cambia en momentos concretos.
   */
  avance: ResumenAnalisisIne = { total: 0, analizados: 0, conError: 0, conCredencial: 0 };

  itemSeleccionadoModal: ItemLecturaIne | null = null;
  filaSeleccionadaModal: FilaCredencial | null = null;
  mostrarModalDetalle = false;

  configuracion: ConfiguracionModuloIne = {
    confianzaCampoAlta: 0.9,
    confianzaCampoMedia: 0.6,
    tamanoMaximoBytes: 10 * 1024 * 1024,
    paginasMaximas: 3,
    duracionEstimadaSegundos: 12,
  };

  // --- Constantes para la plantilla --------------------------------------------------
  readonly etiquetaVerificacion = ETIQUETA_VERIFICACION_INE;
  readonly etiquetaOrigen = ETIQUETA_ORIGEN;
  readonly avisoLecturaParcial = AVISO_LECTURA_PARCIAL;
  readonly maxArchivosLote = 50;

  /** Tope real de la lista: uno en modo unico, el del lote en el resto de los casos. */
  get tope(): number {
    return this.modoUnico ? 1 : this.maxArchivosLote;
  }

  private readonly fases: readonly string[] = [
    'Subiendo el documento',
    'Buscando el código QR',
    'Localizando la zona de lectura mecánica',
    'Reconociendo texto (OCR)',
    'Verificando',
  ];

  /**
   * Cuantos analisis se mandan a la vez.
   *
   * Dos, que es lo que admite el backend en paralelo (Ine:Entrada:ConcurrenciaMaxima).
   * Mandar mas no acelera nada: se quedarian esperando en el semaforo del servidor, con
   * el reloj del timeout ya corriendo en el cliente y la barra de progreso mintiendo.
   */
  private readonly maxAnalisisSimultaneos = 2;
  private analisisEnCurso = 0;
  private cola: ItemLecturaIne[] = [];

  /**
   * Se levanta al destruir el componente. finalize() tambien se dispara cuando
   * takeUntilDestroyed corta las suscripciones, y sin este guardia la cola arrancaria
   * analisis nuevos sobre un componente que ya no esta en pantalla.
   */
  private destruido = false;

  // ---------------------------------------------------------------------------------
  ngOnInit(): void {
    this.servicio
      .configuracion()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (c) => (this.configuracion = c),
        // Si no se puede leer la configuracion se sigue con los valores por defecto: son
        // umbrales de presentacion, no algo sin lo que el modulo no pueda funcionar.
        error: () => {},
      });
  }

  ngOnDestroy(): void {
    this.destruido = true;
    this.items.forEach((item) => this.detenerTemporizadorItem(item));
  }

  // --- Entrada de archivos -----------------------------------------------------------
  alArrastrar(evento: DragEvent, activo: boolean): void {
    evento.preventDefault();
    evento.stopPropagation();
    this.arrastrando = activo;
  }

  alSoltar(evento: DragEvent): void {
    evento.preventDefault();
    evento.stopPropagation();
    this.arrastrando = false;

    const archivos = evento.dataTransfer?.files;
    if (archivos && archivos.length > 0) this.encolarArchivos(Array.from(archivos));
  }

  alElegirArchivo(evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    if (entrada.files && entrada.files.length > 0) {
      this.encolarArchivos(Array.from(entrada.files));
    }
    // Se limpia para poder volver a elegir el mismo archivo y que dispare el evento.
    entrada.value = '';
  }

  private encolarArchivos(archivos: File[]): void {
    this.errorGlobal = null;

    const cupo = this.tope - this.items.length;
    if (cupo <= 0) {
      this.errorGlobal = this.modoUnico
        ? 'Ya hay un documento cargado. Quítelo antes de cargar otro.'
        : `Ya hay ${this.maxArchivosLote} documentos en la lista, que es el máximo por lote. ` +
          'Analice los que hay, límpielos y vuelva a cargar.';
      return;
    }

    const admitidos: File[] = [];
    const rechazados: string[] = [];

    for (const archivo of archivos) {
      if (!this.esPdf(archivo)) {
        rechazados.push(`${archivo.name} (no es un PDF)`);
        continue;
      }
      if (archivo.size > this.configuracion.tamanoMaximoBytes) {
        rechazados.push(`${archivo.name} (pesa más de ${this.formatearTamano(this.configuracion.tamanoMaximoBytes)})`);
        continue;
      }
      admitidos.push(archivo);
    }

    const cabenAhora = admitidos.slice(0, cupo);
    const sobran = admitidos.length - cabenAhora.length;

    for (const archivo of cabenAhora) {
      const item: ItemLecturaIne = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        archivo,
        cargando: true,
        progreso: 0,
        faseTexto: TEXTO_EN_ESPERA,
        segundos: 0,
        error: null,
        resultado: null,
        filas: [],
      };

      this.items.push(item);
      this.cola.push(item);
    }

    const avisos: string[] = [];
    if (rechazados.length > 0) avisos.push(`No se admitieron: ${rechazados.join(', ')}.`);
    if (sobran > 0) avisos.push(`${sobran} documento(s) no caben en este lote.`);
    if (avisos.length > 0) this.errorGlobal = avisos.join(' ');

    this.recalcularAvance();
    this.despacharCola();
  }

  private esPdf(archivo: File): boolean {
    return (
      archivo.type === 'application/pdf' || archivo.name.toLowerCase().endsWith('.pdf')
    );
  }

  // --- Cola de analisis ---------------------------------------------------------------
  private despacharCola(): void {
    if (this.destruido) return;

    while (this.analisisEnCurso < this.maxAnalisisSimultaneos && this.cola.length > 0) {
      const item = this.cola.shift()!;
      this.analisisEnCurso++;
      item.faseTexto = this.fases[0];
      this.analizarItem(item);
    }

    // El lote termina cuando no queda nada en curso ni esperando turno.
    const terminado = this.analisisEnCurso === 0 && this.cola.length === 0;
    if (terminado && this.analizando) {
      this.analizando = false;
      this.analisisCompletado.emit({ ...this.avance });
    } else if (!terminado) {
      this.analizando = true;
    }
  }

  private analizarItem(item: ItemLecturaIne): void {
    this.servicio
      .analizar(item.archivo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        // Libera el turno pase lo que pase —fin, error o baja del componente—: sin esto
        // un solo fallo deja la cola atascada y el resto del lote sin analizar.
        finalize(() => this.liberarTurno())
      )
      .subscribe({
        next: (p) => this.alProgresarItem(item, p),
        error: (e: Error) => this.alFallarItem(item, e),
      });
  }

  private liberarTurno(): void {
    this.analisisEnCurso--;
    this.despacharCola();
  }

  private alProgresarItem(item: ItemLecturaIne, p: ProgresoAnalisisIne): void {
    if (p.fase === 'subiendo') {
      this.detenerTemporizadorItem(item);
      item.progreso = p.porcentaje;
      item.faseTexto = this.fases[0];
      return;
    }

    if (p.fase === 'procesando') {
      this.arrancarTemporizadorItem(item);
      return;
    }

    this.detenerTemporizadorItem(item);
    item.cargando = false;
    item.progreso = 100;
    item.faseTexto = '';
    item.resultado = p.resultado ?? null;
    item.filas = this.aFilas(item);

    for (const fila of item.filas) {
      this.credencialLeida.emit({ archivo: item.archivo, credencial: fila.credencial });
    }

    this.recalcularAvance();
  }

  private alFallarItem(item: ItemLecturaIne, e: Error): void {
    this.detenerTemporizadorItem(item);
    item.cargando = false;
    item.progreso = 0;
    item.faseTexto = '';
    item.error = e.message || 'No se pudo analizar el documento.';
    this.recalcularAvance();
  }

  /**
   * Aplana el resultado a filas de tabla.
   *
   * Se hace UNA vez al terminar el analisis y se guarda en el item, en vez de calcularlo
   * desde la plantilla: si no, cada ciclo de deteccion de cambios recorreria todas las
   * credenciales de todos los documentos del lote.
   */
  private aFilas(item: ItemLecturaIne): FilaCredencial[] {
    const credenciales = item.resultado?.credenciales ?? [];

    return credenciales.map((credencial) => ({
      nombreArchivo: item.archivo.name,
      credencial,
      numero: credencial.campos.numero.valor ?? '',
      nombre: nombreCompleto(credencial.campos),
      vencimiento: credencial.campos.fechaVencimiento.valor ?? '',
      vencimientoDeducido: esVencimientoDeducido(credencial.campos.fechaVencimiento),
      estado: credencial.estado,
    }));
  }

  private recalcularAvance(): void {
    let analizados = 0;
    let conError = 0;
    let conCredencial = 0;

    for (const item of this.items) {
      if (item.error) {
        conError++;
        analizados++;
        continue;
      }
      if (!item.cargando) {
        analizados++;
        if (item.filas.length > 0) conCredencial++;
      }
    }

    this.avance = { total: this.items.length, analizados, conError, conCredencial };
  }

  // --- Barra de progreso estimada ------------------------------------------------------
  /**
   * El servidor no informa de su progreso, asi que la barra avanza por tiempo estimado y
   * se detiene en el 95 %: llegar al 100 antes de tener respuesta seria mentir.
   *
   * Ademas se cuentan los segundos y se muestran en cuanto se pasa del estimado. Importa
   * porque el reparto de tiempos es bimodal: el documento cuya MRZ se lee termina en unos
   * segundos, y el que no se lee cuesta 30-40 s porque hay que agotar todos los intentos.
   * Sin el contador, esos parecen colgados.
   */
  private arrancarTemporizadorItem(item: ItemLecturaIne): void {
    if (item.temporizador) return;

    const duracionMs = Math.max(1, this.configuracion.duracionEstimadaSegundos) * 1000;
    const intervaloMs = 250;
    let transcurrido = 0;

    item.temporizador = setInterval(() => {
      transcurrido += intervaloMs;
      item.segundos = Math.round(transcurrido / 1000);

      const avance = Math.min(1, transcurrido / duracionMs);
      item.progreso = Math.min(95, 50 + Math.round(avance * 45));

      const indice = 1 + Math.min(this.fases.length - 2, Math.floor(avance * (this.fases.length - 1)));
      item.faseTexto = this.fases[indice];
    }, intervaloMs);
  }

  private detenerTemporizadorItem(item: ItemLecturaIne): void {
    if (!item.temporizador) return;
    clearInterval(item.temporizador);
    item.temporizador = null;
  }

  // --- Acciones de la lista -------------------------------------------------------------
  quitarItem(item: ItemLecturaIne): void {
    this.detenerTemporizadorItem(item);
    this.items = this.items.filter((x) => x.id !== item.id);
    this.cola = this.cola.filter((x) => x.id !== item.id);
    this.recalcularAvance();
  }

  limpiarTodo(): void {
    this.items.forEach((item) => this.detenerTemporizadorItem(item));
    this.items = [];
    this.cola = [];
    this.errorGlobal = null;
    this.recalcularAvance();
  }

  // --- Modal de detalle -----------------------------------------------------------------
  abrirDetalle(item: ItemLecturaIne, fila: FilaCredencial): void {
    this.itemSeleccionadoModal = item;
    this.filaSeleccionadaModal = fila;
    this.mostrarModalDetalle = true;
  }

  cerrarDetalle(): void {
    this.mostrarModalDetalle = false;
    this.itemSeleccionadoModal = null;
    this.filaSeleccionadaModal = null;
  }

  // --- Ayudas de presentacion ------------------------------------------------------------
  bandaConfianza(campo: CampoIne): BandaConfianza {
    if (!campo.tieneValor) return 'sin-dato';
    if (campo.confianza >= this.configuracion.confianzaCampoAlta) return 'alta';
    if (campo.confianza >= this.configuracion.confianzaCampoMedia) return 'media';
    return 'baja';
  }

  porcentaje(confianza: number): string {
    return `${Math.round(confianza * 100)} %`;
  }

  formatearTamano(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  /** "00:00:09.1234567" -> "9.1 s". El backend manda un TimeSpan de .NET. */
  formatearDuracion(duracion: string | undefined): string {
    if (!duracion) return '';
    const partes = duracion.split(':');
    if (partes.length !== 3) return duracion;

    const segundos = parseFloat(partes[2]);
    const minutos = parseInt(partes[1], 10);
    if (isNaN(segundos) || isNaN(minutos)) return duracion;

    const total = minutos * 60 + segundos;
    return total < 60 ? `${total.toFixed(1)} s` : `${Math.floor(total / 60)} min ${Math.round(total % 60)} s`;
  }

  trackPorItem(_indice: number, item: ItemLecturaIne): string {
    return item.id;
  }

  trackPorFila(indice: number, fila: FilaCredencial): string {
    return `${fila.nombreArchivo}-${fila.credencial.pagina}-${fila.numero || indice}`;
  }

  trackPorVerificacion(_indice: number, verificacion: { codigo: string }): string {
    return verificacion.codigo;
  }

  trackPorTexto(indice: number, texto: string): string {
    return `${indice}-${texto}`;
  }
}
