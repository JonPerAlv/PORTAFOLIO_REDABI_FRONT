import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatDialog } from '@angular/material/dialog';
import { SelectionModel } from '@angular/cdk/collections';
import { REDABICatGrupoIndigenaDTO } from 'src/app/Interfaces/REDABI-cat-grupo-indigena-dto';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { ModalGrupoIndigenaComponent } from './modal-grupo-indigena.component';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-cat-grupo-indigena',
  templateUrl: './cat-grupo-indigena.component.html',
  styleUrl: './cat-grupo-indigena.component.css',
  standalone: false
})
export class CatGrupoIndigenaComponent implements OnInit, AfterViewInit {
  displayedColumns: string[] = ['select', 'cDescGrupoIndigena', 'bActivo', 'acciones'];
  dataListaGrupos = new MatTableDataSource<REDABICatGrupoIndigenaDTO>();
  selection = new SelectionModel<REDABICatGrupoIndigenaDTO>(true, []);
  @ViewChild(MatPaginator) paginacionTabla!: MatPaginator;
  loading: boolean = false;

  constructor(
    private _dialog: MatDialog,
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService
  ) { }

  ngOnInit(): void {
    this.obtenerGrupos();
  }

  ngAfterViewInit(): void {
    this.dataListaGrupos.paginator = this.paginacionTabla;
  }

  obtenerGrupos() {
    this.loading = true;
    this._catalogosService.Leer_Lista_REDABI_CatGrupoIndigena().subscribe({
      next: (data) => {
        if (data.status) {
          this.dataListaGrupos.data = data.value;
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
    this.dataListaGrupos.filter = filterValue.trim().toLowerCase();
    if (this.dataListaGrupos.paginator) {
      this.dataListaGrupos.paginator.firstPage();
    }
  }

  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.dataListaGrupos.data.length;
    return numSelected === numRows;
  }

  toggleAllRows() {
    if (this.isAllSelected()) {
      this.selection.clear();
      return;
    }
    this.selection.select(...this.dataListaGrupos.data);
  }

  checkboxLabel(row?: REDABICatGrupoIndigenaDTO): string {
    if (!row) {
      return `${this.isAllSelected() ? 'deselect' : 'select'} all`;
    }
    return `${this.selection.isSelected(row) ? 'deselect' : 'select'} row ${row.iCveGrupoIndigena! + 1}`;
  }

  nuevoGrupo() {
    this._dialog.open(ModalGrupoIndigenaComponent, {
      disableClose: true,
      width: '500px'
    }).afterClosed().subscribe(resultado => {
      if (resultado === "true") this.obtenerGrupos();
    });
  }

  editarGrupo(grupo: REDABICatGrupoIndigenaDTO) {
    this._dialog.open(ModalGrupoIndigenaComponent, {
      disableClose: true,
      data: grupo,
      width: '500px'
    }).afterClosed().subscribe(resultado => {
      if (resultado === "true") this.obtenerGrupos();
    });
  }

  eliminarGrupo(grupo: REDABICatGrupoIndigenaDTO) {
    Swal.fire({
      title: '¿Desea desactivar el grupo indígena?',
      text: grupo.cDescGrupoIndigena,
      icon: 'warning',
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, desactivar',
      cancelButtonText: 'No, volver',
      showCancelButton: true
    }).then((resultado) => {
      if (resultado.isConfirmed) {
        const itemEditado = { ...grupo, bActivo: false };
        this._catalogosService.REDABI_Editar_CatGrupoIndigena(itemEditado).subscribe({
          next: (data) => {
            if (data.status) {
              this._utilidadService.mostrarAlerta("El grupo fue desactivado", "Listo!");
              this.obtenerGrupos();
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
      text: `Se desactivarán ${seleccionados.length} grupos indígenas.`,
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
          const res = await this._catalogosService.REDABI_Editar_CatGrupoIndigena({ ...item, bActivo: false }).toPromise();
          if (!res?.status) errores++;
        } catch (e) {
          errores++;
        }
      }

      this.loading = false;
      if (errores === 0) {
        this._utilidadService.mostrarAlerta("Todos los grupos fueron desactivados", "Éxito");
      } else {
        this._utilidadService.mostrarAlerta(`Se procesaron con errores (${errores})`, "Aviso");
      }
      this.selection.clear();
      this.obtenerGrupos();
    }
  }
}
