import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatDialog } from '@angular/material/dialog';
import { SelectionModel } from '@angular/cdk/collections';
import { REDABICatGradoAcademicoDTO } from '../../../../../Interfaces/REDABI-cat-grado-academico-dto';
import { CatalogosService } from '../../../../../Services/catalogos.service';
import { UtilidadService } from '../../../../../Reutilizable/utilidad.service';
import { ModalGradoAcademicoComponent } from './modal-grado-academico.component';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-cat-grado-academico',
  templateUrl: './cat-grado-academico.component.html',
  styleUrls: ['./cat-grado-academico.component.css'],
  standalone: false
})
export class CatGradoAcademicoComponent implements OnInit, AfterViewInit {
  displayedColumns: string[] = ['select', 'iOrden', 'cDescGradoAcademico', 'bActivo', 'acciones'];
  dataListaGrados = new MatTableDataSource<REDABICatGradoAcademicoDTO>();
  selection = new SelectionModel<REDABICatGradoAcademicoDTO>(true, []);
  @ViewChild(MatPaginator) paginacionTabla!: MatPaginator;
  loading: boolean = false;

  constructor(
    private _dialog: MatDialog,
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService
  ) { }

  ngOnInit(): void {
    this.obtenerGrados();
  }

  ngAfterViewInit(): void {
    this.dataListaGrados.paginator = this.paginacionTabla;
  }

  obtenerGrados() {
    this.loading = true;
    this._catalogosService.Leer_Lista_REDABI_CatGradoAcademico().subscribe({
      next: (data) => {
        if (data.status) {
          this.dataListaGrados.data = data.value;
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
    this.dataListaGrados.filter = filterValue.trim().toLowerCase();
    if (this.dataListaGrados.paginator) {
      this.dataListaGrados.paginator.firstPage();
    }
  }

  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.dataListaGrados.data.length;
    return numSelected === numRows;
  }

  toggleAllRows() {
    if (this.isAllSelected()) {
      this.selection.clear();
      return;
    }
    this.selection.select(...this.dataListaGrados.data);
  }

  checkboxLabel(row?: REDABICatGradoAcademicoDTO): string {
    if (!row) {
      return `${this.isAllSelected() ? 'deselect' : 'select'} all`;
    }
    return `${this.selection.isSelected(row) ? 'deselect' : 'select'} row ${row.iCveGradoAcademico! + 1}`;
  }

  nuevoGrado() {
    this._dialog.open(ModalGradoAcademicoComponent, {
      disableClose: true,
      width: '500px'
    }).afterClosed().subscribe(resultado => {
      if (resultado === "true") this.obtenerGrados();
    });
  }

  editarGrado(grado: REDABICatGradoAcademicoDTO) {
    this._dialog.open(ModalGradoAcademicoComponent, {
      disableClose: true,
      data: grado,
      width: '500px'
    }).afterClosed().subscribe(resultado => {
      if (resultado === "true") this.obtenerGrados();
    });
  }

  eliminarGrado(grado: REDABICatGradoAcademicoDTO) {
    Swal.fire({
      title: '¿Desea desactivar el grado académico?',
      text: grado.cDescGradoAcademico,
      icon: 'warning',
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, desactivar',
      cancelButtonText: 'No, volver',
      showCancelButton: true
    }).then((resultado) => {
      if (resultado.isConfirmed) {
        const itemEditado = { ...grado, bActivo: false };
        this._catalogosService.REDABI_Editar_CatGradoAcademico(itemEditado).subscribe({
          next: (data) => {
            if (data.status) {
              this._utilidadService.mostrarAlerta("El grado fue desactivado", "Listo!");
              this.obtenerGrados();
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
      text: `Se desactivarán ${seleccionados.length} grados académicos.`,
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
        const itemEditado = { ...item, bActivo: false };
        try {
          const data = await this._catalogosService.REDABI_Editar_CatGradoAcademico(itemEditado).toPromise();
          if (!data?.status) errores++;
        } catch (error) {
          errores++;
        }
      }

      this.loading = false;
      this.selection.clear();
      this.obtenerGrados();

      if (errores === 0) {
        this._utilidadService.mostrarAlerta(`Se desactivaron ${seleccionados.length} grados académicos`, "Listo!");
      } else {
        this._utilidadService.mostrarAlerta(`Se desactivaron ${seleccionados.length - errores} de ${seleccionados.length} elementos`, "Parcialmente completado");
      }
    }
  }
}
