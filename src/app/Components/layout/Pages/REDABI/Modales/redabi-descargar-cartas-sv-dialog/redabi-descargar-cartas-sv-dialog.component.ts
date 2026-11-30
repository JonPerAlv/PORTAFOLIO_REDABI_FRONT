import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { Subject, takeUntil } from 'rxjs';
import { ComunidadesService } from 'src/app/Services/comunidades.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { REDABISembrandoVidaCartaListaDTO } from 'src/app/Interfaces/REDABI-sembrando-vida-dto';
import { saveAs } from 'file-saver';

export interface GrupoComunidadCartas {
  iCveComunidad: number;
  cClaveComunidad: string;
  cNombreComunidad: string;
  productores: REDABISembrandoVidaCartaListaDTO[];
}

@Component({
  selector: 'app-redabi-descargar-cartas-sv-dialog',
  templateUrl: './redabi-descargar-cartas-sv-dialog.component.html',
  styleUrls: ['./redabi-descargar-cartas-sv-dialog.component.css'],
  standalone: false
})
export class RedabiDescargarCartasSvDialogComponent implements OnInit, OnDestroy {

  cargando: boolean = false;
  descargando: boolean = false;
  errorCarga: boolean = false;

  todosLosProductores: REDABISembrandoVidaCartaListaDTO[] = [];
  gruposFiltrados: GrupoComunidadCartas[] = [];
  seleccionados = new Set<number>();
  filtroTexto: string = '';
  fecha: string = '';

  private destroy$ = new Subject<void>();

  constructor(
    private dialogRef: MatDialogRef<RedabiDescargarCartasSvDialogComponent>,
    private _comunidadesService: ComunidadesService,
    private _utilidadService: UtilidadService
  ) {
    const hoy = new Date();
    const anio = hoy.getFullYear();
    const mes = String(hoy.getMonth() + 1).padStart(2, '0');
    const dia = String(hoy.getDate()).padStart(2, '0');
    this.fecha = `${anio}-${mes}-${dia}`;
  }

  ngOnInit(): void {
    this.cargarLista();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  cargarLista(): void {
    this.cargando = true;
    this.errorCarga = false;
    this._comunidadesService.cartasSembrandoVidaLista()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.cargando = false;
          if (res.status) {
            this.todosLosProductores = res.value || [];
            this.calcularFiltrados();
          } else {
            this.errorCarga = true;
            this._utilidadService.mostrarAlerta(res.msg || 'No se pudo cargar la lista de productores', 'Error');
          }
        },
        error: () => {
          this.cargando = false;
          this.errorCarga = true;
          this._utilidadService.mostrarAlerta('Error de conexión al cargar la lista', 'Error');
        }
      });
  }

  onFiltroInput(): void {
    this.calcularFiltrados();
  }

  calcularFiltrados(): void {
    const q = (this.filtroTexto || '').trim().toUpperCase();
    const filtrados = !q
      ? this.todosLosProductores
      : this.todosLosProductores.filter(p =>
          (p.cNombreProductor || '').toUpperCase().includes(q) ||
          (p.cCURP || '').toUpperCase().includes(q)
        );

    const mapaGrupos = new Map<number, GrupoComunidadCartas>();
    for (const p of filtrados) {
      if (!mapaGrupos.has(p.iCveComunidad)) {
        mapaGrupos.set(p.iCveComunidad, {
          iCveComunidad: p.iCveComunidad,
          cClaveComunidad: p.cClaveComunidad,
          cNombreComunidad: p.cNombreComunidad,
          productores: []
        });
      }
      mapaGrupos.get(p.iCveComunidad)!.productores.push(p);
    }

    this.gruposFiltrados = Array.from(mapaGrupos.values());
  }

  get totalVisibles(): number {
    let count = 0;
    for (const g of this.gruposFiltrados) {
      count += g.productores.length;
    }
    return count;
  }

  get estanTodosVisiblesSeleccionados(): boolean {
    if (this.totalVisibles === 0) return false;
    for (const g of this.gruposFiltrados) {
      for (const p of g.productores) {
        if (!this.seleccionados.has(p.iCveProductor)) return false;
      }
    }
    return true;
  }

  alternarSeleccionarTodos(): void {
    const todosSel = this.estanTodosVisiblesSeleccionados;
    for (const g of this.gruposFiltrados) {
      for (const p of g.productores) {
        if (todosSel) {
          this.seleccionados.delete(p.iCveProductor);
        } else {
          this.seleccionados.add(p.iCveProductor);
        }
      }
    }
  }

  estaGrupoCompleto(g: GrupoComunidadCartas): boolean {
    if (!g.productores.length) return false;
    return g.productores.every(p => this.seleccionados.has(p.iCveProductor));
  }

  alternarGrupo(g: GrupoComunidadCartas): void {
    const todosSel = this.estaGrupoCompleto(g);
    for (const p of g.productores) {
      if (todosSel) {
        this.seleccionados.delete(p.iCveProductor);
      } else {
        this.seleccionados.add(p.iCveProductor);
      }
    }
  }

  alternarProductor(iCveProductor: number): void {
    if (this.seleccionados.has(iCveProductor)) {
      this.seleccionados.delete(iCveProductor);
    } else {
      this.seleccionados.add(iCveProductor);
    }
  }

  trackByComunidad(index: number, g: GrupoComunidadCartas): number {
    return g.iCveComunidad;
  }

  trackByProductor(index: number, p: REDABISembrandoVidaCartaListaDTO): number {
    return p.iCveProductor;
  }

  descargar(): void {
    if (this.seleccionados.size === 0 || this.descargando) return;
    if (!this.fecha) {
      this._utilidadService.mostrarAlerta('La fecha es obligatoria.', 'Error');
      return;
    }

    this.descargando = true;
    this._comunidadesService.descargarCartasSembrandoVida({
      iCveProductores: Array.from(this.seleccionados),
      dFecha: this.fecha
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (resp: any) => {
          this.descargando = false;
          if (resp && resp.status && resp.value && resp.value.fileContents) {
            try {
              const byteCharacters = atob(resp.value.fileContents);
              const byteNumbers = new Array(byteCharacters.length);
              for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
              }
              const byteArray = new Uint8Array(byteNumbers);
              const blob = new Blob([byteArray], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
              const fileName = resp.value.fileDownloadName || `Cartas_SembrandoVida_${this.fecha}.docx`;
              saveAs(blob, fileName);
              this._utilidadService.mostrarAlerta('Cartas descargadas exitosamente', 'Exito');
            } catch (e) {
              console.error('Error al procesar archivo en base64', e);
              this._utilidadService.mostrarAlerta('Error al procesar el archivo generado', 'Error');
            }
          } else if (resp instanceof Blob) {
            const fileName = `Cartas_SembrandoVida_${this.fecha}.docx`;
            saveAs(resp, fileName);
            this._utilidadService.mostrarAlerta('Cartas descargadas exitosamente', 'Exito');
          } else if (resp && resp.status === false) {
            this._utilidadService.mostrarAlerta(resp.msg || 'No se pudieron generar las cartas.', 'Error');
          } else {
            this._utilidadService.mostrarAlerta(resp?.msg || 'Error al descargar las cartas', 'Error');
          }
        },
        error: async (err: any) => {
          this.descargando = false;
          console.error('Error al descargar cartas', err);
          let mensaje = 'Error al descargar las cartas';
          if (err?.error?.msg) {
            mensaje = err.error.msg;
          } else if (err?.error instanceof Blob) {
            try {
              const text = await err.error.text();
              const parsed = JSON.parse(text);
              mensaje = parsed.msg || parsed.message || text;
            } catch {
              try {
                mensaje = await err.error.text();
              } catch {
                mensaje = 'Error al descargar las cartas';
              }
            }
          } else if (err?.error?.message) {
            mensaje = err.error.message;
          } else if (typeof err?.error === 'string' && err.error.trim().length > 0) {
            mensaje = err.error;
          } else if (err?.message) {
            mensaje = err.message;
          }
          this._utilidadService.mostrarAlerta(mensaje, 'Error');
        }
      });
  }

  cerrar(): void {
    this.dialogRef.close();
  }
}
