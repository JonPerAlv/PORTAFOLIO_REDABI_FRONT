import { Component, Inject, ViewChild, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { SelectionModel } from '@angular/cdk/collections';

@Component({
  selector: 'app-lista-dialog',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatTooltipModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatFormFieldModule,
    MatInputModule,
    FormsModule,
    MatCheckboxModule
  ],
  template: `
    <div class="modal-header-alt">
      <h2 mat-dialog-title>
        <mat-icon [style.color]="data.type === 'eca' ? '#4CAF50' : '#2196F3'">
          {{ data.type === 'eca' ? 'business' : 'person' }}
        </mat-icon>
        {{ data.title }}
        <span *ngIf="data.tecnico" style="font-size: 0.85em; color: #666; margin-left: 12px;">
          - {{ data.tecnico.cNombre }} {{ data.tecnico.cPrimerApellido }} {{ data.tecnico.cSegundoApellido || '' }} ({{ data.tecnico.cCURP }})
        </span>
      </h2>
    </div>
    <mat-progress-bar *ngIf="loading" mode="indeterminate" color="primary"></mat-progress-bar>
    <mat-dialog-content>
      <div *ngIf="loading" style="text-align:center; padding: 24px; color:#666; display:flex; align-items:center; gap:12px; justify-content:center;">
        <mat-spinner diameter="28"></mat-spinner>
        <div style="font-weight:600;">Cargando...</div>
      </div>
      <div *ngIf="!loading && dataSource.data.length === 0" style="text-align: center; padding: 40px; color: #999;">
        No hay {{ data.type === 'eca' ? 'ECAs' : 'productores' }} asignados.
      </div>
      
      <mat-form-field *ngIf="!loading && dataSource.data.length > 0" appearance="outline" style="width: 100%; margin-bottom: 16px;">
        <mat-label>Buscar</mat-label>
        <input matInput (keyup)="applyFilter($event)" placeholder="Buscar...">
        <mat-icon matPrefix>search</mat-icon>
      </mat-form-field>

      <div *ngIf="!loading && dataSource.data.length > 0" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; padding: 8px; background: #f5f5f5; border-radius: 4px;">
        <div style="font-weight: 600; color: #333;">
          Seleccionados: <span style="color: #2196F3;">{{ selection.selected.length }}</span>
        </div>
        <div style="display: flex; gap: 8px;">
          <button mat-stroked-button color="primary" (click)="selectAll()" [disabled]="isAllSelected()">
            <mat-icon>check_box</mat-icon>
            Seleccionar todos
          </button>
          <button mat-stroked-button color="warn" (click)="clearSelection()" [disabled]="selection.selected.length === 0">
            <mat-icon>check_box_outline_blank</mat-icon>
            Limpiar
          </button>
        </div>
      </div>

      <div *ngIf="!loading && dataSource.data.length > 0" style="overflow-x: auto; border: 1px solid #e0e0e0; border-radius: 8px;">
        <table mat-table [dataSource]="dataSource" matSort class="full-width-table">
          <!-- Columna de selección -->
          <ng-container matColumnDef="select">
            <th mat-header-cell *matHeaderCellDef style="width: 50px;">
              <mat-checkbox
                (change)="$event ? toggleAllRows() : null"
                [checked]="selection.hasValue() && isAllSelected()"
                [indeterminate]="selection.hasValue() && !isAllSelected()">
              </mat-checkbox>
            </th>
            <td mat-cell *matCellDef="let row">
              <mat-checkbox
                (click)="$event.stopPropagation()"
                (change)="$event ? selection.toggle(row) : null"
                [checked]="selection.isSelected(row)">
              </mat-checkbox>
            </td>
          </ng-container>

          <!-- Primera columna: Avatar/Icono + Info -->
          <ng-container matColumnDef="info">
            <th mat-header-cell *matHeaderCellDef style="width: 40%; padding: 12px 16px;"> 
              {{ data.type === 'eca' ? 'ECA' : 'Productor' }}
            </th>
            <td mat-cell *matCellDef="let row" style="padding: 12px 16px;">
              <div style="display: flex; align-items: center; gap: 12px;">
                <div class="avatar-icon" [style.background]="data.type === 'eca' ? 'linear-gradient(135deg, #4CAF50 0%, #388E3C 100%)' : 'linear-gradient(135deg, #2196F3 0%, #1976D2 100%)'">
                  <mat-icon style="color: white;">{{ data.type === 'eca' ? 'business' : 'person' }}</mat-icon>
                </div>
                <div style="flex: 1;">
                  <div style="font-weight: 600; font-size: 14px; color: #333; margin-bottom: 4px;">
                    {{ data.type === 'eca' ? row.cNombreECA : row.cNombreCompleto }}
                  </div>
                  <div style="font-size: 12px; color: #666; margin-bottom: 2px;">
                    {{ data.type === 'eca' ? 'Clave: ' + row.cCveECA_SADER : 'CURP: ' + row.cCURP }}
                  </div>
                  <div *ngIf="data.type === 'productor' && row.cCorreoElectronico" style="font-size: 11px; color: #999;">
                    <mat-icon style="font-size: 12px; width: 12px; height: 12px; vertical-align: middle;">email</mat-icon>
                    {{ row.cCorreoElectronico }}
                  </div>
                </div>
              </div>
            </td>
          </ng-container>

          <!-- Otras columnas específicas -->
          <ng-container *ngIf="data.type === 'eca'" matColumnDef="cultivo">
            <th mat-header-cell *matHeaderCellDef mat-sort-header> Cultivo </th>
            <td mat-cell *matCellDef="let row"> {{ row.cDescCultivoSistema || 'N/A' }} </td>
          </ng-container>

          <ng-container *ngIf="data.type === 'productor'" matColumnDef="estado">
            <th mat-header-cell *matHeaderCellDef mat-sort-header> Estado </th>
            <td mat-cell *matCellDef="let row"> {{ row.cDescEntidadFederativa || 'N/A' }} </td>
          </ng-container>

          <ng-container *ngIf="data.type === 'productor'" matColumnDef="municipio">
            <th mat-header-cell *matHeaderCellDef mat-sort-header> Municipio </th>
            <td mat-cell *matCellDef="let row"> {{ row.cDescMunicipio || 'N/A' }} </td>
          </ng-container>

          <ng-container matColumnDef="acciones">
            <th mat-header-cell *matHeaderCellDef style="text-align: center; width: 80px;">Acciones</th>
            <td mat-cell *matCellDef="let row" style="text-align: center;">
              <button mat-icon-button color="primary" (click)="viewDetails(row)" matTooltip="Ver detalle">
                <mat-icon>visibility</mat-icon>
              </button>
            </td>
          </ng-container>

          <tr mat-header-row *matHeaderRowDef="displayedColumns; sticky: true"></tr>
          <tr mat-row *matRowDef="let row; columns: displayedColumns;" style="border-bottom: 1px solid #e0e0e0;"></tr>
        </table>
        <mat-paginator #paginator [pageSizeOptions]="[10, 25, 50, 100]" [pageSize]="10" showFirstLastButtons
                       style="border-top: 1px solid #e0e0e0;">
        </mat-paginator>
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end" style="padding: 16px 24px; border-top: 1px solid #e0e0e0; gap: 8px;">
      <mat-form-field *ngIf="selection.selected.length > 0" appearance="outline" style="flex: 1; margin-right: 16px;">
        <mat-label>CURP del técnico destino</mat-label>
        <input matInput [(ngModel)]="curpDestino" placeholder="Ingrese CURP...">
        <mat-icon matPrefix>person</mat-icon>
      </mat-form-field>
      <button mat-raised-button class="btn-action-primary" 
              [disabled]="selection.selected.length === 0 || !curpDestino || curpDestino.trim() === ''"
              (click)="reasignarSeleccionados()">
        <mat-icon>swap_horiz</mat-icon>
        Reasignar {{ selection.selected.length > 0 ? '(' + selection.selected.length + ')' : '' }}
      </button>
      <button mat-stroked-button mat-dialog-close class="btn-action-cancel">Cerrar</button>
    </mat-dialog-actions>
  `,
  styles: [`
    mat-dialog-content {
      max-height: 70vh;
      min-height: 300px;
      padding: 0 24px 24px 24px !important;
    }
    .full-width-table {
      width: 100%;
    }
    .full-width-table th {
      background: #f5f5f5;
      font-weight: 600;
      color: #333;
    }
    .full-width-table td, .full-width-table th {
      padding: 12px 16px;
    }
    .full-width-table tr:hover {
      background: #f9f9f9;
    }
    .modal-header-alt h2 {
      margin: 0;
      padding: 16px 24px;
      font-size: 18px;
      font-weight: 600;
      color: #22304e;
      display: flex;
      align-items: center;
      gap: 8px;
      border-bottom: 1px solid #e0e0e0;
    }
    .avatar-icon {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
  `]
})
export class ListaDialogComponent implements AfterViewInit {
  loading: boolean = false;
  dataSource = new MatTableDataSource<any>([]);
  displayedColumns: string[];
  selection = new SelectionModel<any>(true, []);
  curpDestino: string = '';
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: any,
    private router: Router,
    private dialogRef: MatDialogRef<ListaDialogComponent>
  ) {
    this.loading = !!data.loading;
    if (data.type === 'eca') {
      this.displayedColumns = ['select', 'info', 'cultivo', 'acciones'];
    } else {
      this.displayedColumns = ['select', 'info', 'estado', 'municipio', 'acciones'];
    }
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  setData(data: any[]) {
    this.loading = false;
    this.dataSource.data = data || [];
    this.selection.clear();
  }

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
  }

  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.dataSource.data.length;
    return numSelected === numRows;
  }

  toggleAllRows() {
    if (this.isAllSelected()) {
      this.selection.clear();
      return;
    }
    this.selection.select(...this.dataSource.data);
  }

  selectAll() {
    this.selection.select(...this.dataSource.data);
  }

  clearSelection() {
    this.selection.clear();
  }

  reasignarSeleccionados() {
    if (this.selection.selected.length === 0 || !this.curpDestino) {
      return;
    }
    
    this.dialogRef.close({
      action: 'reasignar',
      seleccionados: this.selection.selected,
      curpDestino: this.curpDestino.trim()
    });
  }

  viewDetails(row: any) {
    if (this.data.type === 'productor') {
      const registro = { numero: row.iCveProductor };
      this.dialogRef.close();
      this.router.navigate(['pages/REDABI_DatosProductor'], { state: registro });
    } else if (this.data.type === 'eca') {
      // Navigate to ECA details if needed
      // this.router.navigate(['pages/REDABI_DatosECA'], { state: { numero: row.iCveECA } });
    }
  }
}

