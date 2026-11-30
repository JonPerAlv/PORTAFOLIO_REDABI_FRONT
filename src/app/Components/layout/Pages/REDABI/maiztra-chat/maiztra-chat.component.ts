import { ChangeDetectorRef, Component, ElementRef, HostListener, Input, OnDestroy, OnInit, ViewChild, ViewEncapsulation, ViewRef } from '@angular/core';
import * as L from 'leaflet';
import 'leaflet.markercluster';
import { FormControl } from '@angular/forms';
import { Subject, takeUntil } from 'rxjs';
import { MaiztraService } from 'src/app/Services/maiztra.service';
import { REDABI_MaiztraTerritorioDTO } from 'src/app/Interfaces/REDABI-maiztra-territorio-dto';
import { REDABI_MaiztraFichaGiraDTO, REDABI_MaiztraPuntoDTO } from 'src/app/Interfaces/REDABI-maiztra-ficha-gira-dto';
import { REDABI_MaiztraResumenDTO, REDABI_MaiztraDesgloseDTO } from 'src/app/Interfaces/REDABI-maiztra-resumen-dto';
import { REDABI_MaiztraRespuestaDTO, REDABI_MaiztraSaludoDTO } from 'src/app/Interfaces/REDABI-maiztra-conversacion-dto';
import { dibujarMapaFicha } from './maiztra-mapa';

type TipoPregunta = 'nacional' | 'territorio' | 'mujeres' | 'lengua' | 'ficha';

interface Pregunta {
  tipo: TipoPregunta;
  icono: string;
  etiqueta: string;
  pideEstado: boolean;
}

interface Mensaje {
  rol: 'usuario' | 'maiztra';
  texto: string;
  fuente?: string;
  error?: boolean;
  sinVerificar?: boolean;   // el back no encontró alguna cifra en los resultados de los SPs
  saludo?: REDABI_MaiztraSaludoDTO;
  partes?: ParteTexto[];    // el texto partido para resaltar cifras; se calcula una vez al llegar
  ficha?: REDABI_MaiztraFichaGiraDTO;
  mapa?: string;   // data URL del mapa de la ficha, cuando el back manda coordenadas
}

interface ParteTexto {
  t: string;
  cifra: boolean;
}

// Avisos para los códigos de error del back (API.md, sección La Maíztra).
const MENSAJES_ERROR: { [codigo: string]: string } = {
  SIN_PERMISO: 'Esta consulta solo está disponible para Nivel Central.',
  ENTIDAD_NO_DISPONIBLE: 'Ese estado no forma parte del padrón de REDMAÍZ.',
  RADIO_FUERA_DE_RANGO: 'El radio debe estar entre 1 y 50 km.',
  LOCALIDAD_NO_ENCONTRADA: 'No encontré esa localidad en el catálogo del INEGI.',
  MUNICIPIO_SIN_ENTIDAD: 'Elija primero el estado.',
  MUNICIPIO_NO_ENCONTRADO: 'Ese municipio no existe en el estado elegido.',
  PREGUNTA_INVALIDA: 'Escriba una pregunta de hasta 500 caracteres.',
  LIMITE_CONVERSACION: 'Esta conversación llegó a sus 5 preguntas. Inicie una nueva conversación.',
  CONVERSACION_NO_ENCONTRADA: 'La conversación expiró. Su siguiente pregunta abrirá una nueva.',
  NO_DISPONIBLE: 'La Maíztra no está disponible en este momento. Puede seguir usando las preguntas fijas.'
};

// Cifras con miles, decimales y porcentaje: 300,454 · 52.7 % · 16.
const CIFRA = /(\d{1,3}(?:,\d{3})+(?:\.\d+)?(?:\s?%)?|\d+(?:\.\d+)?(?:\s?%)?)/;

const PALABRAS_MENORES = ['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'en'];

// Los mismos colores que la imagen estática de maiztra-mapa.ts.
const VINO = '#611323';
const DORADO = '#a57f2c';

function iconoPunto(color: string, tam: number): L.DivIcon {
  return L.divIcon({
    className: 'maiztra-pin',
    html: `<span style="background:${color};width:${tam}px;height:${tam}px"></span>`,
    iconSize: [tam, tam],
    iconAnchor: [tam / 2, tam / 2],
    popupAnchor: [0, -tam / 2]
  });
}

function escapar(t: string): string {
  return t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

/**
 * La Maíztra: preguntas fijas sobre cifras agregadas del padrón, armadas aquí con los
 * números del back, y una pregunta libre que responde el modelo desde el back (hasta 5 por
 * conversación). Solo vive en el inicio de Dirección General.
 */
@Component({
  selector: 'app-maiztra-chat',
  templateUrl: './maiztra-chat.component.html',
  styleUrls: ['./maiztra-chat.component.css'],
  standalone: false,
  // Sin encapsulación: el panel de los selectores vive en el overlay, fuera del componente.
  // Todas las clases llevan el prefijo maiztra-.
  encapsulation: ViewEncapsulation.None
})
export class MaiztraChatComponent implements OnInit, OnDestroy {
  @ViewChild('hojaImpresion') hojaImpresion: ElementRef<HTMLElement>;
  @ViewChild('listaMensajes') listaMensajes: ElementRef<HTMLElement>;
  @ViewChild('huecoMapa') huecoMapa: ElementRef<HTMLElement>;
  @ViewChild('fondoMapa') fondoMapa: ElementRef<HTMLElement>;
  @ViewChild('contenedorMapa') contenedorMapa: ElementRef<HTMLElement>;
  @ViewChild('cerrarMapaBtn') cerrarMapaBtn: ElementRef<HTMLElement>;

  preguntas: Pregunta[] = [
    { tipo: 'nacional', icono: 'public', etiqueta: 'Panorama nacional', pideEstado: false },
    { tipo: 'territorio', icono: 'map', etiqueta: 'Resumen de un estado o municipio', pideEstado: true },
    { tipo: 'mujeres', icono: 'woman', etiqueta: 'Mujeres productoras', pideEstado: true },
    { tipo: 'lengua', icono: 'translate', etiqueta: 'Hablantes de lengua indígena', pideEstado: true },
    { tipo: 'ficha', icono: 'travel_explore', etiqueta: 'Ficha para giras', pideEstado: true }
  ];

  mensajes: Mensaje[] = [];
  preguntaAbierta: Pregunta | null = null;
  consultando: boolean = false;
  fichaImprimir: REDABI_MaiztraFichaGiraDTO | null = null;
  mapaHoja: string | null = null;
  generandoPdf: boolean = false;
  fichaMapa: REDABI_MaiztraFichaGiraDTO | null = null;
  private mapaVivo: L.Map | null = null;

  // Solo lugares con productores (Maiztra/Territorios); los filtrados son lo que se pinta.
  estados: REDABI_MaiztraTerritorioDTO[] = [];
  municipios: REDABI_MaiztraTerritorioDTO[] = [];
  localidades: REDABI_MaiztraTerritorioDTO[] = [];
  municipiosFiltrados: REDABI_MaiztraTerritorioDTO[] = [];
  localidadesFiltradas: REDABI_MaiztraTerritorioDTO[] = [];
  cargandoMunicipios: boolean = false;
  cargandoLocalidades: boolean = false;
  filtroMunicipio: FormControl = new FormControl('');
  filtroLocalidad: FormControl = new FormControl('');

  iCveEntidadFederativa: number | null = null;
  iCveMunicipio: number | null = null;
  cCveLocalidad: string | null = null;
  iRadioKm: number = 10;

  // Consultivo (rol 22) solo tiene preguntas fijas; el back también le niega Conversar.
  @Input() conPreguntaLibre: boolean = true;

  // Pregunta libre: el historial vive en el back; aquí solo el id y el contador que manda.
  readonly maxPreguntas: number = 5;
  cIdConversacion: string | null = null;
  preguntaLibre: string = '';
  preguntasRestantes: number = 5;

  private destroy$ = new Subject<void>();

  constructor(
    private _maiztraService: MaiztraService,
    private _cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this._maiztraService.Territorios()
      .pipe(takeUntil(this.destroy$))
      .subscribe(res => this.estados = res?.status ? res.value : []);

    this.filtroMunicipio.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe(t => this.municipiosFiltrados = this.filtrar(this.municipios, t));
    this.filtroLocalidad.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe(t => this.localidadesFiltradas = this.filtrar(this.localidades, t));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.quitarMarcoImpresion();
    this.cerrarMapa();
  }

  // ==================== PREGUNTAS ====================

  elegirPregunta(p: Pregunta): void {
    if (this.consultando) return;
    if (!p.pideEstado) {
      this.preguntaAbierta = null;
      this.consultarNacional();
      return;
    }
    this.preguntaAbierta = this.preguntaAbierta?.tipo === p.tipo ? null : p;
    // El municipio pudo elegirse en otra consulta, donde no se piden localidades.
    if (this.preguntaAbierta?.tipo === 'ficha' && !this.localidades.length) this.cargarLocalidades();
  }

  cambiarEstado(): void {
    this.iCveMunicipio = null;
    this.cCveLocalidad = null;
    this.municipios = this.municipiosFiltrados = [];
    this.localidades = this.localidadesFiltradas = [];
    this.filtroMunicipio.setValue('', { emitEvent: false });
    if (!this.iCveEntidadFederativa) return;
    this.cargandoMunicipios = true;
    this._maiztraService.Territorios(this.iCveEntidadFederativa)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          this.municipios = this.municipiosFiltrados = res?.status ? res.value : [];
          this.cargandoMunicipios = false;
        },
        error: () => this.cargandoMunicipios = false
      });
  }

  cambiarMunicipio(): void {
    this.cCveLocalidad = null;
    this.localidades = this.localidadesFiltradas = [];
    this.filtroLocalidad.setValue('', { emitEvent: false });
    if (this.preguntaAbierta?.tipo === 'ficha') this.cargarLocalidades();
  }

  private cargarLocalidades(): void {
    if (!this.iCveEntidadFederativa || !this.iCveMunicipio) return;
    this.cargandoLocalidades = true;
    this._maiztraService.Territorios(this.iCveEntidadFederativa, this.iCveMunicipio)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          this.localidades = this.localidadesFiltradas = res?.status ? res.value : [];
          this.cargandoLocalidades = false;
        },
        error: () => this.cargandoLocalidades = false
      });
  }

  // Búsqueda sin acentos ni mayúsculas: "chilon" encuentra "CHILÓN".
  private filtrar(lista: REDABI_MaiztraTerritorioDTO[], texto: string): REDABI_MaiztraTerritorioDTO[] {
    const t = this.normalizar(texto);
    return t ? lista.filter(x => this.normalizar(x.cNombre).includes(t)) : lista;
  }

  private normalizar(texto: string): string {
    return (texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }

  get puedeConsultar(): boolean {
    if (!this.preguntaAbierta || this.consultando || !this.iCveEntidadFederativa) return false;
    if (this.preguntaAbierta.tipo === 'ficha') {
      return !!this.iCveMunicipio && !!this.cCveLocalidad && this.iRadioKm >= 1 && this.iRadioKm <= 50;
    }
    return true;
  }

  consultar(): void {
    if (!this.puedeConsultar || !this.preguntaAbierta) return;
    const tipo = this.preguntaAbierta.tipo;
    if (tipo === 'ficha') this.consultarFicha();
    else this.consultarTerritorio(tipo);
  }

  nuevaConversacion(): void {
    this.mensajes = [];
    this.preguntaAbierta = null;
    this.cIdConversacion = null;
    this.preguntasRestantes = this.maxPreguntas;
  }

  trackPorIndice(i: number): number { return i; }
  trackPorClave(_: number, t: REDABI_MaiztraTerritorioDTO): string { return t.cClave; }

  // La clave viaja como texto; estado y municipio se usan como número.
  claveNumero(t: REDABI_MaiztraTerritorioDTO): number { return Number(t.cClave); }

  // ==================== CONSULTAS ====================

  private consultarNacional(): void {
    this.agregarPregunta('¿Cómo va REDMAÍZ a nivel nacional?');
    this._maiztraService.Resumen()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => res?.status
          ? this.responder(this.textoNacional(res.value), res.value.cCorte)
          : this.responderError(res?.msg),
        error: () => this.responderError()
      });
  }

  private consultarTerritorio(tipo: TipoPregunta): void {
    const estado = this.nombreEstado();
    const municipio = this.nombreMunicipio();
    const lugar = municipio ? `${municipio}, ${estado}` : estado;
    const preguntas: { [t: string]: string } = {
      territorio: `¿Cómo va REDMAÍZ en ${lugar}?`,
      mujeres: `¿Cuántas mujeres productoras hay en ${lugar}?`,
      lengua: `¿Cuántos productores hablan una lengua indígena en ${lugar}?`
    };
    this.agregarPregunta(preguntas[tipo]);
    this._maiztraService.Resumen(this.iCveEntidadFederativa, this.iCveMunicipio)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          if (!res?.status) { this.responderError(res?.msg); return; }
          const r: REDABI_MaiztraResumenDTO = res.value;
          const texto = tipo === 'mujeres' ? this.textoMujeres(r, lugar)
            : tipo === 'lengua' ? this.textoLengua(r, lugar)
            : this.textoTerritorio(r, lugar);
          this.responder(texto, r.cCorte);
        },
        error: () => this.responderError()
      });
  }

  private consultarFicha(): void {
    const localidad = this.localidades.find(l => l.cClave === this.cCveLocalidad);
    this.agregarPregunta(`Prepárame una ficha de gira de ${this.titulo(localidad?.cNombre || '')}, ${this.nombreMunicipio()} (${this.nombreEstado()}), a ${this.iRadioKm} km.`);
    this._maiztraService.FichaGira(this.iCveEntidadFederativa!, this.iCveMunicipio!, this.cCveLocalidad!, this.iRadioKm)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          if (!res?.status) { this.responderError(res?.msg); return; }
          const f: REDABI_MaiztraFichaGiraDTO = res.value;
          const texto = f.iComunidades === 0
            ? `No hay comunidades milperas activas a ${f.iRadioKm} km o menos de ${this.titulo(f.cLugar)}.`
            : `Le preparé la ficha de ${this.titulo(f.cLugar)} y de las ${this.numero(f.iComunidades)} comunidades milperas a ${f.iRadioKm} km a la redonda.`;
          this.responder(texto, f.cCorte, f.iComunidades > 0 ? f : undefined);
          if (f.iComunidades > 0) this.agregarMapa(this.mensajes[this.mensajes.length - 1], f);
        },
        error: () => this.responderError()
      });
  }

  // ==================== PREGUNTA LIBRE ====================

  get puedePreguntar(): boolean {
    const t = this.preguntaLibre.trim();
    return !this.consultando && this.preguntasRestantes > 0 && t.length > 0 && t.length <= 500;
  }

  preguntar(): void {
    if (!this.puedePreguntar) return;
    const texto = this.preguntaLibre.trim();
    this.preguntaLibre = '';
    this.agregarPregunta(texto);
    this._maiztraService.Conversar(this.cIdConversacion, texto)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          if (!res?.status) {
            if (res?.msg === 'CONVERSACION_NO_ENCONTRADA') this.cIdConversacion = null;
            if (res?.msg === 'LIMITE_CONVERSACION') this.preguntasRestantes = 0;
            this.responderError(res?.msg);
            return;
          }
          const r: REDABI_MaiztraRespuestaDTO = res.value;
          this.cIdConversacion = r.cIdConversacion;
          this.preguntasRestantes = r.iPreguntasRestantes;
          const fuente = r.cCorte ? `Padrón REDMAÍZ · corte ${this.fecha(r.cCorte)}` : undefined;
          const m: Mensaje = {
            rol: 'maiztra', texto: r.cRespuesta, fuente, sinVerificar: !r.bVerificada,
            ficha: r.ficha || undefined, saludo: r.saludo || undefined, partes: this.partir(r.cRespuesta)
          };
          this.mensajes.push(m);
          this.consultando = false;
          if (r.ficha) this.agregarMapa(m, r.ficha);
          this.bajarAlFinal();
        },
        error: () => this.responderError('NO_DISPONIBLE')
      });
  }

  // ==================== RESPUESTAS ====================

  private textoNacional(r: REDABI_MaiztraResumenDTO): string {
    const top = r.desglose.slice(0, 3).map(d => `${d.cNombre} (${this.numero(d.iProductores)})`);
    return `REDMAÍZ registra ${this.numero(r.iProductores)} productores en ${this.numero(r.iComunidades)} comunidades milperas de ${r.desglose.length} estados, con ${this.numero(r.iTecnicos)} técnicos. `
      + `El ${this.porcentaje(r.iMujeres, r.iProductores)} son mujeres y el ${this.porcentaje(r.iHablantes, r.iProductores)} habla una lengua indígena.`
      + (top.length ? `\n\nLos estados con más productores son ${this.lista(top)}.` : '');
  }

  private textoTerritorio(r: REDABI_MaiztraResumenDTO, lugar: string): string {
    if (r.iProductores === 0) return `No hay productores activos registrados en ${lugar}.`;
    const top = r.desglose.slice(0, 3).map(d => `${this.titulo(d.cNombre)} (${this.numero(d.iProductores)})`);
    return `En ${lugar} hay ${this.numero(r.iProductores)} productores en ${this.numero(r.iComunidades)} comunidades milperas, con ${this.numero(r.iTecnicos)} técnicos. `
      + `El ${this.porcentaje(r.iMujeres, r.iProductores)} son mujeres y el ${this.porcentaje(r.iHablantes, r.iProductores)} habla una lengua indígena.`
      + (top.length ? `\n\n${this.capital(this.nombreNivel(r))} con más productores: ${this.lista(top)}.` : '');
  }

  private textoMujeres(r: REDABI_MaiztraResumenDTO, lugar: string): string {
    if (r.iProductores === 0) return `No hay productores activos registrados en ${lugar}.`;
    const top = this.ordenar(r.desglose, 'iMujeres').slice(0, 3)
      .map(d => `${this.titulo(d.cNombre)} (${this.numero(d.iMujeres)})`);
    return `En ${lugar} hay ${this.numero(r.iMujeres)} mujeres productoras: el ${this.porcentaje(r.iMujeres, r.iProductores)} de las ${this.numero(r.iProductores)} personas registradas.`
      + (top.length ? `\n\n${this.capital(this.nombreNivel(r))} con más mujeres: ${this.lista(top)}.` : '');
  }

  private textoLengua(r: REDABI_MaiztraResumenDTO, lugar: string): string {
    if (r.iHablantes === 0) return `En ${lugar} no hay productores registrados como hablantes de una lengua indígena.`;
    const lenguas = r.lenguas.slice(0, 3).map(l => `${l.cLengua.toLowerCase()} (${this.numero(l.iHablantes)})`);
    const top = this.ordenar(r.desglose, 'iHablantes').filter(d => d.iHablantes > 0).slice(0, 3)
      .map(d => `${this.titulo(d.cNombre)} (${this.numero(d.iHablantes)}, ${this.porcentaje(d.iHablantes, d.iProductores)})`);
    return `En ${lugar}, ${this.numero(r.iHablantes)} productores hablan una lengua indígena (${this.porcentaje(r.iHablantes, r.iProductores)}).`
      + (lenguas.length ? ` Las más habladas: ${this.lista(lenguas)}.` : '')
      + (top.length ? `\n\n${this.capital(this.nombreNivel(r))} con más hablantes: ${this.lista(top)}.` : '');
  }

  private agregarPregunta(texto: string): void {
    this.mensajes.push({ rol: 'usuario', texto });
    this.consultando = true;
    this.preguntaAbierta = null;
    this.bajarAlFinal();
  }

  private responder(texto: string, cCorte: string, ficha?: REDABI_MaiztraFichaGiraDTO): void {
    this.mensajes.push({ rol: 'maiztra', texto, fuente: `Padrón REDMAÍZ · corte ${this.fecha(cCorte)}`, ficha, partes: this.partir(texto) });
    this.consultando = false;
    this.bajarAlFinal();
  }

  private responderError(codigo?: string): void {
    const texto = (codigo && MENSAJES_ERROR[codigo]) || 'No pude consultar el padrón en este momento. Intente de nuevo en un momento.';
    this.mensajes.push({ rol: 'maiztra', texto, error: true });
    this.consultando = false;
    this.bajarAlFinal();
  }

  // split con grupo de captura deja las cifras en las posiciones impares.
  private partir(texto: string): ParteTexto[] {
    const partes = texto.split(CIFRA).filter(t => t !== '');
    // El día de una fecha ("20 de octubre") no es una cifra del padrón.
    return partes.map((t, i) => ({
      t,
      cifra: /^[\d,.\s%]+$/.test(t) && !/^\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)/i.test(partes[i + 1] || '')
    }));
  }

  trackPorParte(i: number): number { return i; }

  private bajarAlFinal(): void {
    setTimeout(() => {
      const el = this.listaMensajes?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }

  // ==================== MAPA E IMPRESIÓN ====================

  tieneMapa(f: REDABI_MaiztraFichaGiraDTO): boolean {
    return f.dLatitud != null && f.dLongitud != null && !!f.puntos?.length;
  }

  private agregarMapa(m: Mensaje, f: REDABI_MaiztraFichaGiraDTO): void {
    if (!this.tieneMapa(f)) return;
    dibujarMapaFicha({ dLatitud: f.dLatitud!, dLongitud: f.dLongitud! }, f.puntos!, f.iRadioKm, 528, 330)
      .then(url => {
        m.mapa = url;
        this.pintar();
        this.bajarAlFinal();
      })
      .catch(() => undefined);
  }

  /**
   * Abre el mapa vivo de la ficha: el radio, el centro y una burbuja por comunidad que al
   * tocarla muestra su ficha con el técnico. El mapa se arma con la vista ya puesta sobre el
   * radio, porque Leaflet no deja agregar capas a un mapa sin centro.
   */
  abrirMapa(f: REDABI_MaiztraFichaGiraDTO): void {
    this.cerrarMapa();
    this.fichaMapa = f;
    this.pintar();
    // El contenido de la página vive en mat-sidenav-container (z-index 1, su propio contexto
    // de apilamiento): ahí dentro ningún z-index pasa por encima de la barra superior. Al
    // cerrar, Angular quita el nodo de donde esté.
    document.body.appendChild(this.fondoMapa.nativeElement);

    const centro = L.latLng(f.dLatitud!, f.dLongitud!);
    const mapa = L.map(this.contenedorMapa.nativeElement);
    mapa.fitBounds(centro.toBounds(f.iRadioKm * 2000), { padding: [12, 12] });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap'
    }).addTo(mapa);
    L.circle(centro, {
      radius: f.iRadioKm * 1000, color: VINO, weight: 2, dashArray: '8 5',
      fillColor: VINO, fillOpacity: 0.07, interactive: false
    }).addTo(mapa);
    L.marker(centro, { icon: iconoPunto(VINO, 16), keyboard: false })
      .bindTooltip('Localidad de referencia').addTo(mapa);

    const grupo = (L as any).markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 50 });
    for (const p of f.puntos!) {
      grupo.addLayer(L.marker([p.dLatitud, p.dLongitud], { icon: iconoPunto(DORADO, 14), title: this.titulo(p.cNombreComunidad || '') })
        .bindPopup(this.popupComunidad(p)));
    }
    mapa.addLayer(grupo);

    this.mapaVivo = mapa;
    this.cerrarMapaBtn?.nativeElement.focus();
  }

  @HostListener('document:keydown.escape')
  cerrarMapa(): void {
    this.mapaVivo?.remove();
    this.mapaVivo = null;
    if (!this.fichaMapa) return;
    this.fichaMapa = null;
    this.pintar();
  }

  // Los nombres vienen de captura libre: todo pasa por escapar() antes de ir al HTML del popup.
  private popupComunidad(p: REDABI_MaiztraPuntoDTO): string {
    if (!p.cNombreComunidad) return '<div class="maiztra-popup"><strong>Comunidad milpera</strong></div>';
    const lugar = [p.cLocalidad, p.cMunicipio].filter(Boolean).map(t => this.titulo(t!)).join(', ');
    const productores = p.iProductores ?? 0;
    return `
      <div class="maiztra-popup">
        <strong class="maiztra-popup-nombre">${escapar(this.titulo(p.cNombreComunidad))}</strong>
        <span class="maiztra-popup-lugar">${escapar(lugar)} · a ${(p.dDistanciaKm ?? 0).toLocaleString('es-MX')} km</span>
        <dl class="maiztra-popup-datos">
          <dt>Productores</dt><dd>${this.numero(productores)}</dd>
          <dt>Mujeres</dt><dd>${this.numero(p.iMujeres ?? 0)} (${this.porcentaje(p.iMujeres ?? 0, productores)})</dd>
          <dt>Hablan lengua</dt><dd>${this.numero(p.iHablantes ?? 0)} (${this.porcentaje(p.iHablantes ?? 0, productores)})</dd>
        </dl>
        <div class="maiztra-popup-tecnico">
          <span>Técnico</span>
          <strong>${escapar(this.titulo(p.cTecnico || 'Sin técnico asignado'))}</strong>
          <span>${escapar(p.cTelefonoTecnico || 'Sin teléfono registrado')}</span>
        </div>
      </div>`;
  }

  /**
   * Arma la ficha en media carta como PDF: la hoja se pinta fuera de pantalla, el mapa se
   * redibuja al tamaño exacto del hueco que le queda, y html2canvas la fotografía. Imprimir
   * usa ese mismo PDF, así que lo impreso y lo descargado son idénticos y no dependen de las
   * reglas @media print del resto de la app.
   */
  async generarPdf(ficha: REDABI_MaiztraFichaGiraDTO, accion: 'descargar' | 'imprimir'): Promise<void> {
    if (this.generandoPdf) return;
    this.generandoPdf = true;
    try {
      this.fichaImprimir = ficha;
      this.mapaHoja = null;
      this.pintar();

      const hueco = this.huecoMapa?.nativeElement;
      if (hueco && this.tieneMapa(ficha)) {
        const { width, height } = hueco.getBoundingClientRect();
        this.mapaHoja = await dibujarMapaFicha({ dLatitud: ficha.dLatitud!, dLongitud: ficha.dLongitud! },
          ficha.puntos!, ficha.iRadioKm, width, height);
        this.pintar();
        await hueco.querySelector('img')?.decode().catch(() => undefined);
      }

      const [{ jsPDF }, html2canvas] = await Promise.all([
        import('jspdf'),
        import('html2canvas').then(m => m.default)
      ]);
      const lienzo = await html2canvas(this.hojaImpresion.nativeElement, { scale: 3, backgroundColor: '#ffffff' });
      const pdf = new jsPDF({ unit: 'in', format: [5.5, 8.5] });
      pdf.addImage(lienzo.toDataURL('image/jpeg', 0.92), 'JPEG', 0.35, 0.35, 4.8, 7.8);
      pdf.setProperties({ title: `Ficha de gira · ${this.titulo(ficha.cLugar)}` });

      if (accion === 'descargar') pdf.save(`Ficha de gira - ${this.titulo(ficha.cLugar)}.pdf`);
      else this.imprimirPdf(pdf.output('blob'));
    } catch {
      this.mensajes.push({ rol: 'maiztra', texto: 'No pude generar el PDF de la ficha. Intente de nuevo en un momento.', error: true });
      this.bajarAlFinal();
    } finally {
      this.generandoPdf = false;
      this.pintar();
    }
  }

  // El PDF se imprime desde un iframe oculto: abrir una pestaña después de un await lo
  // bloquea el navegador. El marco se queda hasta la siguiente impresión, porque quitarlo
  // con el diálogo abierto cancela la impresión.
  private imprimirPdf(blob: Blob): void {
    this.quitarMarcoImpresion();
    const url = URL.createObjectURL(blob);
    const marco = document.createElement('iframe');
    marco.id = 'maiztra-marco-impresion';
    marco.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    marco.onload = () => {
      try { marco.contentWindow?.print(); } catch { window.open(url, '_blank'); }
    };
    marco.src = url;
    document.body.appendChild(marco);
  }

  private quitarMarcoImpresion(): void {
    const marco = document.getElementById('maiztra-marco-impresion') as HTMLIFrameElement | null;
    if (!marco) return;
    URL.revokeObjectURL(marco.src);
    marco.remove();
  }

  /**
   * Pinta el componente en el acto. Después de los await del mapa y del PDF el código ya
   * corre fuera de la zona de Angular (medido: 'angular' antes, '<root>' después), así que
   * nada vuelve a pintar solo; sin esto la hoja se fotografiaba sin el <img> del mapa.
   */
  private pintar(): void {
    if (!(this._cdr as ViewRef).destroyed) this._cdr.detectChanges();
  }

  // ==================== FORMATO ====================

  numero(n: number): string { return (n ?? 0).toLocaleString('es-MX'); }

  porcentaje(parte: number, total: number): string {
    if (!total) return '0 %';
    return `${(parte * 100 / total).toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
  }

  fecha(cCorte: string): string {
    const [a, m, d] = (cCorte || '').split('-').map(Number);
    if (!a) return cCorte;
    return new Date(a, m - 1, d).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  // El catálogo trae municipios, localidades y comunidades en mayúsculas.
  titulo(texto: string): string {
    return (texto || '').toLowerCase().split(' ').map((p, i) =>
      i > 0 && PALABRAS_MENORES.includes(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)
    ).join(' ');
  }

  lenguasFicha(f: REDABI_MaiztraFichaGiraDTO): string {
    return f.lenguas.length ? f.lenguas.map(l => `${l.cLengua} (${this.numero(l.iHablantes)})`).join(' · ') : 'Sin hablantes registrados';
  }

  municipiosFicha(f: REDABI_MaiztraFichaGiraDTO): string {
    return f.municipios.map(m => `${this.titulo(m.cMunicipio)} ${m.iComunidades}`).join(' · ');
  }

  private nombreNivel(r: REDABI_MaiztraResumenDTO): string {
    return r.cNivelDesglose === 'Estado' ? 'los estados' : r.cNivelDesglose === 'Municipio' ? 'los municipios' : 'las comunidades';
  }

  private capital(t: string): string { return t.charAt(0).toUpperCase() + t.slice(1); }

  private lista(partes: string[]): string {
    return partes.length < 2 ? partes.join('') : `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`;
  }

  private ordenar(lista: REDABI_MaiztraDesgloseDTO[], campo: 'iMujeres' | 'iHablantes'): REDABI_MaiztraDesgloseDTO[] {
    return [...lista].sort((a, b) => b[campo] - a[campo]);
  }

  private nombreEstado(): string {
    return this.estados.find(e => this.claveNumero(e) === this.iCveEntidadFederativa)?.cNombre || '';
  }

  private nombreMunicipio(): string {
    const m = this.municipios.find(x => this.claveNumero(x) === this.iCveMunicipio);
    return m ? this.titulo(m.cNombre) : '';
  }
}
