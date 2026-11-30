import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatDialog } from '@angular/material/dialog';
import { SelectionModel } from '@angular/cdk/collections';
import { REDABICatEstatusAcademicoDTO } from '../../../../../Interfaces/REDABI-cat-estatus-academico-dto';
import { CatalogosService } from '../../../../../Services/catalogos.service';
import { UtilidadService } from '../../../../../Reutilizable/utilidad.service';
import { ModalEstatusAcademicoComponent } from './modal-estatus-academico.component';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-cat-estatus-academico',
  templateUrl: './cat-estatus-academico.component.html',
  styleUrls: ['./cat-estatus-academico.component.css'],
  standalone: false
})
export class CatEstatusAcademicoComponent implements OnInit, AfterViewInit {
  displayedColumns: string[] = ['select', 'iOrden', 'cDescEstatusAcademico', 'bActivo', 'acciones'];
  dataListaEstatus = new MatTableDataSource<REDABICatEstatusAcademicoDTO>();
  selection = new SelectionModel<REDABICatEstatusAcademicoDTO>(true, []);
  @ViewChild(MatPaginator) paginacionTabla!: MatPaginator;
  loading: boolean = false;

  constructor(
    private _dialog: MatDialog,
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService
  ) { }

  ngOnInit(): void {
    this.obtenerEstatus();
  }

  ngAfterViewInit(): void {
    this.dataListaEstatus.paginator = this.paginacionTabla;
  }

  obtenerEstatus() {
    this.loading = true;
    this._catalogosService.Leer_Lista_REDABI_CatEstatusAcademico().subscribe({
      next: (data) => {
        if (data.status) {
          this.dataListaEstatus.data = data.value;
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
    this.dataListaEstatus.filter = filterValue.trim().toLowerCase();
    if (this.dataListaEstatus.paginator) {
      this.dataListaEstatus.paginator.firstPage();
    }
  }

  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.dataListaEstatus.data.length;
    return numSelected === numRows;
  }

  toggleAllRows() {
    if (this.isAllSelected()) {
      this.selection.clear();
      return;
    }
    this.selection.select(...this.dataListaEstatus.data);
  }

  checkboxLabel(row?: REDABICatEstatusAcademicoDTO): string {
    if (!row) {
      return `${this.isAllSelected() ? 'deselect' : 'select'} all`;
    }
    return `${this.selection.isSelected(row) ? 'deselect' : 'select'} row ${row.iCveEstatusAcademico! + 1}`;
  }

  nuevoEstatus() {
    this._dialog.open(ModalEstatusAcademicoComponent, {
      disableClose: true,
      width: '500px'
    }).afterClosed().subscribe(resultado => {
      if (resultado === "true") this.obtenerEstatus();
    });
  }

  editarEstatus(est: REDABICatEstatusAcademicoDTO) {
    this._dialog.open(ModalEstatusAcademicoComponent, {
      disableClose: true,
      data: est,
      width: '500px'
    }).afterClosed().subscribe(resultado => {
      if (resultado === "true") this.obtenerEstatus();
    });
  }

  eliminarEstatus(est: REDABICatEstatusAcademicoDTO) {
    Swal.fire({
      title: '¿Desea desactivar el estatus académico?',
      text: est.cDescEstatusAcademico,
      icon: 'warning',
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, desactivar',
      cancelButtonText: 'No, volver',
      showCancelButton: true
    }).then((resultado) => {
      if (resultado.isConfirmed) {
        const itemEditado = { ...est, bActivo: false };
        this._catalogosService.REDABI_Editar_CatEstatusAcademico(itemEditado).subscribe({
          next: (data) => {
            if (data.status) {
              this._utilidadService.mostrarAlerta("El estatus fue desactivado", "Listo!");
              this.obtenerEstatus();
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
      text: `Se desactivarán ${seleccionados.length} estatus académicos.`,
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
          const data = await this._catalogosService.REDABI_Editar_CatEstatusAcademico(itemEditado).toPromise();
          if (!data?.status) errores++;
        } catch (error) {
          errores++;
        }
      }

      this.loading = false;
      this.selection.clear();
      this.obtenerEstatus();

      if (errores === 0) {
        this._utilidadService.mostrarAlerta(`Se desactivaron ${seleccionados.length} estatus académicos`, "Listo!");
      } else {
        this._utilidadService.mostrarAlerta(`Se desactivaron ${seleccionados.length - errores} de ${seleccionados.length} elementos`, "Parcialmente completado");
      }
    }
  }
}
