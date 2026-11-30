import { Component, OnInit, OnDestroy, ViewChild, AfterViewInit } from '@angular/core';
import { Router } from '@angular/router';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { IndicadoresMaizService } from 'src/app/Services/indicadores-maiz.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { IMCicloDTO, IMModuloDTO } from 'src/app/Interfaces/REDABI-IM-dto';

@Component({
  selector: 'app-redabi-indicadores-maiz-lista',
  templateUrl: './redabi-indicadores-maiz-lista.component.html',
  styleUrls: ['./redabi-indicadores-maiz-lista.component.css'],
  standalone: false
})
export class RedabiIndicadoresMaizListaComponent implements OnInit, AfterViewInit, OnDestroy {
  displayedColumns: string[] = [
    'cNombreComunidad',
    'cNombrePredio',
    'cClaveMAIC',
    'cMunicipio',
    'dSuperficie',
    'estado',
    'avance',
    'acciones'
  ];

  dataSource = new MatTableDataSource<IMModuloDTO>([]);
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  ciclos: IMCicloDTO[] = [];
  modulosTodos: IMModuloDTO[] = [];
  entidadesDisponibles: { id: number; nombre: string }[] = [];
  tecnicosDisponibles: { id: number; nombre: string }[] = [];
  comunidadesDisponibles: { id: number; nombre: string }[] = [];

  filtroCiclo: number | null = null;
  filtroEntidad: number | null = null;
  filtroTecnico: number | null = null;
  filtroComunidad: number | null = null;
  filtroEstado: string = 'TODOS';
  busqueda: string = '';

  cargando = false;
  totalModulos = 0;
  totalSinIniciar = 0;
  totalEnCaptura = 0;
  totalFinalizados = 0;

  private destroy$ = new Subject<void>();

  constructor(
    private router: Router,
    private imService: IndicadoresMaizService,
    private utilidadService: UtilidadService
  ) { }

  ngOnInit(): void {
    this.cargarCatalogosYModulos();
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  cargarCatalogosYModulos(): void {
    this.cargando = true;
    this.imService.Catalogos(true).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        if (res.status && res.value) {
          this.ciclos = res.value.ciclos || [];
          const vigente = this.ciclos.find(c => c.bVigente);
          this.filtroCiclo = vigente ? vigente.iCveCiclo : (this.ciclos[0]?.iCveCiclo ?? null);
        }
        this.cargarModulos();
      },
      error: () => {
        this.cargarModulos();
      }
    });
  }

  cargarModulos(): void {
    this.cargando = true;
    this.imService.Modulos(this.filtroCiclo).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        this.cargando = false;
        if (res.status && Array.isArray(res.value)) {
          this.modulosTodos = res.value;
          this.actualizarOpcionesFiltros();
          this.aplicarFiltros();
        } else {
          this.modulosTodos = [];
          this.aplicarFiltros();
        }
      },
      error: () => {
        this.cargando = false;
        this.utilidadService.mostrarAlerta('No se pudo cargar el listado de módulos.', 'Error');
      }
    });
  }

  onCicloChange(): void {
    this.filtroEntidad = null;
    this.filtroTecnico = null;
    this.filtroComunidad = null;
    this.cargarModulos();
  }

  actualizarOpcionesFiltros(): void {
    const entMap = new Map<number, string>();
    const tecMap = new Map<number, string>();
    const comMap = new Map<number, string>();

    for (const m of this.modulosTodos) {
      if (m.iCveEntidadFederativa && m.cEntidad) entMap.set(m.iCveEntidadFederativa, m.cEntidad);
      if (m.iCveTecnico && m.cTecnico) tecMap.set(m.iCveTecnico, m.cTecnico);
      if (m.iCveComunidad && m.cNombreComunidad) comMap.set(m.iCveComunidad, m.cNombreComunidad);
    }

    this.entidadesDisponibles = Array.from(entMap, ([id, nombre]) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre));
    this.tecnicosDisponibles = Array.from(tecMap, ([id, nombre]) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre));
    this.comunidadesDisponibles = Array.from(comMap, ([id, nombre]) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre));
  }

  aplicarFiltros(): void {
    const q = (this.busqueda || '').trim().toLowerCase();

    const filtrados = this.modulosTodos.filter(m => {
      if (this.filtroEntidad && m.iCveEntidadFederativa !== this.filtroEntidad) return false;
      if (this.filtroTecnico && m.iCveTecnico !== this.filtroTecnico) return false;
      if (this.filtroComunidad && m.iCveComunidad !== this.filtroComunidad) return false;

      if (this.filtroEstado === 'SIN_INICIAR' && m.bIniciado) return false;
      if (this.filtroEstado === 'EN_CAPTURA' && (!m.bIniciado || m.bFinalizado)) return false;
      if (this.filtroEstado === 'FINALIZADO' && !m.bFinalizado) return false;

      if (q) {
        const texto = `${m.cNombrePredio || ''} ${m.cClaveMAIC || ''} ${m.cNombreComunidad || ''} ${m.cMunicipio || ''} ${m.cTecnico || ''}`.toLowerCase();
        if (!texto.includes(q)) return false;
      }
      return true;
    });

    this.totalModulos = filtrados.length;
    this.totalFinalizados = filtrados.filter(x => x.bFinalizado).length;
    this.totalEnCaptura = filtrados.filter(x => x.bIniciado && !x.bFinalizado).length;
    this.totalSinIniciar = filtrados.filter(x => !x.bIniciado).length;

    this.dataSource.data = filtrados;
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  obtenerEtiquetaEstado(m: IMModuloDTO): string {
    if (m.bFinalizado) return 'Finalizado';
    if (m.bIniciado) return 'En captura';
    return 'Sin iniciar';
  }

  obtenerClaseEstado(m: IMModuloDTO): string {
    if (m.bFinalizado) return 'im-chip-ok';
    if (m.bIniciado) return 'im-chip-aviso';
    return 'im-chip-gris';
  }

  obtenerTextoBoton(m: IMModuloDTO): string {
    if (!m.bPuedeCapturar || !m.bCicloVigente || m.bFinalizado) return 'Ver';
    return m.bIniciado ? 'Continuar' : 'Llenar';
  }

  obtenerIconoBoton(m: IMModuloDTO): string {
    if (!m.bPuedeCapturar || !m.bCicloVigente || m.bFinalizado) return 'visibility';
    return m.bIniciado ? 'edit_note' : 'play_arrow';
  }

  abrirInstrumento(m: IMModuloDTO): void {
    this.router.navigate(['/pages/REDABI_IndicadoresMaiz', m.iCveParcela], {
      queryParams: this.filtroCiclo ? { ciclo: this.filtroCiclo } : {}
    });
  }

  trackById(_index: number, item: { id: number }): number {
    return item.id;
  }

  trackByCiclo(_index: number, item: IMCicloDTO): number {
    return item.iCveCiclo;
  }
}
