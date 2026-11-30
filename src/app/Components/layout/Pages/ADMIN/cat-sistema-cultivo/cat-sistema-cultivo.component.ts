import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatDialog } from '@angular/material/dialog';
import { SelectionModel } from '@angular/cdk/collections';
import { REDABICatCultivoSistemaDTO } from 'src/app/Interfaces/REDABI-cat-cultivo-sistema-dto';
import { REDABICatCategoriaCultivoDTO } from 'src/app/Interfaces/REDABI-cat-categoria-cultivo-dto';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { ModalSistemaCultivoComponent } from './modal-sistema-cultivo.component';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-cat-sistema-cultivo',
  templateUrl: './cat-sistema-cultivo.component.html',
  styleUrl: './cat-sistema-cultivo.component.css',
  standalone: false
})
export class CatSistemaCultivoComponent implements OnInit, AfterViewInit {
  displayedColumns: string[] = ['select', 'cDescCultivoSistema', 'cDescCategoriaCultivo', 'bActivo', 'acciones'];
  dataListaSistemas = new MatTableDataSource<REDABICatCultivoSistemaDTO>();
  selection = new SelectionModel<REDABICatCultivoSistemaDTO>(true, []);
  @ViewChild(MatPaginator) paginacionTabla!: MatPaginator;
  loading: boolean = false;
  listaCategorias: REDABICatCategoriaCultivoDTO[] = [];

  constructor(
    private _dialog: MatDialog,
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService
  ) { }

  ngOnInit(): void {
    this.cargarCategorias();
    this.obtenerSistemas();
  }

  ngAfterViewInit(): void {
    this.dataListaSistemas.paginator = this.paginacionTabla;
  }

  cargarCategorias() {
    this._catalogosService.Leer_Lista_REDABI_CatCategoriaCultivo().subscribe({
      next: (data) => {
        if (data.status) {
          this.listaCategorias = data.value;
        }
      }
    });
  }

  obtenerSistemas() {
    this.loading = true;
    this._catalogosService.Leer_Lista_REDABI_CatCultivoSistemaCompleto().subscribe({
      next: (data) => {
        if (data.status) {
          this.dataListaSistemas.data = data.value;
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
    this.dataListaSistemas.filter = filterValue.trim().toLowerCase();
    if (this.dataListaSistemas.paginator) {
      this.dataListaSistemas.paginator.firstPage();
    }
  }

  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.dataListaSistemas.data.length;
    return numSelected === numRows;
  }

  toggleAllRows() {
    if (this.isAllSelected()) {
      this.selection.clear();
      return;
    }
    this.selection.select(...this.dataListaSistemas.data);
  }

  checkboxLabel(row?: REDABICatCultivoSistemaDTO): string {
    if (!row) {
      return `${this.isAllSelected() ? 'deselect' : 'select'} all`;
    }
    return `${this.selection.isSelected(row) ? 'deselect' : 'select'} row ${row.iCveCultivoSistema! + 1}`;
  }

  nuevoSistema() {
    this._dialog.open(ModalSistemaCultivoComponent, {
      disableClose: true,
      width: '600px',
      data: { categorias: this.listaCategorias }
    }).afterClosed().subscribe(resultado => {
      if (resultado === "true") this.obtenerSistemas();
    });
  }

  editarSistema(sistema: REDABICatCultivoSistemaDTO) {
    this._dialog.open(ModalSistemaCultivoComponent, {
      disableClose: true,
      data: { sistema: sistema, categorias: this.listaCategorias },
      width: '600px'
    }).afterClosed().subscribe(resultado => {
      if (resultado === "true") this.obtenerSistemas();
    });
  }

  eliminarSistema(sistema: REDABICatCultivoSistemaDTO) {
    Swal.fire({
      title: '¿Desea desactivar el sistema de cultivo?',
      text: sistema.cDescCultivoSistema,
      icon: 'warning',
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, desactivar',
      cancelButtonText: 'No, volver',
      showCancelButton: true
    }).then((resultado) => {
      if (resultado.isConfirmed) {
        const itemEditado = { ...sistema, bActivo: false };
        this._catalogosService.REDABI_Editar_CatCultivoSistema(itemEditado).subscribe({
          next: (data) => {
            if (data.status) {
              this._utilidadService.mostrarAlerta("El sistema fue desactivado", "Listo!");
              this.obtenerSistemas();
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
      text: `Se desactivarán ${seleccionados.length} sistemas de cultivo.`,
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
          const res = await this._catalogosService.REDABI_Editar_CatCultivoSistema({ ...item, bActivo: false }).toPromise();
          if (!res?.status) errores++;
        } catch (e) {
          errores++;
        }
      }

      this.loading = false;
      if (errores === 0) {
        this._utilidadService.mostrarAlerta("Todos los sistemas fueron desactivados", "Éxito");
      } else {
        this._utilidadService.mostrarAlerta(`Se procesaron con errores (${errores})`, "Aviso");
      }
      this.selection.clear();
      this.obtenerSistemas();
    }
  }
}
