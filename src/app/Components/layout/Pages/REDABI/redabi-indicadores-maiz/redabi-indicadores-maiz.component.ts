import { Component, OnInit, OnDestroy, ViewChild, ElementRef, HostListener } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpEventType } from '@angular/common/http';
import { MatDialog } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import Swal from 'sweetalert2';
import { IndicadoresMaizService } from 'src/app/Services/indicadores-maiz.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { PuedeSalirConCambios } from 'src/app/Guard/cambios-sin-guardar.guard';
import {
  IMActividadCatalogoDTO,
  IMCatalogoItemDTO,
  IMCatalogosDTO,
  IMEtapaCatalogoDTO,
  IMInstrumentoDTO,
  IMInstrumentoEtapaDTO
} from 'src/app/Interfaces/REDABI-IM-dto';
import { RedabiIndicadoresMaizTutorialDialogComponent } from './redabi-indicadores-maiz-tutorial-dialog.component';
import { RedabiIndicadoresMaizFinalizarDialogComponent } from './redabi-indicadores-maiz-finalizar-dialog.component';

@Component({
  selector: 'app-redabi-indicadores-maiz',
  templateUrl: './redabi-indicadores-maiz.component.html',
  styleUrls: ['./redabi-indicadores-maiz.component.css'],
  standalone: false
})
export class RedabiIndicadoresMaizComponent implements OnInit, OnDestroy, PuedeSalirConCambios {
  @ViewChild('inputFoto') inputFoto?: ElementRef<HTMLInputElement>;

  iCveParcela = 0;
  iCveCicloQuery: number | null = null;

  cargando = true;
  guardando = false;
  finalizando = false;
  subiendoFoto = false;
  progresoFoto = 0;
  errorFotoRed: string | null = null;
  archivoPendienteReintento: File | null = null;

  sucio = false;
  marcarFaltantes = false;
  ultimoGuardado = '';

  catalogos: IMCatalogosDTO = { ciclos: [], catalogos: [], etapas: [], actividades: [] };
  instrumento: IMInstrumentoDTO | null = null;

  // Catálogos filtrados por tipo
  catTextura: IMCatalogoItemDTO[] = [];
  catPendiente: IMCatalogoItemDTO[] = [];
  catSemilla: IMCatalogoItemDTO[] = [];
  catColor: IMCatalogoItemDTO[] = [];
  catRegimenHidrico: IMCatalogoItemDTO[] = [];
  catSupSiniestrada: IMCatalogoItemDTO[] = [];
  catTipoSiniestro: IMCatalogoItemDTO[] = [];
  catMetodoRiego: IMCatalogoItemDTO[] = [];
  catFuenteAgua: IMCatalogoItemDTO[] = [];
  catFuerza: IMCatalogoItemDTO[] = [];

  etapas: IMEtapaCatalogoDTO[] = [];
  actividadesPorEtapa: { [iCveEtapa: number]: IMActividadCatalogoDTO[] } = {};

  // Estado editable de Sección IV
  gastosMap: { [iCveEtapa: number]: number | null } = {};
  otraActMap: { [iCveEtapa: number]: string } = {};
  actividadesSet = new Set<number>();
  fuerzasMap: { [iCveEtapa: number]: Set<number> } = {};
  siniestrosSet = new Set<number>();

  // Acordeones abiertos
  seccionesAbiertas: { [sec: string]: boolean } = {
    I: false, II: true, III: false, IV: false, V: false, VI: false, VII: false
  };
  etapasAbiertas: { [iCveEtapa: number]: boolean } = {};

  // Foto
  fotoPreviewUrl: string | null = null;
  readonly requisitosFoto: string[] = [
    'Al menos cinco mazorcas representativas de la variedad nativa.',
    'Mazorcas completamente desarrolladas, sin daños importantes por plagas, enfermedades o clima.',
    'Media mazorca con el corte hacia la cámara, para que se vea el número de hileras.',
    'Buena calidad, con luz de día indirecta.',
    'Una escala de referencia, como una regla de 30 cm.',
    'Si es posible, fondo azul mate.',
    'Una etiqueta con municipio, localidad, altitud y nombre local de la variedad.'
  ];

  readonly hoyIso: string;
  readonly inicioAnioIso: string;

  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private dialog: MatDialog,
    private imService: IndicadoresMaizService,
    private utilidadService: UtilidadService
  ) {
    const ahora = new Date();
    const yyyy = ahora.getFullYear();
    const mm = String(ahora.getMonth() + 1).padStart(2, '0');
    const dd = String(ahora.getDate()).padStart(2, '0');
    this.hoyIso = `${yyyy}-${mm}-${dd}`;
    this.inicioAnioIso = `${yyyy}-01-01`;
  }

  ngOnInit(): void {
    this.iCveParcela = Number(this.route.snapshot.paramMap.get('iCveParcela')) || 0;
    const cicloParam = this.route.snapshot.queryParamMap.get('ciclo');
    this.iCveCicloQuery = cicloParam ? Number(cicloParam) : null;

    if (!this.iCveParcela) {
      this.volverLista();
      return;
    }

    this.cargarDatos();
  }

  ngOnDestroy(): void {
    if (this.fotoPreviewUrl) {
      URL.revokeObjectURL(this.fotoPreviewUrl);
    }
    this.destroy$.next();
    this.destroy$.complete();
  }

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.sucio && !this.soloLectura) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  puedeSalir(): boolean | Promise<boolean> {
    if (!this.sucio || this.soloLectura) return true;
    return Swal.fire({
      title: 'Cambios sin guardar',
      text: 'Tienes cambios pendientes en este instrumento. ¿Deseas salir sin guardar?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#611323',
      cancelButtonColor: '#616161',
      confirmButtonText: 'Salir sin guardar',
      cancelButtonText: 'Quedarme'
    }).then(r => r.isConfirmed);
  }

  get soloLectura(): boolean {
    if (!this.instrumento) return true;
    return !this.instrumento.bPuedeEditar || !this.instrumento.bCicloVigente || this.instrumento.bFinalizado;
  }

  get etiquetaEstado(): string {
    if (!this.instrumento) return '';
    if (!this.instrumento.bCicloVigente || !this.instrumento.bPuedeEditar) return 'Solo consulta';
    return this.instrumento.bFinalizado ? 'Finalizado' : 'En captura';
  }

  get ubicacionTexto(): string {
    if (!this.instrumento || this.instrumento.dLatitud == null || this.instrumento.dLongitud == null) return '—';
    return `${Number(this.instrumento.dLatitud).toFixed(4)}, ${Number(this.instrumento.dLongitud).toFixed(4)}`;
  }

  get textoEtiquetaFoto(): string {
    if (!this.instrumento) return '';
    const alt = this.instrumento.dAltitud != null ? `${this.instrumento.dAltitud} msnm` : '— msnm';
    const vari = (this.instrumento.cVariedad || '').trim() || '—';
    return `${this.instrumento.cMunicipio || '—'} · ${this.instrumento.cLocalidad || '—'} · ${alt} · ${vari}`;
  }

  get inversionTotal(): number {
    return this.etapas.reduce((acc, e) => {
      const v = this.gastosMap[e.iCveEtapa];
      return acc + (v != null && !isNaN(Number(v)) ? Number(v) : 0);
    }, 0);
  }

  get produccionEstimada(): number | null {
    if (!this.instrumento) return null;
    const sup = Number(this.instrumento.dSuperficieCosechada);
    const rend = Number(this.instrumento.dRendimientoKgHa);
    if (!sup || !rend || isNaN(sup) || isNaN(rend)) return null;
    return Number(((sup * rend) / 1000).toFixed(2));
  }

  get sumaDestinos(): number {
    if (!this.instrumento) return 0;
    return (Number(this.instrumento.iPctAutoconsumo) || 0)
      + (Number(this.instrumento.iPctIntercambio) || 0)
      + (Number(this.instrumento.iPctVenta) || 0);
  }

  get esColorOtro(): boolean {
    const item = this.catColor.find(c => c.iCveCatalogo === this.instrumento?.iCveColor);
    return !!item?.bPideCual;
  }

  get esSinSiniestro(): boolean {
    const item = this.catSupSiniestrada.find(c => c.iCveCatalogo === this.instrumento?.iCveSupSiniestrada);
    return !!item && item.cDescripcion.toLowerCase() === 'sin siniestro';
  }

  get esSiniestroOtro(): boolean {
    if (this.esSinSiniestro) return false;
    return this.catTipoSiniestro.some(t => t.bPideCual && this.siniestrosSet.has(t.iCveCatalogo));
  }

  get tieneGastoRiego(): boolean {
    const etapaRiego = this.etapas.find(e => e.cClave === 'riego' || e.iCveEtapa === 6);
    if (!etapaRiego) return false;
    const g = this.gastosMap[etapaRiego.iCveEtapa];
    return g != null && Number(g) > 0;
  }

  get esFuenteOtra(): boolean {
    if (!this.tieneGastoRiego) return false;
    const item = this.catFuenteAgua.find(f => f.iCveCatalogo === this.instrumento?.iCveFuenteAgua);
    return !!item?.bPideCual;
  }

  get tieneVenta(): boolean {
    return (Number(this.instrumento?.iPctVenta) || 0) > 0;
  }

  get avisoRendimientoAlto(): string {
    const r = Number(this.instrumento?.dRendimientoKgHa);
    return r > 15000 ? 'Revise: más de 15,000 kg/ha es poco común.' : '';
  }

  get seccionesCompletas(): number {
    return ['II', 'III', 'IV', 'V', 'VI', 'VII'].filter(s => this.pendientesSeccion(s).length === 0).length;
  }

  cargarDatos(): void {
    this.cargando = true;
    this.imService.Catalogos(true).pipe(takeUntil(this.destroy$)).subscribe({
      next: (resCat) => {
        if (resCat.status && resCat.value) {
          this.catalogos = resCat.value;
          this.clasificarCatalogos();
        }
        this.cargarInstrumento();
      },
      error: () => {
        this.cargando = false;
        this.utilidadService.mostrarAlerta('No se pudieron cargar los catálogos del instrumento.', 'Error');
      }
    });
  }

  private clasificarCatalogos(): void {
    const porTipo = (tipo: string) => (this.catalogos.catalogos || []).filter(c => c.cTipo === tipo);
    this.catTextura = porTipo('TEXTURA');
    this.catPendiente = porTipo('PENDIENTE');
    this.catSemilla = porTipo('SEMILLA');
    this.catColor = porTipo('COLOR');
    this.catRegimenHidrico = porTipo('REGIMEN_HIDRICO');
    this.catSupSiniestrada = porTipo('SUP_SINIESTRADA');
    this.catTipoSiniestro = porTipo('TIPO_SINIESTRO');
    this.catMetodoRiego = porTipo('METODO_RIEGO');
    this.catFuenteAgua = porTipo('FUENTE_AGUA');
    this.catFuerza = porTipo('FUERZA');

    this.etapas = this.catalogos.etapas || [];
    this.actividadesPorEtapa = {};
    for (const e of this.etapas) {
      this.actividadesPorEtapa[e.iCveEtapa] = (this.catalogos.actividades || []).filter(a => a.iCveEtapa === e.iCveEtapa);
    }
  }

  private cargarInstrumento(): void {
    this.imService.Instrumento(this.iCveParcela, this.iCveCicloQuery).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.cargando = false;
        if (!res.status || !res.value) {
          this.utilidadService.mostrarAlerta(res.msg || 'No se pudo cargar el instrumento.', 'Error');
          return;
        }
        this.instrumento = res.value;
        this.hidratarEstado(res.value);
        if (this.instrumento.cFileIdFoto && this.instrumento.iCveInstrumento > 0) {
          this.cargarFotoPreview(this.instrumento.iCveInstrumento);
        }
      },
      error: () => {
        this.cargando = false;
        this.utilidadService.mostrarAlerta('Error de conexión al cargar el instrumento.', 'Error');
      }
    });
  }

  private hidratarEstado(inst: IMInstrumentoDTO): void {
    if (inst.dFechaSiembra) inst.dFechaSiembra = String(inst.dFechaSiembra).slice(0, 10);
    if (inst.dFechaCosecha) inst.dFechaCosecha = String(inst.dFechaCosecha).slice(0, 10);

    this.gastosMap = {};
    this.otraActMap = {};
    this.fuerzasMap = {};
    for (const e of this.etapas) {
      this.gastosMap[e.iCveEtapa] = null;
      this.otraActMap[e.iCveEtapa] = '';
      this.fuerzasMap[e.iCveEtapa] = new Set<number>();
    }

    for (const et of (inst.etapas || [])) {
      this.gastosMap[et.iCveEtapa] = et.dGastoHa != null ? Number(et.dGastoHa) : null;
      this.otraActMap[et.iCveEtapa] = et.cOtraActividad || '';
    }

    this.actividadesSet = new Set<number>(inst.actividades || []);
    for (const f of (inst.fuerzas || [])) {
      if (!this.fuerzasMap[f.iCveEtapa]) this.fuerzasMap[f.iCveEtapa] = new Set<number>();
      this.fuerzasMap[f.iCveEtapa].add(f.iCveFuerza);
    }

    this.siniestrosSet = new Set<number>(inst.siniestros || []);
    this.sucio = false;
    this.marcarFaltantes = false;

    // La hora de la base viene en la zona del servidor; solo se muestra la del guardado hecho en esta sesión.
    this.ultimoGuardado = '';
  }

  private cargarFotoPreview(iCveInstrumento: number): void {
    this.imService.DescargarFotoBlob(iCveInstrumento).pipe(takeUntil(this.destroy$)).subscribe({
      next: (blob) => {
        if (this.fotoPreviewUrl) URL.revokeObjectURL(this.fotoPreviewUrl);
        this.fotoPreviewUrl = URL.createObjectURL(blob);
      },
      error: () => {
        // Silencioso: la foto existe en Drive pero puede fallar la red temporalmente
      }
    });
  }

  marcarCambio(): void {
    if (!this.soloLectura) {
      this.sucio = true;
    }
  }

  onColorChange(): void {
    if (!this.esColorOtro && this.instrumento) this.instrumento.cColorOtro = '';
    this.marcarCambio();
  }

  onSupSiniestradaChange(): void {
    if (this.esSinSiniestro) {
      this.siniestrosSet.clear();
      if (this.instrumento) this.instrumento.cSiniestroOtro = '';
    }
    this.marcarCambio();
  }

  toggleSiniestro(id: number, checked: boolean): void {
    if (this.soloLectura || this.esSinSiniestro) return;
    if (checked) this.siniestrosSet.add(id);
    else this.siniestrosSet.delete(id);
    if (!this.esSiniestroOtro && this.instrumento) this.instrumento.cSiniestroOtro = '';
    this.marcarCambio();
  }

  toggleActividad(iCveEtapa: number, iCveActividad: number, checked: boolean): void {
    if (this.soloLectura) return;
    if (checked) this.actividadesSet.add(iCveActividad);
    else this.actividadesSet.delete(iCveActividad);
    if (!this.etapaPideCual(iCveEtapa)) this.otraActMap[iCveEtapa] = '';
    this.marcarCambio();
  }

  toggleFuerza(iCveEtapa: number, iCveFuerza: number, checked: boolean): void {
    if (this.soloLectura) return;
    if (!this.fuerzasMap[iCveEtapa]) this.fuerzasMap[iCveEtapa] = new Set<number>();
    if (checked) this.fuerzasMap[iCveEtapa].add(iCveFuerza);
    else this.fuerzasMap[iCveEtapa].delete(iCveFuerza);
    this.marcarCambio();
  }

  onGastoChange(e: IMEtapaCatalogoDTO): void {
    if ((e.cClave === 'riego' || e.iCveEtapa === 6) && !this.tieneGastoRiego && this.instrumento) {
      this.instrumento.iCveMetodoRiego = null;
      this.instrumento.iCveFuenteAgua = null;
      this.instrumento.cFuenteOtra = '';
    }
    this.marcarCambio();
  }

  onFuenteAguaChange(): void {
    if (!this.esFuenteOtra && this.instrumento) this.instrumento.cFuenteOtra = '';
    this.marcarCambio();
  }

  onVentaChange(): void {
    if (!this.tieneVenta && this.instrumento) this.instrumento.dPrecioVentaKg = null;
    this.marcarCambio();
  }

  etapaPideCual(iCveEtapa: number): boolean {
    const acts = this.actividadesPorEtapa[iCveEtapa] || [];
    return acts.some(a => a.bPideCual && this.actividadesSet.has(a.iCveActividad));
  }

  contarActividadesEtapa(iCveEtapa: number): number {
    const acts = this.actividadesPorEtapa[iCveEtapa] || [];
    return acts.filter(a => this.actividadesSet.has(a.iCveActividad)).length;
  }

  resumenEtapa(e: IMEtapaCatalogoDTO): string {
    const n = this.contarActividadesEtapa(e.iCveEtapa);
    const g = this.gastosMap[e.iCveEtapa];
    const txtActs = n ? `${n} marcada${n > 1 ? 's' : ''}` : 'nada marcado';
    const txtGasto = g == null || String(g) === '' ? 'sin gasto' : `${this.formatearDinero(Number(g))}/ha`;
    return `· ${txtActs} · ${txtGasto}`;
  }

  desplegarTodasEtapas(abrir: boolean): void {
    for (const e of this.etapas) {
      this.etapasAbiertas[e.iCveEtapa] = abrir;
    }
  }

  irASiguiente(actual: string, siguiente: string): void {
    this.seccionesAbiertas[actual] = false;
    this.seccionesAbiertas[siguiente] = true;
    setTimeout(() => {
      document.getElementById(`sec-${siguiente}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  }

  // ==================== VALIDACIONES EN VIVO ====================

  errorCampo(id: string): string {
    const inst = this.instrumento;
    if (!inst) return '';
    const req = (condVacio: boolean) => (this.marcarFaltantes && condVacio ? 'Campo obligatorio.' : '');

    switch (id) {
      case 'alt':
        if (inst.dAltitud == null || String(inst.dAltitud) === '') return req(true);
        return Number(inst.dAltitud) < 0 || Number(inst.dAltitud) > 5700 ? 'La altitud va de 0 a 5,700 msnm.' : '';
      case 'textura': return req(!inst.iCveTextura);
      case 'pendiente': return req(!inst.iCvePendiente);
      case 'fSiembra':
        if (!inst.dFechaSiembra) return req(true);
        if (inst.dFechaSiembra < this.inicioAnioIso || inst.dFechaSiembra > this.hoyIso)
          return `Solo fechas de ${this.hoyIso.slice(0, 4)} y hasta hoy.`;
        return '';
      case 'fCosecha':
        if (!inst.dFechaCosecha) return req(true);
        if (inst.dFechaCosecha < this.inicioAnioIso || inst.dFechaCosecha > this.hoyIso)
          return `Solo fechas de ${this.hoyIso.slice(0, 4)} y hasta hoy.`;
        if (inst.dFechaSiembra && inst.dFechaCosecha <= inst.dFechaSiembra)
          return 'La cosecha debe ser después de la siembra.';
        return '';
      case 'semilla': return req(!inst.iCveSemilla);
      case 'colorSem': return req(!inst.iCveColor);
      case 'colorCual': return this.esColorOtro ? req(!(inst.cColorOtro || '').trim()) : '';
      case 'variedad': return req(!(inst.cVariedad || '').trim());
      case 'hidrico': return req(!inst.iCveRegimenHidrico);
      case 'pctSin':
        if (!inst.iCveSupSiniestrada) return req(true);
        if (!this.esSinSiniestro && this.siniestrosSet.size === 0) return 'Marque el tipo de siniestro.';
        return '';
      case 'sinCual': return this.esSiniestroOtro ? req(!(inst.cSiniestroOtro || '').trim()) : '';
      case 'metodoR': return this.tieneGastoRiego ? req(!inst.iCveMetodoRiego) : '';
      case 'fuenteR': return this.tieneGastoRiego ? req(!inst.iCveFuenteAgua) : '';
      case 'fuenteCual': return this.esFuenteOtra ? req(!(inst.cFuenteOtra || '').trim()) : '';
      case 'supCos':
        if (inst.dSuperficieCosechada == null || String(inst.dSuperficieCosechada) === '') return req(true);
        if (Number(inst.dSuperficieCosechada) < 0) return 'No puede ser negativo.';
        if (Number(inst.dSuperficieCosechada) > Number(inst.dSuperficie))
          return `El predio tiene ${inst.dSuperficie} ha.`;
        return '';
      case 'rend':
        if (inst.dRendimientoKgHa == null || String(inst.dRendimientoKgHa) === '') return req(true);
        if (Number(inst.dRendimientoKgHa) < 0) return 'No puede ser negativo.';
        return '';
      case 'pAuto':
        if (Number(inst.iPctAutoconsumo) < 0 || Number(inst.iPctAutoconsumo) > 100) return 'Va de 0 a 100%.';
        if (this.sumaDestinos !== 100) return `Los tres destinos suman ${this.sumaDestinos}%; deben sumar 100%.`;
        return '';
      case 'pInter':
        return Number(inst.iPctIntercambio) < 0 || Number(inst.iPctIntercambio) > 100 ? 'Va de 0 a 100%.' : '';
      case 'pVenta':
        return Number(inst.iPctVenta) < 0 || Number(inst.iPctVenta) > 100 ? 'Va de 0 a 100%.' : '';
      case 'precio':
        if (!this.tieneVenta) return '';
        if (inst.dPrecioVentaKg == null || String(inst.dPrecioVentaKg) === '') return req(true);
        return Number(inst.dPrecioVentaKg) < 0 ? 'No puede ser negativo.' : '';
      case 'otrosIng':
        return inst.dOtrosIngresos != null && Number(inst.dOtrosIngresos) < 0 ? 'No puede ser negativo.' : '';
      case 'foto':
        return req(!inst.cFileIdFoto);
      default:
        return '';
    }
  }

  errorGastoEtapa(e: IMEtapaCatalogoDTO): string {
    const g = this.gastosMap[e.iCveEtapa];
    if (g == null || String(g) === '') return this.marcarFaltantes ? 'Campo obligatorio.' : '';
    const n = Number(g);
    if (n < 0) return 'No puede ser negativo.';
    if (n > 0 && this.contarActividadesEtapa(e.iCveEtapa) === 0) return 'Marque al menos una actividad.';
    if (n > 0 && e.bPideFuerza && (!this.fuerzasMap[e.iCveEtapa] || this.fuerzasMap[e.iCveEtapa].size === 0))
      return 'Marque la fuerza de trabajo.';
    return '';
  }

  errorOtraEtapa(e: IMEtapaCatalogoDTO): string {
    if (!this.etapaPideCual(e.iCveEtapa)) return '';
    return this.marcarFaltantes && !(this.otraActMap[e.iCveEtapa] || '').trim() ? 'Campo obligatorio.' : '';
  }

  pendientesSeccion(sec: string): string[] {
    const inst = this.instrumento;
    if (!inst) return [];
    const prev = this.marcarFaltantes;
    this.marcarFaltantes = true;
    const p: string[] = [];

    if (sec === 'II') {
      for (const id of ['alt', 'textura', 'pendiente']) if (this.errorCampo(id)) p.push(id);
    } else if (sec === 'III') {
      for (const id of ['fSiembra', 'fCosecha', 'semilla', 'colorSem', 'colorCual', 'variedad', 'hidrico', 'pctSin', 'sinCual'])
        if (this.errorCampo(id)) p.push(id);
    } else if (sec === 'IV') {
      for (const e of this.etapas) {
        if (this.errorGastoEtapa(e)) p.push(`g-${e.iCveEtapa}`);
        if (this.errorOtraEtapa(e)) p.push(`o-${e.iCveEtapa}`);
      }
      for (const id of ['metodoR', 'fuenteR', 'fuenteCual']) if (this.errorCampo(id)) p.push(id);
    } else if (sec === 'V') {
      for (const id of ['supCos', 'rend']) if (this.errorCampo(id)) p.push(id);
    } else if (sec === 'VI') {
      for (const id of ['pAuto', 'pInter', 'pVenta', 'precio', 'otrosIng']) if (this.errorCampo(id)) p.push(id);
    } else if (sec === 'VII') {
      if (this.errorCampo('foto')) p.push('foto');
    }

    this.marcarFaltantes = prev;
    return p;
  }

  irAPrimerPendiente(sec: string, ev: Event): void {
    ev.preventDefault();
    ev.stopPropagation();
    const pend = this.pendientesSeccion(sec);
    if (!pend.length) return;
    this.seccionesAbiertas[sec] = true;
    const id = pend[0];
    if (id.startsWith('g-') || id.startsWith('o-')) {
      const idEtapa = Number(id.slice(2));
      this.etapasAbiertas[idEtapa] = true;
    }
    setTimeout(() => {
      const domId = id === 'foto' ? 'btnFotoIm' : `fld-${id}`;
      const el = document.getElementById(domId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus({ preventScroll: true });
      }
    }, 60);
  }

  // ==================== GUARDAR / FINALIZAR / REABRIR ====================

  private construirPayload(): IMInstrumentoDTO {
    const inst = this.instrumento!;
    const etapasDto: IMInstrumentoEtapaDTO[] = this.etapas
      .filter(e => this.gastosMap[e.iCveEtapa] != null && String(this.gastosMap[e.iCveEtapa]) !== '')
      .map(e => ({
        iCveEtapa: e.iCveEtapa,
        dGastoHa: Number(this.gastosMap[e.iCveEtapa]),
        cOtraActividad: this.etapaPideCual(e.iCveEtapa) ? (this.otraActMap[e.iCveEtapa] || '').trim() : null
      }));

    const fuerzasDto: { iCveEtapa: number; iCveFuerza: number }[] = [];
    for (const e of this.etapas) {
      if (!e.bPideFuerza) continue;
      const set = this.fuerzasMap[e.iCveEtapa];
      if (set) {
        set.forEach(f => fuerzasDto.push({ iCveEtapa: e.iCveEtapa, iCveFuerza: f }));
      }
    }

    return {
      ...inst,
      etapas: etapasDto,
      actividades: Array.from(this.actividadesSet),
      fuerzas: fuerzasDto,
      siniestros: this.esSinSiniestro ? [] : Array.from(this.siniestrosSet)
    };
  }

  guardar(callbackOk?: () => void): void {
    if (!this.instrumento || this.soloLectura || this.guardando) return;
    this.guardando = true;
    const payload = this.construirPayload();

    this.imService.Guardar(this.instrumento.iCveInstrumento, payload).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.guardando = false;
        if (res.status) {
          this.sucio = false;
          this.ultimoGuardado = new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
          if (callbackOk) {
            callbackOk();
          } else {
            this.utilidadService.mostrarAlerta('Avance guardado correctamente.', 'Éxito');
          }
        } else {
          this.utilidadService.mostrarAlerta(res.msg || 'No se pudo guardar el avance.', 'Error');
        }
      },
      error: () => {
        this.guardando = false;
        // Tolerar sin red: conservar lo capturado en pantalla y avisar (#137)
        this.utilidadService.mostrarAlerta('Sin conexión o error de red. Tus datos siguen en pantalla; vuelve a intentar Guardar.', 'Advertencia');
      }
    });
  }

  iniciarFinalizar(): void {
    if (!this.instrumento || this.soloLectura) return;
    this.marcarFaltantes = true;

    const seccionesConError: string[] = [];
    let totalPendientes = 0;
    let primerId = '';
    let primeraSec = '';

    for (const sec of ['II', 'III', 'IV', 'V', 'VI', 'VII']) {
      const pend = this.pendientesSeccion(sec);
      if (pend.length > 0) {
        seccionesConError.push(sec);
        this.seccionesAbiertas[sec] = true;
        totalPendientes += pend.length;
        if (!primerId) {
          primerId = pend[0];
          primeraSec = sec;
        }
      }
    }

    if (totalPendientes > 0) {
      this.utilidadService.mostrarAlerta(
        `Faltan o hay que revisar ${totalPendientes} campo${totalPendientes > 1 ? 's' : ''} en la${seccionesConError.length > 1 ? 's secciones' : ' sección'} ${seccionesConError.join(', ')}.`,
        'Advertencia'
      );
      if (primerId.startsWith('g-') || primerId.startsWith('o-')) {
        this.etapasAbiertas[Number(primerId.slice(2))] = true;
      }
      setTimeout(() => {
        const domId = primerId === 'foto' ? 'btnFotoIm' : `fld-${primerId}`;
        const el = document.getElementById(domId) || document.getElementById(`sec-${primeraSec}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el?.focus({ preventScroll: true });
      }, 60);
      return;
    }

    const conGasto = this.etapas.filter(e => Number(this.gastosMap[e.iCveEtapa]) > 0).length;
    const filas = [
      { etiqueta: 'Secciones', valor: 'Las 6 completas' },
      { etiqueta: 'Etapas con gasto', valor: `${conGasto} de ${this.etapas.length}` },
      { etiqueta: 'Inversión total', valor: `${this.formatearDinero(this.inversionTotal)} por ha` },
      { etiqueta: 'Superficie cosechada', valor: `${this.instrumento.dSuperficieCosechada} ha` },
      { etiqueta: 'Producción estimada', valor: this.produccionEstimada != null ? `${this.produccionEstimada} t` : 'Sin rendimiento' },
      { etiqueta: 'Destinos', valor: 'Suma 100%' },
      { etiqueta: 'Foto de mazorcas', valor: 'Cargada' }
    ];

    this.dialog.open(RedabiIndicadoresMaizFinalizarDialogComponent, {
      width: '540px',
      maxWidth: '95vw',
      data: { filas }
    }).afterClosed().subscribe((confirmado: boolean) => {
      if (!confirmado) return;
      this.guardar(() => this.ejecutarFinalizar());
    });
  }

  private ejecutarFinalizar(): void {
    if (!this.instrumento) return;
    this.finalizando = true;
    this.imService.Finalizar(this.instrumento.iCveInstrumento).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.finalizando = false;
        if (res.status) {
          this.instrumento!.bFinalizado = true;
          this.sucio = false;
          this.utilidadService.mostrarAlerta('Instrumento finalizado.', 'Éxito');
        } else {
          this.utilidadService.mostrarAlerta(res.msg || 'No se pudo finalizar el instrumento.', 'Advertencia');
        }
      },
      error: () => {
        this.finalizando = false;
        this.utilidadService.mostrarAlerta('Error de conexión al finalizar el instrumento.', 'Error');
      }
    });
  }

  reabrirParaEdicion(): void {
    if (!this.instrumento || !this.instrumento.bFinalizado || !this.instrumento.bPuedeEditar) return;
    this.imService.Reabrir(this.instrumento.iCveInstrumento).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        if (res.status) {
          this.instrumento!.bFinalizado = false;
          this.utilidadService.mostrarAlerta('Instrumento abierto para edición.', 'Información');
        } else {
          this.utilidadService.mostrarAlerta(res.msg || 'No se pudo reabrir el instrumento.', 'Error');
        }
      },
      error: () => {
        this.utilidadService.mostrarAlerta('Error de conexión al reabrir el instrumento.', 'Error');
      }
    });
  }

  // ==================== FOTO DE MAZORCAS (#138) ====================

  clicBotonFoto(): void {
    if (this.soloLectura || this.subiendoFoto) return;
    if (this.imService.tutorialFotoVistoEnSesion) {
      this.inputFoto?.nativeElement.click();
      return;
    }

    this.dialog.open(RedabiIndicadoresMaizTutorialDialogComponent, {
      width: '620px',
      maxWidth: '95vw',
      disableClose: false,
      panelClass: 'im-dialog-sin-padding',
      data: {
        municipio: this.instrumento?.cMunicipio || '—',
        localidad: this.instrumento?.cLocalidad || '—',
        altitud: this.instrumento?.dAltitud != null ? String(this.instrumento.dAltitud) : '—',
        variedad: (this.instrumento?.cVariedad || '').trim() || '—'
      }
    }).afterClosed().subscribe((terminado: boolean) => {
      if (terminado) {
        this.imService.tutorialFotoVistoEnSesion = true;
        this.inputFoto?.nativeElement.click();
      } else {
        this.utilidadService.mostrarAlerta('Para subir la foto hay que terminar el tutorial.', 'Información');
      }
    });
  }

  async onArchivoFotoSeleccionado(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !this.instrumento) return;

    if (!file.type.startsWith('image/') && !/\.heic$/i.test(file.name)) {
      this.utilidadService.mostrarAlerta('Elija una imagen (foto).', 'Advertencia');
      return;
    }

    let archivoListo = file;
    try {
      archivoListo = await this.redimensionarImagen(file, 2000);
    } catch {
      // Si el navegador no decodifica HEIC en canvas, se sube el original (el back valida firma de bytes)
      archivoListo = file;
    }

    if (archivoListo.size > 10 * 1024 * 1024) {
      this.utilidadService.mostrarAlerta('La imagen supera los 10 MB permitidos.', 'Advertencia');
      return;
    }

    this.subirArchivoFoto(archivoListo);
  }

  reintentarSubidaFoto(): void {
    if (this.archivoPendienteReintento) {
      this.subirArchivoFoto(this.archivoPendienteReintento);
    }
  }

  private subirArchivoFoto(file: File): void {
    if (!this.instrumento) return;
    this.subiendoFoto = true;
    this.progresoFoto = 0;
    this.errorFotoRed = null;
    this.archivoPendienteReintento = file;

    this.imService.SubirFotoConProgreso(this.instrumento.iCveInstrumento, file).pipe(takeUntil(this.destroy$)).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.UploadProgress && event.total) {
          this.progresoFoto = Math.round((100 * event.loaded) / event.total);
        } else if (event.type === HttpEventType.Response) {
          this.subiendoFoto = false;
          const body = event.body;
          if (body?.status && body.value) {
            this.instrumento!.cFileIdFoto = body.value.cFileIdFoto;
            this.instrumento!.cNombreArchivoFoto = body.value.cNombreArchivoFoto;
            this.instrumento!.dFechaFoto = body.value.dFechaFoto;
            this.archivoPendienteReintento = null;
            if (this.fotoPreviewUrl) URL.revokeObjectURL(this.fotoPreviewUrl);
            this.fotoPreviewUrl = URL.createObjectURL(file);
            this.utilidadService.mostrarAlerta('Foto de mazorcas subida correctamente.', 'Éxito');
          } else {
            this.errorFotoRed = body?.msg || 'No se pudo subir la foto.';
          }
        }
      },
      error: () => {
        this.subiendoFoto = false;
        this.errorFotoRed = 'Error de red al subir la foto. Puede reintentar sin volver a elegirla.';
      }
    });
  }

  private redimensionarImagen(file: File, maxLado: number): Promise<File> {
    return new Promise((resolve, reject) => {
      if (/\.heic$/i.test(file.name)) {
        resolve(file);
        return;
      }
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const { width, height } = img;
        if (width <= maxLado && height <= maxLado) {
          resolve(file);
          return;
        }
        const escala = maxLado / Math.max(width, height);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(width * escala);
        canvas.height = Math.round(height * escala);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          blob => {
            if (!blob) { resolve(file); return; }
            const nombre = file.name.replace(/\.[^.]+$/, '') + '.jpg';
            resolve(new File([blob], nombre, { type: 'image/jpeg' }));
          },
          'image/jpeg',
          0.86
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('No se pudo decodificar la imagen'));
      };
      img.src = url;
    });
  }

  formatearDinero(v: number): string {
    return '$' + (v || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  volverLista(): void {
    this.router.navigate(['/pages/REDABI_IndicadoresMaiz']);
  }

  trackByCatalogo(_i: number, item: IMCatalogoItemDTO): number { return item.iCveCatalogo; }
  trackByEtapa(_i: number, item: IMEtapaCatalogoDTO): number { return item.iCveEtapa; }
  trackByActividad(_i: number, item: IMActividadCatalogoDTO): number { return item.iCveActividad; }
}
