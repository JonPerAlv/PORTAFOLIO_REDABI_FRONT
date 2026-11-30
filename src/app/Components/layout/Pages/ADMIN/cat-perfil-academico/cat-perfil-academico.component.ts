import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatDialog } from '@angular/material/dialog';
import { SelectionModel } from '@angular/cdk/collections';
import { CatPerfilAcademicoDTO } from 'src/app/Interfaces/cat-perfil-academico-dto';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { ModalPerfilComponent } from './modal-perfil.component';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-cat-perfil-academico',
  templateUrl: './cat-perfil-academico.component.html',
  styleUrl: './cat-perfil-academico.component.css',
  standalone: false
})
export class CatPerfilAcademicoComponent implements OnInit, AfterViewInit {
  displayedColumns: string[] = ['select', 'cDescPerfilAcademico', 'bActivo', 'acciones'];
  dataListaPerfiles = new MatTableDataSource<CatPerfilAcademicoDTO>();
  selection = new SelectionModel<CatPerfilAcademicoDTO>(true, []);
  @ViewChild(MatPaginator) paginacionTabla: MatPaginator;
  loading: boolean = false;

  constructor(
    private _dialog: MatDialog,
    private _catalogosService: CatalogosService,
    private _utilidadService: UtilidadService
  ) { }

  ngOnInit(): void {
    this.obtenerPerfiles();
  }

  ngAfterViewInit(): void {
    this.dataListaPerfiles.paginator = this.paginacionTabla;
  }

  obtenerPerfiles() {
    this.loading = true;
    this._catalogosService.Leer_Cat_PerfilAcademico().subscribe({
      next: (data) => {
        if (data.status) {
          this.dataListaPerfiles.data = data.value;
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
    this.dataListaPerfiles.filter = filterValue.trim().toLowerCase();
    if (this.dataListaPerfiles.paginator) {
      this.dataListaPerfiles.paginator.firstPage();
    }
  }

  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.dataListaPerfiles.data.length;
    return numSelected === numRows;
  }

  toggleAllRows() {
    if (this.isAllSelected()) {
      this.selection.clear();
      return;
    }
    this.selection.select(...this.dataListaPerfiles.data);
  }

  checkboxLabel(row?: CatPerfilAcademicoDTO): string {
    if (!row) {
      return `${this.isAllSelected() ? 'deselect' : 'select'} all`;
    }
    return `${this.selection.isSelected(row) ? 'deselect' : 'select'} row ${row.iCvePerfilAcademico + 1}`;
  }

  nuevoPerfil() {
    this._dialog.open(ModalPerfilComponent, {
      disableClose: true,
      width: '500px'
    }).afterClosed().subscribe(resultado => {
      if (resultado === "true") this.obtenerPerfiles();
    });
  }

  editarPerfil(perfil: CatPerfilAcademicoDTO) {
    this._dialog.open(ModalPerfilComponent, {
      disableClose: true,
      data: perfil,
      width: '500px'
    }).afterClosed().subscribe(resultado => {
      if (resultado === "true") this.obtenerPerfiles();
    });
  }

  eliminarPerfil(perfil: CatPerfilAcademicoDTO) {
    Swal.fire({
      title: '¿Desea desactivar el perfil?',
      text: perfil.cDescPerfilAcademico,
      icon: 'warning',
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, desactivar',
      cancelButtonText: 'No, volver',
      showCancelButton: true
    }).then((resultado) => {
      if (resultado.isConfirmed) {
        const itemEditado = { ...perfil, bActivo: false };
        this._catalogosService.REDABI_CatPerfilAcademico_Upsert(itemEditado).subscribe({
          next: (data) => {
            if (data.status) {
              this._utilidadService.mostrarAlerta("El perfil fue desactivado", "Listo!");
              this.obtenerPerfiles();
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
      text: `Se desactivarán ${seleccionados.length} perfiles académicos.`,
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
          const res = await this._catalogosService.REDABI_CatPerfilAcademico_Upsert({ ...item, bActivo: false }).toPromise();
          if (!res?.status) errores++;
        } catch (e) {
          errores++;
        }
      }

      this.loading = false;
      if (errores === 0) {
        this._utilidadService.mostrarAlerta("Todos los perfiles fueron desactivados", "Éxito");
      } else {
        this._utilidadService.mostrarAlerta(`Se procesaron con errores (${errores})`, "Aviso");
      }
      this.selection.clear();
      this.obtenerPerfiles();
    }
  }
}
