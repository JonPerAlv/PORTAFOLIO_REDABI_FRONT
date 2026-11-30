import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { JcfService } from 'src/app/Services/jcf.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';

/**
 * Padrón de bajas ya confirmadas por la reconciliación.
 *
 * El alcance sale del rol, igual que el resto del módulo: el técnico ve sus jóvenes, el
 * enlace su entidad, la encargada el país. Los contadores se calculan al cargar y no en
 * getters del template, que se recalcularían en cada ciclo de detección de cambios.
 */
@Component({
  selector: 'app-jcf-padron-bajas',
  templateUrl: './jcf-padron-bajas.component.html',
  styleUrls: ['./jcf-padron-bajas.component.css'],
  standalone: false
})
export class JCF_PadronBajasComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  cargando: boolean = false;
  bajas: any[] = [];
  bajasFiltradas: any[] = [];
  entidad: string = '';
  alcance: string = '';

  desde: string = '';
  hasta: string = '';
  filtroOrigen: string = 'TODAS';

  conteos = {
    total: 0,
    solicitadas: 0,
    externas: 0
  };

  private iCveEntidad: number = 0;
  private iCveTecnico: number = 0;
  private rol: string = '';

  constructor(
    private _jcfService: JcfService,
    private _util: UtilidadService
  ) {}

  ngOnInit(): void {
    const usr = this._util.obtenerSesionUsuarioStorage();
    this.rol = usr?.cDescRol || '';
    this.entidad = usr?.cDescEntidadFederativa || '';
    this.iCveEntidad = usr?.iCveEntidadFederativa || 0;
    this.iCveTecnico = usr?.iCveTecnico || 0;

    if (this.esTecnico()) {
      this.alcance = 'Sus jóvenes';
    } else if (this.esEnlace()) {
      this.alcance = this.entidad || 'Su entidad';
    } else {
      this.alcance = 'Nacional';
    }

    this.cargarBajas();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  esEncargada(): boolean {
    return this.rol.includes('Encargada') || this.rol.includes('Admin');
  }

  esEnlace(): boolean {
    return this.rol.includes('Enlace');
  }

  esTecnico(): boolean {
    return this.rol.includes('Tecnico') || this.rol.includes('Tutor');
  }

  cargarBajas(): void {
    this.cargando = true;

    const estadoId = this.esEncargada() ? undefined : (this.esEnlace() ? this.iCveEntidad : undefined);
    const tecnicoId = this.esTecnico() ? this.iCveTecnico : undefined;

    this._jcfService.padronBajas(estadoId, tecnicoId, this.desde || undefined, this.hasta || undefined)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.cargando = false;
          this.bajas = res.status && res.value ? res.value : [];
          this.calcularConteos();
          this.aplicarFiltroOrigen();
          if (!res.status) {
            this._util.mostrarAlerta('No se pudo obtener el padrón de bajas: ' + res.msg, 'Error');
          }
        },
        error: () => {
          this.cargando = false;
          this.bajas = [];
          this.bajasFiltradas = [];
          this._util.mostrarAlerta('Error de servidor al obtener el padrón de bajas.', 'Error');
        }
      });
  }

  private calcularConteos(): void {
    this.conteos.total = this.bajas.length;
    this.conteos.externas = this.bajas.filter((b) => b.bEsBajaExterna).length;
    this.conteos.solicitadas = this.conteos.total - this.conteos.externas;
  }

  /**
   * El origen se filtra en el cliente porque el conjunto ya está en memoria, pero se
   * calcula al cambiar el filtro y no en un getter del template: ahí se recalcularía en
   * cada ciclo de detección de cambios.
   */
  aplicarFiltroOrigen(): void {
    if (this.filtroOrigen === 'SOLICITADAS') {
      this.bajasFiltradas = this.bajas.filter((b) => !b.bEsBajaExterna);
    } else if (this.filtroOrigen === 'EXTERNAS') {
      this.bajasFiltradas = this.bajas.filter((b) => !!b.bEsBajaExterna);
    } else {
      this.bajasFiltradas = this.bajas;
    }
  }

  limpiarFechas(): void {
    this.desde = '';
    this.hasta = '';
    this.cargarBajas();
  }

  trackPorBaja(_indice: number, baja: any): number {
    return baja.iCveSolicitudBaja;
  }
}
