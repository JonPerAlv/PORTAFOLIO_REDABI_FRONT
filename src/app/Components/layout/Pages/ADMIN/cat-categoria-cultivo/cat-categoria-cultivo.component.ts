import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatDialog } from '@angular/material/dialog';
import { SelectionModel } from '@angular/cdk/collections';
import { REDABICatCategoriaCultivoDTO } from 'src/app/Interfaces/REDABI-cat-categoria-cultivo-dto';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { ModalCategoriaComponent } from './modal-categoria.component';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-cat-categoria-cultivo',
  templateUrl: './cat-categoria-cultivo.component.html',
  styleUrl: './cat-categoria-cultivo.component.css',
  standalone: false
})
export class CatCategoriaCultivoComponent implements OnInit, AfterViewInit {
  displayedColumns: string[] = ['select', 'cDescCategoriaCultivo', 'bActivo', 'acciones'];
  dataListaCategorias = new MatTableDataSource<REDABICatCategoriaCultivoDTO>();
  selection = new SelectionModel<REDABICatCategoriaCultivoDTO>(true, []);
  @ViewChild(MatPaginator) paginacionTabla: MatPaginator;
  loading: boolean = false;
  mostrarInactivos: boolean = true;

  constructor(
    private _dialog: MatDialog,
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService
  ) { }

  ngOnInit(): void {
    this.obtenerCategorias();
  }

  ngAfterViewInit(): void {
    this.dataListaCategorias.paginator = this.paginacionTabla;
  }

  obtenerCategorias() {
    this.loading = true;
    const bActivo = this.mostrarInactivos ? undefined : true;
    this._catalogosService.Leer_Lista_REDABI_CatCategoriaCultivo(bActivo).subscribe({
      next: (data) => {
        if (data.status) {
          this.dataListaCategorias.data = data.value;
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
    this.dataListaCategorias.filter = filterValue.trim().toLowerCase();
    if (this.dataListaCategorias.paginator) {
      this.dataListaCategorias.paginator.firstPage();
    }
  }

  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.dataListaCategorias.data.length;
    return numSelected === numRows;
  }

  toggleAllRows() {
    if (this.isAllSelected()) {
      this.selection.clear();
      return;
    }
    this.selection.select(...this.dataListaCategorias.data);
  }

  checkboxLabel(row?: REDABICatCategoriaCultivoDTO): string {
    if (!row) {
      return `${this.isAllSelected() ? 'deselect' : 'select'} all`;
    }
    return `${this.selection.isSelected(row) ? 'deselect' : 'select'} row ${row.iCveCategoriaCultivo + 1}`;
  }

  nuevaCategoria() {
    this._dialog.open(ModalCategoriaComponent, {
      disableClose: true,
      width: '500px'
    }).afterClosed().subscribe(resultado => {
      if (resultado === "true") this.obtenerCategorias();
    });
  }

  editarCategoria(categoria: REDABICatCategoriaCultivoDTO) {
    this._dialog.open(ModalCategoriaComponent, {
      disableClose: true,
      data: categoria,
      width: '500px'
    }).afterClosed().subscribe(resultado => {
      if (resultado === "true") this.obtenerCategorias();
    });
  }

  eliminarCategoria(categoria: REDABICatCategoriaCultivoDTO) {
    Swal.fire({
      title: '¿Desea desactivar la categoría?',
      text: categoria.cDescCategoriaCultivo,
      icon: 'warning',
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, desactivar',
      cancelButtonText: 'No, volver',
      showCancelButton: true
    }).then((resultado) => {
      if (resultado.isConfirmed) {
        const itemEditado = { ...categoria, bActivo: false };
        this._catalogosService.REDABI_CatCategoriaCultivo_Upsert(itemEditado).subscribe({
          next: (data) => {
            if (data.status) {
              this._utilidadService.mostrarAlerta("La categoría fue desactivada", "Listo!");
              this.obtenerCategorias();
            } else {
              this._utilidadService.mostrarAlerta("No se pudo desactivar", "Error");
            }
          }
        });
      }
    });
  }

  reactivarCategoria(categoria: REDABICatCategoriaCultivoDTO) {
    Swal.fire({
      title: '¿Desea reactivar la categoría?',
      text: categoria.cDescCategoriaCultivo,
      icon: 'question',
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, reactivar',
      cancelButtonText: 'No, volver',
      showCancelButton: true
    }).then((resultado) => {
      if (resultado.isConfirmed) {
        const itemEditado = { ...categoria, bActivo: true };
        this._catalogosService.REDABI_CatCategoriaCultivo_Upsert(itemEditado).subscribe({
          next: (data) => {
            if (data.status) {
              this._utilidadService.mostrarAlerta("La categoría fue reactivada", "Listo!");
              this.obtenerCategorias();
            } else {
              this._utilidadService.mostrarAlerta("No se pudo reactivar", "Error");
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
      text: `Se desactivarán ${seleccionados.length} categorías.`,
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

      for (const item of seleccionados) {
        try {
          const res = await this._catalogosService.REDABI_CatCategoriaCultivo_Upsert({ ...item, bActivo: false }).toPromise();
          if (!res?.status) errores++;
        } catch (e) {
          errores++;
        }
      }

      this.loading = false;
      if (errores === 0) {
        this._utilidadService.mostrarAlerta("Todas las categorías fueron desactivadas", "Éxito");
      } else {
        this._utilidadService.mostrarAlerta(`Se procesaron con errores (${errores})`, "Aviso");
      }
      this.selection.clear();
      this.obtenerCategorias();
    }
  }
}
