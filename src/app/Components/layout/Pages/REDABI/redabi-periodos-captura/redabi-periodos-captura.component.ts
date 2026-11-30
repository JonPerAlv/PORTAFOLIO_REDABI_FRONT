import { Component, OnInit, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { ProductorService } from 'src/app/Services/productor.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';

@Component({
  selector: 'app-redabi-periodos-captura',
  templateUrl: './redabi-periodos-captura.component.html',
  styleUrls: ['./redabi-periodos-captura.component.css'],
  standalone: false
})
export class RedabiPeriodosCapturaComponent implements OnInit {
  displayedColumns: string[] = ['cDescPeriodo', 'dFechaInicio', 'dFechaFin', 'bActivo', 'acciones'];
  dataSource = new MatTableDataSource<any>();
  formPeriodo: FormGroup;
  isEditing = false;
  selectedId = 0;

  @ViewChild(MatPaginator) paginator: MatPaginator;

  constructor(
    private _productorService: ProductorService,
    private _utilidadService: UtilidadService,
    private fb: FormBuilder
  ) {
    this.formPeriodo = this.fb.group({
      cDescPeriodo: ['', Validators.required],
      dFechaInicio: ['', Validators.required],
      dFechaFin: ['', Validators.required],
      bActivo: [true]
    });
  }

  ngOnInit(): void {
    this.cargarPeriodos();
  }

  cargarPeriodos() {
    this._productorService.listaPeriodos().subscribe(res => {
      if (res.status) {
        this.dataSource.data = res.value;
        this.dataSource.paginator = this.paginator;
      }
    });
  }

  editarPeriodo(periodo: any) {
    this.isEditing = true;
    this.selectedId = periodo.iCvePeriodo;
    this.formPeriodo.patchValue({
      cDescPeriodo: periodo.cDescPeriodo,
      dFechaInicio: periodo.dFechaInicio ? new Date(periodo.dFechaInicio) : '',
      dFechaFin: periodo.dFechaFin ? new Date(periodo.dFechaFin) : '',
      bActivo: periodo.bActivo
    });
  }

  guardarPeriodo() {
    if (this.formPeriodo.invalid) return;

    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    const modelo = {
      iCvePeriodo: this.selectedId,
      ...this.formPeriodo.value,
      iCveUsuarioRegistro: usuario.iCveUsuario
    };

    this._productorService.gestionarPeriodo(modelo).subscribe(res => {
      if (res.status) {
        this._utilidadService.mostrarAlerta("Periodo guardado", "Exito");
        this.resetForm();
        this.cargarPeriodos();
      }
    });
  }

  resetForm() {
    this.isEditing = false;
    this.selectedId = 0;
    this.formPeriodo.reset({ bActivo: true });
  }
}
