import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatDialog } from '@angular/material/dialog';
import { SelectionModel } from '@angular/cdk/collections';
import { REDABICatUniversidadDTO } from 'src/app/Interfaces/REDABI-cat-universidad-dto';
import { CatEntidadFederativaDTO } from 'src/app/Interfaces/cat-entidad-federativa-dto';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { ModalUniversidadComponent } from './modal-universidad.component';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-cat-universidad',
  templateUrl: './cat-universidad.component.html',
  styleUrl: './cat-universidad.component.css',
  standalone: false
})
export class CatUniversidadComponent implements OnInit, AfterViewInit {
  displayedColumns: string[] = ['select', 'cDescUniversidad', 'cRazonSocial', 'cDescEntidadFederativa', 'bActivo', 'acciones'];
  dataListaUniversidades = new MatTableDataSource<REDABICatUniversidadDTO>();
  selection = new SelectionModel<REDABICatUniversidadDTO>(true, []);
  @ViewChild(MatPaginator) paginacionTabla: MatPaginator;
  @ViewChild(MatSort) matSort: MatSort;
  
  loading: boolean = false;
  mostrarInactivos: boolean = false;
  listaEntidades: CatEntidadFederativaDTO[] = [];
  entidadSeleccionada: number | null = null;

  constructor(
    private _dialog: MatDialog,
    private _catalogosService: CatalogosService,
    private _unidadesService: UnidadesService,
    private _utilidadService: UtilidadService
  ) { }

  ngOnInit(): void {
    this.cargarEntidades();
    this.obtenerUniversidades();
  }

  ngAfterViewInit(): void {
    this.dataListaUniversidades.paginator = this.paginacionTabla;
    this.dataListaUniversidades.sort = this.matSort;
    // Sort por defecto: Entidad Federativa ascendente
    if (this.matSort) {
      this.matSort.sort({ id: 'cDescEntidadFederativa', start: 'asc', disableClear: true });
    }
  }

  cargarEntidades() {
    this._unidadesService.Leer_CatEntidadFederativa_Todas().subscribe({
      next: (data) => {
        if (data.status) this.listaEntidades = data.value;
      }
    });
  }

  obtenerUniversidades() {
    this.loading = true;
    const estatus = this.mostrarInactivos ? undefined : true;
    
    this._catalogosService.Leer_Lista_REDABI_CatUniversidad(this.entidadSeleccionada || undefined, estatus).subscribe({
      next: (data) => {
        if (data.status && Array.isArray(data.value)) {
          this.dataListaUniversidades.data = data.value;
          if (this.paginacionTabla) {
            this.dataListaUniversidades.paginator = this.paginacionTabla;
          }
          if (this.matSort) {
            this.dataListaUniversidades.sort = this.matSort;
          }
        } else {
          this.dataListaUniversidades.data = [];
        }
      },
      error: (e) => {
        console.error(e);
        this._utilidadService.mostrarAlerta("Error al cargar datos", "Error");
      },
      complete: () => {
        this.loading = false;
      }
    });
  }

  aplicarFiltroTabla(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataListaUniversidades.filter = filterValue.trim().toLowerCase();
    if (this.dataListaUniversidades.paginator) {
      this.dataListaUniversidades.paginator.firstPage();
    }
  }

  toggleInactivos() {
    this.mostrarInactivos = !this.mostrarInactivos;
    this.obtenerUniversidades();
  }

  filtrarPorEntidad(entidadId: any) {
    this.entidadSeleccionada = entidadId;
    this.obtenerUniversidades();
  }

  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.dataListaUniversidades.data.length;
    return numSelected === numRows;
  }

  toggleAllRows() {
    if (this.isAllSelected()) {
      this.selection.clear();
      return;
    }
    this.selection.select(...this.dataListaUniversidades.data);
  }

  checkboxLabel(row?: REDABICatUniversidadDTO): string {
    if (!row) {
      return `${this.isAllSelected() ? 'deselect' : 'select'} all`;
    }
    return `${this.selection.isSelected(row) ? 'deselect' : 'select'} row ${row.iCveUniversidad + 1}`;
  }

  nuevaUniversidad() {
    this._dialog.open(ModalUniversidadComponent, {
      disableClose: true,
      width: '600px'
    }).afterClosed().subscribe(resultado => {
      if (resultado === "true") this.obtenerUniversidades();
    });
  }

  editarUniversidad(univ: REDABICatUniversidadDTO) {
    this._dialog.open(ModalUniversidadComponent, {
      disableClose: true,
      data: univ,
      width: '600px'
    }).afterClosed().subscribe(resultado => {
      if (resultado === "true") this.obtenerUniversidades();
    });
  }

  cambiarEstatus(univ: REDABICatUniversidadDTO, nuevoEstatus: boolean) {
    const accion = nuevoEstatus ? 'reactivar' : 'desactivar';
    Swal.fire({
      title: `¿Desea ${accion} la universidad?`,
      text: univ.cDescUniversidad,
      icon: 'question',
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: `Sí, ${accion}`,
      cancelButtonText: 'No, volver',
      showCancelButton: true
    }).then((resultado) => {
      if (resultado.isConfirmed) {
        const editado = { ...univ, bActivo: nuevoEstatus };
        this._catalogosService.REDABI_CatUniversidad_Upsert(editado).subscribe({
          next: (data) => {
            if (data.status) {
              this._utilidadService.mostrarAlerta(`La universidad fue ${nuevoEstatus ? 'reactivada' : 'desactivada'}`, "Listo!");
              this.obtenerUniversidades();
            } else {
              this._utilidadService.mostrarAlerta(`No se pudo ${accion} la universidad`, "Error");
            }
          }
        });
      }
    });
  }

  async desactivarSeleccionados() {
    const seleccionados = this.selection.selected;
    if (seleccionados.length === 0) return;

    const confirmacion = await Swal.fire({
      title: '¿Desactivar seleccionados?',
      text: `Se desactivarán ${seleccionados.length} universidades.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, desactivar todas',
      cancelButtonText: 'Cancelar'
    });

    if (confirmacion.isConfirmed) {
      this.loading = true;
      let errores = 0;

      for (const item of seleccionados) {
        try {
          const res = await this._catalogosService.REDABI_CatUniversidad_Upsert({ ...item, bActivo: false }).toPromise();
          if (!res?.status) errores++;
        } catch (e) {
          errores++;
        }
      }

      this.loading = false;
      if (errores === 0) {
        this._utilidadService.mostrarAlerta("Todas las universidades fueron desactivadas", "Éxito");
      } else {
        this._utilidadService.mostrarAlerta(`Se procesaron con errores (${errores})`, "Aviso");
      }
      this.selection.clear();
      this.obtenerUniversidades();
    }
  }

  importarDesdeCSV() {
    Swal.fire({
      title: '¿Importar Universidades?',
      text: "Se leerá el archivo Universidades.csv del servidor. Esto puede duplicar datos si ya existen.",
      icon: 'info',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, importar',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        this.loading = true;
        this._catalogosService.Seed_REDABI_CatUniversidad().subscribe({
          next: (data) => {
            if (data.status) {
              this._utilidadService.mostrarAlerta("Importación completada correctamente", "Éxito");
              this.obtenerUniversidades();
            } else {
              this._utilidadService.mostrarAlerta("Error al importar: " + data.msg, "Error");
            }
          },
          error: (e) => {
            this._utilidadService.mostrarAlerta("Error de conexión al servidor", "Error");
          },
          complete: () => {
            this.loading = false;
          }
        });
      }
    });
  }
}
