import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatDialog } from '@angular/material/dialog';
import { SelectionModel } from '@angular/cdk/collections';
import { REDABICatCargoTecnicoDTO } from 'src/app/Interfaces/REDABI-cat-cargo-tecnico-dto';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { ModalCargoComponent } from './modal-cargo.component';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-cat-cargo-tecnico',
  templateUrl: './cat-cargo-tecnico.component.html',
  styleUrl: './cat-cargo-tecnico.component.css',
  standalone: false
})
export class CatCargoTecnicoComponent implements OnInit, AfterViewInit {
  displayedColumns: string[] = ['select', 'cDescCargoTecnico', 'bActivo', 'acciones'];
  dataListaCargos = new MatTableDataSource<REDABICatCargoTecnicoDTO>();
  selection = new SelectionModel<REDABICatCargoTecnicoDTO>(true, []);
  @ViewChild(MatPaginator) paginacionTabla: MatPaginator;
  loading: boolean = false;
  mostrarInactivos: boolean = true; // Por defecto mostramos todos según solicitud

  constructor(
    private _dialog: MatDialog,
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService
  ) { }

  ngOnInit(): void {
    this.obtenerCargos();
  }

  ngAfterViewInit(): void {
    this.dataListaCargos.paginator = this.paginacionTabla;
  }

  obtenerCargos() {
    this.loading = true;
    const bActivo = this.mostrarInactivos ? undefined : true;
    this._catalogosService.Leer_Lista_REDABI_CatCargoTecnico(bActivo).subscribe({
      next: (data) => {
        if (data.status) {
          this.dataListaCargos.data = data.value;
        } else {
          this._utilidadService.mostrarAlerta("No se encontraron datos", "Oops!");
        }
      },
      error: (e) => {
        console.error(e);
      },
      complete: () => {
        this.loading = false;
      }
    });
  }

  aplicarFiltroTabla(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataListaCargos.filter = filterValue.trim().toLowerCase();
    if (this.dataListaCargos.paginator) {
      this.dataListaCargos.paginator.firstPage();
    }
  }

  /** Se si el número de elementos seleccionados coincide con el número total de filas. */
  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.dataListaCargos.data.length;
    return numSelected === numRows;
  }

  /** Selecciona todas las filas si no están todas seleccionadas; de lo contrario, limpia la selección. */
  toggleAllRows() {
    if (this.isAllSelected()) {
      this.selection.clear();
      return;
    }

    this.selection.select(...this.dataListaCargos.data);
  }

  /** La etiqueta para la casilla de verificación en la fila pasada */
  checkboxLabel(row?: REDABICatCargoTecnicoDTO): string {
    if (!row) {
      return `${this.isAllSelected() ? 'deselect' : 'select'} all`;
    }
    return `${this.selection.isSelected(row) ? 'deselect' : 'select'} row ${row.iCveCargoTecnico + 1}`;
  }

  nuevoCargo() {
    this._dialog.open(ModalCargoComponent, {
      disableClose: true,
      width: '500px'
    }).afterClosed().subscribe(resultado => {
      if (resultado === "true") this.obtenerCargos();
    });
  }

  editarCargo(cargo: REDABICatCargoTecnicoDTO) {
    this._dialog.open(ModalCargoComponent, {
      disableClose: true,
      data: cargo,
      width: '500px'
    }).afterClosed().subscribe(resultado => {
      if (resultado === "true") this.obtenerCargos();
    });
  }

  eliminarCargo(cargo: REDABICatCargoTecnicoDTO) {
    Swal.fire({
      title: '¿Desea desactivar el cargo?',
      text: cargo.cDescCargoTecnico,
      icon: 'warning',
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, desactivar',
      cancelButtonText: 'No, volver',
      showCancelButton: true
    }).then((resultado) => {
      if (resultado.isConfirmed) {
        const cargoEditado = { ...cargo, bActivo: false };
        this._catalogosService.REDABI_CatCargoTecnico_Upsert(cargoEditado).subscribe({
          next: (data) => {
            if (data.status) {
              this._utilidadService.mostrarAlerta("El cargo fue desactivado", "Listo!");
              this.obtenerCargos();
            } else {
              this._utilidadService.mostrarAlerta("No se pudo desactivar el cargo", "Error");
            }
          }
        });
      }
    });
  }

  reactivarCargo(cargo: REDABICatCargoTecnicoDTO) {
    Swal.fire({
      title: '¿Desea reactivar el cargo?',
      text: cargo.cDescCargoTecnico,
      icon: 'question',
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, reactivar',
      cancelButtonText: 'No, volver',
      showCancelButton: true
    }).then((resultado) => {
      if (resultado.isConfirmed) {
        const cargoEditado = { ...cargo, bActivo: true };
        this._catalogosService.REDABI_CatCargoTecnico_Upsert(cargoEditado).subscribe({
          next: (data) => {
            if (data.status) {
              this._utilidadService.mostrarAlerta("El cargo fue reactivado", "Listo!");
              this.obtenerCargos();
            } else {
              this._utilidadService.mostrarAlerta("No se pudo reactivar el cargo", "Error");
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
      text: `Se desactivarán ${seleccionados.length} cargos técnicos.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, desactivar todos',
      cancelButtonText: 'Cancelar'
    });

    if (confirmacion.isConfirmed) {
      this.loading = true;
      let errores = 0;

      for (const cargo of seleccionados) {
        try {
          const res = await this._catalogosService.REDABI_CatCargoTecnico_Upsert({ ...cargo, bActivo: false }).toPromise();
          if (!res?.status) errores++;
        } catch (e) {
          errores++;
        }
      }

      this.loading = false;
      if (errores === 0) {
        this._utilidadService.mostrarAlerta("Todos los cargos fueron desactivados", "Éxito");
      } else {
        this._utilidadService.mostrarAlerta(`Se procesaron con errores (${errores})`, "Aviso");
      }
      this.selection.clear();
      this.obtenerCargos();
    }
  }
}
