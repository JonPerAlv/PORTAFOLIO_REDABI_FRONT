import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import { RevisionService } from 'src/app/Services/revision.service';
import {
  REDABIAsignacionCoordinadorDTO, REDABIAsignacionTecnicoDTO, REDABIAsignacionTecnicosDTO
} from 'src/app/Interfaces/REDABI-asignacion-cz-dto';

/**
 * Reparte los técnicos de un estado entre sus Coordinadores de Zona. Cada comunidad en
 * revisión le llega al CZ de su técnico; si el técnico no tiene CZ, nadie la revisa,
 * por eso arriba se cuentan los técnicos y las comunidades sin CZ.
 */
@Component({
  selector: 'app-admin-asignacion-cz',
  templateUrl: './admin-asignacion-cz.component.html',
  styleUrls: ['./admin-asignacion-cz.component.css'],
  standalone: false
})
export class AdminAsignacionCzComponent implements OnInit, OnDestroy {

  private destroy$: Subject<void> = new Subject<void>();

  listaEntidades: any[] = [];
  idEntidad: number | null = null;
  cargando: boolean = false;
  guardando: boolean = false;

  coordinadores: REDABIAsignacionCoordinadorDTO[] = [];
  tecnicos: REDABIAsignacionTecnicoDTO[] = [];
  idCoordinador: number | null = null;
  seleccion: Set<number> = new Set<number>();
  filtroTecnico: string = '';
  tecnicosVisibles: REDABIAsignacionTecnicoDTO[] = [];

  iTecnicosSinCZ: number = 0;
  iComunidadesSinCZ: number = 0;

  constructor(
    private _revisionService: RevisionService,
    private _unidadesService: UnidadesService,
    private _utilidadService: UtilidadService
  ) {}

  ngOnInit(): void {
    this._unidadesService.Leer_CatEntidadFederativa().pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => { if (res.status) { this.listaEntidades = res.value || []; } }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  cargar(): void {
    if (!this.idEntidad) { return; }
    this.cargando = true;
    this._revisionService.TecnicosCZ(this.idEntidad).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.cargando = false;
        if (this._utilidadService.hayErrorApi(res, 'Asignación')) { return; }
        const datos: REDABIAsignacionTecnicosDTO = res.value;
        this.coordinadores = datos.coordinadores || [];
        this.tecnicos = datos.tecnicos || [];
        this.iTecnicosSinCZ = this.tecnicos.filter(t => !t.iCveUsuario).length;
        this.iComunidadesSinCZ = this.tecnicos.filter(t => !t.iCveUsuario).reduce((s, t) => s + t.iComunidadesEnRevision, 0);
        if (!this.coordinadores.some(c => c.iCveUsuario === this.idCoordinador)) {
          this.idCoordinador = this.coordinadores[0]?.iCveUsuario ?? null;
        }
        this.elegirCoordinador(this.idCoordinador);
      },
      error: () => {
        this.cargando = false;
        this._utilidadService.mostrarAlerta('No se pudo cargar la asignación.', 'Error');
      }
    });
  }

  elegirCoordinador(id: number | null): void {
    this.idCoordinador = id;
    this.seleccion = new Set(this.tecnicos.filter(t => id && t.iCveUsuario === id).map(t => t.iCveTecnico));
    this.filtrar();
  }

  /** Busca por nombre del técnico o por su municipio. */
  filtrar(): void {
    const texto = this.filtroTecnico.trim().toLowerCase();
    this.tecnicosVisibles = texto
      ? this.tecnicos.filter(t => `${t.cNombreTecnico || ''} ${t.cMunicipio || ''}`.toLowerCase().includes(texto))
      : this.tecnicos;
  }

  ocupadoPorOtro(t: REDABIAsignacionTecnicoDTO): boolean {
    return !!t.iCveUsuario && t.iCveUsuario !== this.idCoordinador;
  }

  alternar(t: REDABIAsignacionTecnicoDTO): void {
    if (this.ocupadoPorOtro(t)) { return; }
    this.seleccion.has(t.iCveTecnico) ? this.seleccion.delete(t.iCveTecnico) : this.seleccion.add(t.iCveTecnico);
  }

  guardar(): void {
    if (!this.idEntidad || !this.idCoordinador) { return; }
    this.guardando = true;
    this._revisionService.GuardarTecnicosCZ(this.idCoordinador, this.idEntidad, Array.from(this.seleccion))
      .pipe(takeUntil(this.destroy$)).subscribe({
        next: (res) => {
          this.guardando = false;
          if (this._utilidadService.hayErrorApi(res, 'Asignación')) { return; }
          this._utilidadService.MostrarMensajeAccionOK('Asignación guardada');
          this.cargar();
        },
        error: () => {
          this.guardando = false;
          this._utilidadService.mostrarAlerta('No se pudo guardar la asignación.', 'Error');
        }
      });
  }

  trackByUsuario(_: number, c: REDABIAsignacionCoordinadorDTO): number { return c.iCveUsuario; }
  trackByTecnico(_: number, t: REDABIAsignacionTecnicoDTO): number { return t.iCveTecnico; }
  trackByIndice(i: number): number { return i; }
}
