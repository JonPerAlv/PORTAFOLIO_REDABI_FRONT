import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { MaiztraService } from 'src/app/Services/maiztra.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { REDABI_MaiztraResumenDTO } from 'src/app/Interfaces/REDABI-maiztra-resumen-dto';

interface BarraLengua {
  cLengua: string;
  iHablantes: number;
  ancho: string;
}

// Circunferencia del anillo de la gráfica de mujeres (r = 54).
const CIRCUNFERENCIA = 2 * Math.PI * 54;

/**
 * Inicio de Dirección General (APB-DG): bienvenida con La Maíztra, tres tarjetas
 * nacionales y el mapa por estado. Todas las cifras salen de Maiztra/Resumen, con el mismo
 * universo que el chat, para que la pantalla y las respuestas nunca se contradigan.
 */
@Component({
  selector: 'app-inicio-direccion',
  templateUrl: './inicio-direccion.component.html',
  styleUrls: ['./inicio-direccion.component.css'],
  standalone: false
})
export class InicioDireccionComponent implements OnInit, OnDestroy {
  nombre: string = '';
  conPreguntaLibre: boolean = true;
  saludo: string = '';
  fecha: string = '';

  nacional: REDABI_MaiztraResumenDTO | null = null;
  cargando: boolean = true;
  error: boolean = false;

  // Calculado al cargar, no en getters del template.
  pctMujeres: string = '';
  arcoMujeres: string = '';
  pctHablantes: string = '';
  lenguasTop: BarraLengua[] = [];

  private destroy$ = new Subject<void>();

  constructor(
    private _maiztraService: MaiztraService,
    private _utilidadServicio: UtilidadService
  ) { }

  ngOnInit(): void {
    const usuario = this._utilidadServicio.obtenerSesionUsuarioStorage();
    this.ponerNombre(usuario);
    this.conPreguntaLibre = usuario?.iCveRol !== 22;
    // El login no trae cNombrePersona; Usuario/Detalle sí (mismo recurso que mig-tecnico-inicio).
    if (!usuario?.cNombrePersona && usuario?.iCveUsuario) {
      this._utilidadServicio.detalleUsuario(usuario.iCveUsuario)
        .pipe(takeUntil(this.destroy$))
        .subscribe((res: any) => { if (res?.status && res.value?.cNombrePersona) this.ponerNombre(res.value); });
    }
    const ahora = new Date();
    const h = ahora.getHours();
    this.saludo = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
    this.fecha = ahora.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    this.cargar();
  }

  // Misma fuente que la barra superior (layout.component), en tipo título en vez de mayúsculas.
  private ponerNombre(usuario: any): void {
    let completo: string = usuario?.cNombrePersona || usuario?.cNombreCompleto
      || `${usuario?.cNombre || ''} ${usuario?.cPrimerApellido || ''} ${usuario?.cSegundoApellido || ''}`.trim();
    if (!completo || completo.includes('@')) completo = usuario?.cUsuario?.includes('@') ? '' : (usuario?.cUsuario || '');
    this.nombre = completo.toLocaleLowerCase('es-MX').replace(/(^|\s)\S/g, c => c.toLocaleUpperCase('es-MX'));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  cargar(): void {
    this.cargando = true;
    this.error = false;
    this._maiztraService.Resumen()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          this.cargando = false;
          if (!res?.status) { this.error = true; return; }
          this.nacional = res.value;
          this.calcular(res.value);
        },
        error: () => { this.cargando = false; this.error = true; }
      });
  }

  numero(n: number): string { return (n ?? 0).toLocaleString('es-MX'); }

  trackPorLengua(_: number, l: BarraLengua): string { return l.cLengua; }

  private porcentaje(parte: number, total: number): string {
    if (!total) return '0 %';
    return `${(parte * 100 / total).toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
  }

  private calcular(r: REDABI_MaiztraResumenDTO): void {
    this.pctMujeres = this.porcentaje(r.iMujeres, r.iProductores);
    const proporcion = r.iProductores ? r.iMujeres / r.iProductores : 0;
    this.arcoMujeres = `${(proporcion * CIRCUNFERENCIA).toFixed(1)} ${CIRCUNFERENCIA.toFixed(1)}`;
    this.pctHablantes = this.porcentaje(r.iHablantes, r.iProductores);
    const max = r.lenguas[0]?.iHablantes || 1;
    this.lenguasTop = r.lenguas.slice(0, 3).map(l => ({
      cLengua: l.cLengua, iHablantes: l.iHablantes, ancho: `${(l.iHablantes * 100 / max).toFixed(1)}%`
    }));
  }
}
