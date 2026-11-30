import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatDialog } from '@angular/material/dialog';
import { SelectionModel } from '@angular/cdk/collections';
import { REDABICatLenguaIndigenaDTO } from 'src/app/Interfaces/REDABI-cat-lengua-indigena-dto';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { ModalLenguaIndigenaComponent } from './modal-lengua-indigena.component';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-cat-lengua-indigena',
  templateUrl: './cat-lengua-indigena.component.html',
  styleUrl: './cat-lengua-indigena.component.css',
  standalone: false
})
export class CatLenguaIndigenaComponent implements OnInit, AfterViewInit {
  displayedColumns: string[] = ['select', 'cDescLenguaIndigena', 'bActivo', 'acciones'];
  dataListaLenguas = new MatTableDataSource<REDABICatLenguaIndigenaDTO>();
  selection = new SelectionModel<REDABICatLenguaIndigenaDTO>(true, []);
  @ViewChild(MatPaginator) paginacionTabla!: MatPaginator;
  loading: boolean = false;

  constructor(
    private _dialog: MatDialog,
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService
  ) { }

  ngOnInit(): void {
    this.obtenerLenguas();
  }

  ngAfterViewInit(): void {
    this.dataListaLenguas.paginator = this.paginacionTabla;
  }

  obtenerLenguas() {
    this.loading = true;
    this._catalogosService.Leer_Lista_REDABI_CatLenguaIndigena().subscribe({
      next: (data) => {
        if (data.status) {
          this.dataListaLenguas.data = data.value;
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
    this.dataListaLenguas.filter = filterValue.trim().toLowerCase();
    if (this.dataListaLenguas.paginator) {
      this.dataListaLenguas.paginator.firstPage();
    }
  }

  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.dataListaLenguas.data.length;
    return numSelected === numRows;
  }

  toggleAllRows() {
    if (this.isAllSelected()) {
      this.selection.clear();
      return;
    }
    this.selection.select(...this.dataListaLenguas.data);
  }

  checkboxLabel(row?: REDABICatLenguaIndigenaDTO): string {
    if (!row) {
      return `${this.isAllSelected() ? 'deselect' : 'select'} all`;
    }
    return `${this.selection.isSelected(row) ? 'deselect' : 'select'} row ${row.iCveLenguaIndigena! + 1}`;
  }

  nuevaLengua() {
    this._dialog.open(ModalLenguaIndigenaComponent, {
      disableClose: true,
      width: '500px'
    }).afterClosed().subscribe(resultado => {
      if (resultado === "true") this.obtenerLenguas();
    });
  }

  editarLengua(lengua: REDABICatLenguaIndigenaDTO) {
    this._dialog.open(ModalLenguaIndigenaComponent, {
      disableClose: true,
      data: lengua,
      width: '500px'
    }).afterClosed().subscribe(resultado => {
      if (resultado === "true") this.obtenerLenguas();
    });
  }

  eliminarLengua(lengua: REDABICatLenguaIndigenaDTO) {
    Swal.fire({
      title: '¿Desea desactivar la lengua indígena?',
      text: lengua.cDescLenguaIndigena,
      icon: 'warning',
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, desactivar',
      cancelButtonText: 'No, volver',
      showCancelButton: true
    }).then((resultado) => {
      if (resultado.isConfirmed) {
        const itemEditado = { ...lengua, bActivo: false };
        this._catalogosService.REDABI_Editar_CatLenguaIndigena(itemEditado).subscribe({
          next: (data) => {
            if (data.status) {
              this._utilidadService.mostrarAlerta("La lengua fue desactivada", "Listo!");
              this.obtenerLenguas();
            } else {
              this._utilidadService.mostrarAlerta("No se pudo desactivar", "Error");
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
      text: `Se desactivarán ${seleccionados.length} lenguas indígenas.`,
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
          const res = await this._catalogosService.REDABI_Editar_CatLenguaIndigena({ ...item, bActivo: false }).toPromise();
          if (!res?.status) errores++;
        } catch (e) {
          errores++;
        }
      }

      this.loading = false;
      if (errores === 0) {
        this._utilidadService.mostrarAlerta("Todas las lenguas fueron desactivadas", "Éxito");
      } else {
        this._utilidadService.mostrarAlerta(`Se procesaron con errores (${errores})`, "Aviso");
      }
      this.selection.clear();
      this.obtenerLenguas();
    }
  }
}
