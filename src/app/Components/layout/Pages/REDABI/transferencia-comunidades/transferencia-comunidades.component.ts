import { Component, OnInit, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormControl } from '@angular/forms';
import { SelectionModel } from '@angular/cdk/collections';
import { ReplaySubject, Subject, forkJoin } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import { TecnicosService } from 'src/app/Services/tecnicos.service';
import { ComunidadesService } from 'src/app/Services/comunidades.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-transferencia-comunidades',
  templateUrl: './transferencia-comunidades.component.html',
  styleUrls: ['./transferencia-comunidades.component.css'],
  standalone: false
})
export class TransferenciaComunidadesComponent implements OnInit, OnDestroy {
  idRol: number = 0;
  idTecnicoSesion: number = 0;
  idEntidadSesion: number | null = null;
  idUsuarioSesion: number = 1;

  // Filtros
  filtroEntidad: number | null = null;
  filtroTecnicoOrigen: number | null = null;
  filtroMunicipio: number | null = null;
  filtroTextoComunidad: string = '';

  // Controles de Búsqueda ngx-mat-select-search
  public filterCtrlEntidad: FormControl = new FormControl();
  public filterCtrlTecnico: FormControl = new FormControl();
  public filterCtrlMunicipio: FormControl = new FormControl();

  // Flujos de Listas Filtradas
  public filteredEntidades: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredTecnicosOrigen: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);
  public filteredMunicipios: ReplaySubject<any[]> = new ReplaySubject<any[]>(1);

  protected _onDestroy = new Subject<void>();

  loading: boolean = false;
  ejecutandoTransferencia: boolean = false;

  // Catálogos
  listaEntidades: any[] = [];
  todosLosTecnicos: any[] = [];
  tecnicosDeLaEntidad: any[] = [];
  listaMunicipios: any[] = [];

  // Comunidades del Técnico Origen
  comunidades: any[] = [];
  comunidadesFiltradas: any[] = [];

  // Selección Múltiple
  seleccion = new SelectionModel<any>(true, []);

  constructor(
    private http: HttpClient,
    private _utilidadService: UtilidadService,
    private _unidadesService: UnidadesService,
    private _tecnicosService: TecnicosService,
    private _comunidadesService: ComunidadesService
  ) { }

  ngOnInit(): void {
    this.cargarSesion();
    this.inicializarBusquedaFiltros();
    this.cargarCatalogos();
  }

  ngOnDestroy(): void {
    this._onDestroy.next();
    this._onDestroy.complete();
  }

  cargarSesion(): void {
    let usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    if (!usuario) {
      try {
        usuario = JSON.parse(sessionStorage.getItem('usuario') || localStorage.getItem('usuario') || '{}');
      } catch (e) {
        usuario = {};
      }
    }
    this.idRol = Number(usuario?.iCveRol || 0);
    this.idTecnicoSesion = Number(usuario?.iCveTecnico || 0);
    this.idEntidadSesion = usuario?.iCveEntidadFederativa ? Number(usuario.iCveEntidadFederativa) : null;
    this.idUsuarioSesion = Number(usuario?.iCveUsuario || 0);

    if (this.idEntidadSesion && this.idRol !== 0) {
      this.filtroEntidad = this.idEntidadSesion;
      this.cargarMunicipios();
    }
  }

  inicializarBusquedaFiltros(): void {
    this.filterCtrlEntidad.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      this.filtrarListaLocal(this.filterCtrlEntidad, this.listaEntidades, this.filteredEntidades, 'cDescEntidadFederativa');
    });

    this.filterCtrlTecnico.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      this.filtrarListaLocal(this.filterCtrlTecnico, this.tecnicosDeLaEntidad, this.filteredTecnicosOrigen, 'cNombreTecnico');
    });

    this.filterCtrlMunicipio.valueChanges.pipe(takeUntil(this._onDestroy)).subscribe(() => {
      this.filtrarListaLocal(this.filterCtrlMunicipio, this.listaMunicipios, this.filteredMunicipios, 'cDescMunicipio');
    });
  }

  private filtrarListaLocal(ctrl: FormControl, source: any[], subject: ReplaySubject<any[]>, field: string): void {
    if (!source) return;
    let search = ctrl.value;
    if (!search) { subject.next(source.slice()); return; }
    search = search.toLowerCase();
    subject.next(source.filter(item => {
      const val = item[field];
      return val && val.toLowerCase().includes(search);
    }));
  }

  padClave(num: any, size: number): string {
    let s = num + '';
    while (s.length < size) s = '0' + s;
    return s;
  }

  cargarCatalogos(): void {
    this.loading = true;
    this._unidadesService.Leer_CatEntidadFederativa_Todas().subscribe({
      next: (res) => {
        if (res.status) {
          this.listaEntidades = (res.value || []).map((e: any) => ({
            ...e,
            cDescEntidadFederativa: `${this.padClave(e.iCveEntidadFederativa, 2)} - ${e.cDescEntidadFederativa}`
          }));
          this.filteredEntidades.next(this.listaEntidades.slice());

          this._tecnicosService.REDABI_Leer_Lista_V_DatosTecnico({}).subscribe({
            next: (resTec) => {
              this.loading = false;
              if (resTec.status) {
                this.todosLosTecnicos = (resTec.value || []).map((t: any) => ({
                  ...t,
                  cNombreTecnico: t.cNombreTecnico || `${t.cNombre || ''} ${t.cPrimerApellido || ''} ${t.cSegundoApellido || ''}`.trim()
                }));
                this.actualizarTecnicosPorEntidad();
              }
            },
            error: () => {
              this.loading = false;
            }
          });
        } else {
          this.loading = false;
        }
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  cargarMunicipios(): void {
    if (this.filtroEntidad) {
      this._unidadesService.Leer_CatMunicipios(this.filtroEntidad).subscribe({
        next: (res) => {
          if (res.status) {
            this.listaMunicipios = (res.value || []).map((m: any) => ({
              ...m,
              cDescMunicipio: `${this.padClave(m.iCveMunicipio, 3)} - ${m.cDescMunicipio}`
            }));
            this.filteredMunicipios.next(this.listaMunicipios.slice());
          }
        }
      });
    }
  }

  actualizarTecnicosPorEntidad(): void {
    if (this.filtroEntidad) {
      this.tecnicosDeLaEntidad = this.todosLosTecnicos.filter(t => t.iCveEntidadFederativa === this.filtroEntidad);
    } else {
      this.tecnicosDeLaEntidad = [];
    }
    this.filteredTecnicosOrigen.next(this.tecnicosDeLaEntidad.slice());
  }

  onEntidadChange(): void {
    this.filtroMunicipio = null;
    this.listaMunicipios = [];
    this.filteredMunicipios.next([]);
    this.filtroTecnicoOrigen = null;
    this.comunidades = [];
    this.comunidadesFiltradas = [];
    this.seleccion.clear();

    this.actualizarTecnicosPorEntidad();
    this.cargarMunicipios();
  }

  onTecnicoOrigenChange(): void {
    this.cargarComunidades();
  }

  cargarComunidades(): void {
    if (!this.filtroTecnicoOrigen) {
      this.comunidades = [];
      this.comunidadesFiltradas = [];
      this.seleccion.clear();
      return;
    }

    this.loading = true;
    this.seleccion.clear();

    this.http.get<any>(`${environment.endpoint}Comunidades/Lista?iCveTecnico=${this.filtroTecnicoOrigen}`).subscribe({
      next: (res) => {
        if (res.status) {
          const comList = res.value || [];

          // Consultar conteo de productores activos por técnico para enriquecer visualmente
          this.http.get<any>(`${environment.endpoint}Productor/Lista?iCveTecnico=${this.filtroTecnicoOrigen}`).subscribe({
            next: (resProd) => {
              this.loading = false;
              const prodList = resProd.status ? (resProd.value || []) : [];

              this.comunidades = comList.map((c: any) => {
                const activos = prodList.filter((p: any) => p.iCveComunidad === c.iCveComunidad && p.bActivo === true).length;
                
                // Formateo Clave y Descripción para Localidad
                const cveLoc = c.cLocalidad ? this.padClave(c.cLocalidad.trim(), 4) : '';
                const descLoc = c.cDescLocalidad ? c.cDescLocalidad.trim() : '';
                let localidadFormato = 'N/A';
                if (cveLoc && descLoc && cveLoc !== descLoc) {
                  localidadFormato = `${cveLoc} - ${descLoc}`;
                } else if (descLoc) {
                  localidadFormato = descLoc;
                } else if (cveLoc) {
                  localidadFormato = cveLoc;
                }

                // Formateo Clave y Descripción para Municipio
                const cveMun = c.iCveMunicipio ? this.padClave(c.iCveMunicipio, 3) : '';
                const descMun = (c.cMunicipio || c.cDescMunicipio || '').trim();
                let municipioFormato = 'N/A';
                if (cveMun && descMun && !descMun.startsWith(cveMun)) {
                  municipioFormato = `${cveMun} - ${descMun}`;
                } else if (descMun) {
                  municipioFormato = descMun;
                } else if (cveMun) {
                  municipioFormato = cveMun;
                }

                return { 
                  ...c, 
                  nProductoresActivos: activos,
                  cLocalidadTexto: localidadFormato,
                  cMunicipioTexto: municipioFormato
                };
              });

              this.filtrarComunidadesLocales();
            },
            error: () => {
              this.loading = false;
              this.comunidades = comList.map((c: any) => {
                const cveLoc = c.cLocalidad ? this.padClave(c.cLocalidad.trim(), 4) : '';
                const descLoc = c.cDescLocalidad ? c.cDescLocalidad.trim() : '';
                const locFormat = (cveLoc && descLoc && cveLoc !== descLoc) ? `${cveLoc} - ${descLoc}` : (descLoc || cveLoc || 'N/A');

                const cveMun = c.iCveMunicipio ? this.padClave(c.iCveMunicipio, 3) : '';
                const descMun = (c.cMunicipio || c.cDescMunicipio || '').trim();
                const munFormat = (cveMun && descMun && !descMun.startsWith(cveMun)) ? `${cveMun} - ${descMun}` : (descMun || cveMun || 'N/A');

                return { 
                  ...c, 
                  nProductoresActivos: 0,
                  cLocalidadTexto: locFormat,
                  cMunicipioTexto: munFormat
                };
              });
              this.filtrarComunidadesLocales();
            }
          });
        } else {
          this.loading = false;
          this.comunidades = [];
          this.comunidadesFiltradas = [];
        }
      },
      error: () => {
        this.loading = false;
        this._utilidadService.mostrarAlerta('Error al consultar comunidades del técnico', 'error');
      }
    });
  }

  filtrarComunidadesLocales(): void {
    let list = [...this.comunidades];

    if (this.filtroMunicipio) {
      list = list.filter(c => c.iCveMunicipio === this.filtroMunicipio);
    }

    if (this.filtroTextoComunidad.trim() !== '') {
      const q = this.filtroTextoComunidad.toLowerCase();
      list = list.filter(c =>
        c.cNombreComunidad?.toLowerCase().includes(q) ||
        c.cClaveComunidad?.toLowerCase().includes(q) ||
        c.cLocalidad?.toLowerCase().includes(q) ||
        c.cDescLocalidad?.toLowerCase().includes(q) ||
        c.cLocalidadTexto?.toLowerCase().includes(q) ||
        c.cMunicipio?.toLowerCase().includes(q) ||
        c.cMunicipioTexto?.toLowerCase().includes(q)
      );
    }

    this.comunidadesFiltradas = list;
  }

  // --- SELECCIÓN MÚLTIPLE ---
  isAllSelected(): boolean {
    const numSelected = this.seleccion.selected.length;
    const numRows = this.comunidadesFiltradas.length;
    return numRows > 0 && numSelected === numRows;
  }

  masterToggle(): void {
    if (this.isAllSelected()) {
      this.seleccion.clear();
    } else {
      this.comunidadesFiltradas.forEach(row => this.seleccion.select(row));
    }
  }

  totalProductoresSeleccionados(): number {
    return this.seleccion.selected.reduce((acc, c) => acc + (c.nProductoresActivos || 0), 0);
  }

  // --- TRANSFERENCIA INDIVIDUAL / MASIVA ---
  transferirIndividual(com: any): void {
    this.seleccion.clear();
    this.seleccion.select(com);
    this.abrirModalTransferencia();
  }

  transferirMasivo(): void {
    if (this.seleccion.selected.length === 0) {
      this._utilidadService.mostrarAlerta('Seleccione al menos una comunidad a transferir', 'warning');
      return;
    }
    this.abrirModalTransferencia();
  }

  getNombreTecnico(iCveTecnico: number): string {
    const tec = this.todosLosTecnicos.find(t => t.iCveTecnico === iCveTecnico);
    return tec ? tec.cNombreTecnico : `Técnico #${iCveTecnico}`;
  }

  private sinAcentos(texto: string): string {
    return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  abrirModalTransferencia(): void {
    const seleccionadas = this.seleccion.selected;
    if (seleccionadas.length === 0) return;

    // Técnicos destino: estrictamente de la misma entidad federativa, excluyendo al técnico origen y que estén ACTIVOS
    const tecnicosDisponibles = this.tecnicosDeLaEntidad.filter(t => 
      t.iCveTecnico !== this.filtroTecnicoOrigen &&
      t.iCveEstatusOperacion !== 8 &&
      (t.cDescEstatusOperacion ? t.cDescEstatusOperacion.toLowerCase() !== 'inactivo' : true)
    );

    if (tecnicosDisponibles.length === 0) {
      Swal.fire({
        title: 'Sin Técnicos Disponibles',
        text: 'No hay otros técnicos activos disponibles en esta misma Entidad Federativa para realizar la transferencia.',
        icon: 'warning',
        confirmButtonColor: '#5b0e22'
      });
      return;
    }

    const tecOrigenNombre = this.getNombreTecnico(this.filtroTecnicoOrigen!);
    const totalProd = this.totalProductoresSeleccionados();

    const opcionesTecnicos = tecnicosDisponibles.map(t => ({
      valor: String(t.iCveTecnico),
      texto: `${t.cNombreTecnico} (${t.cEmail || 'Sin correo'})`
    }));

    const listaComunidadesHtml = seleccionadas.map(c =>
      `<li class="d-flex justify-content-between align-items-center py-1 border-bottom">
        <span><strong>${c.cNombreComunidad}</strong> <small class="text-muted">(${c.cClaveComunidad || 'Sin clave'})</small></span>
        <span class="badge bg-secondary text-white">${c.nProductoresActivos || 0} prod.</span>
      </li>`
    ).join('');

    Swal.fire({
      title: `<span style="color:#5b0e22; font-weight:700;">Reasignación de Comunidad Milpera</span>`,
      width: '600px',
      html: `
        <div style="text-align: left; font-size: 13.5px; color: #444;">
          <p class="mb-2">
            Se transferirá la titularidad de <strong>${seleccionadas.length} comunidad(es)</strong> milpera(s) al nuevo técnico seleccionado.
            <br><small class="text-muted">* Todos los productores (${totalProd} en total), parcelas y expedientes vinculados se moverán en cascada automáticamente.</small>
          </p>

          <!-- Resumen de Comunidades -->
          <div class="card p-2 mb-3 bg-light border" style="max-height: 120px; overflow-y: auto;">
            <ul class="list-unstyled mb-0" style="font-size: 12.5px;">
              ${listaComunidadesHtml}
            </ul>
          </div>

          <!-- Técnico Origen -->
          <div class="mb-2">
            <label style="font-weight: 600; color: #555; display:block; margin-bottom: 2px;">Técnico Origen (Actual)</label>
            <input class="swal2-input m-0 w-100" style="height: 36px; font-size: 13px; background-color: #f1f1f1;" value="${tecOrigenNombre}" disabled>
          </div>

          <!-- Técnico Destino -->
          <div class="mb-3">
            <label for="swal-buscar-tecnico" style="font-weight: 600; color: #5b0e22; display:block; margin-bottom: 2px;">
              Seleccione Técnico Destino (Misma Entidad) *
            </label>
            <input id="swal-buscar-tecnico" type="search" autocomplete="off" class="swal2-input m-0 mb-1 w-100" style="height: 36px; font-size: 13px;" placeholder="Buscar por nombre o correo...">
            <select id="swal-tecnico-destino" size="5" aria-label="Técnico destino" class="swal2-select m-0 w-100" style="height: auto; font-size: 13px; padding: 4px 10px;"></select>
          </div>

          <!-- Motivo de la Transferencia -->
          <div class="mb-2">
            <label style="font-weight: 600; color: #555; display:block; margin-bottom: 2px;">
              Motivo o Justificación del Traspaso *
            </label>
            <textarea id="swal-motivo-transferencia" class="swal2-textarea m-0 w-100" style="height: 75px; font-size: 13px; padding: 8px;" placeholder="Detalla la justificación (ej. reestructuración de zona, cambio de adscripción, baja del técnico)..."></textarea>
          </div>

          <!-- Nota informativa de fusión -->
          <div class="alert alert-info p-2 mt-2 mb-0" style="font-size: 11.5px; border-left: 4px solid #17a2b8;">
            <i class="fas fa-info-circle"></i> Si el técnico destino ya contara con una comunidad activa con el mismo nombre y municipio, el sistema fusionará los productores sin duplicar registros.
          </div>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: '<i class="fas fa-exchange-alt me-1"></i> Confirmar Transferencia',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#5b0e22',
      cancelButtonColor: '#6c757d',
      didOpen: () => {
        const buscador = document.getElementById('swal-buscar-tecnico') as HTMLInputElement;
        const lista = document.getElementById('swal-tecnico-destino') as HTMLSelectElement;

        // Se reconstruyen las opciones porque Safari ignora hidden/display en <option>.
        const filtrar = () => {
          const elegido = lista.value;
          const palabras = this.sinAcentos(buscador.value).split(/\s+/);
          const coincidencias = opcionesTecnicos.filter(o => {
            const texto = this.sinAcentos(o.texto);
            return palabras.every(p => texto.includes(p));
          });
          const titulo = coincidencias.length ? '-- SELECCIONE TÉCNICO DESTINO --' : 'No hay coincidencias';

          lista.replaceChildren(new Option(titulo, ''), ...coincidencias.map(o => new Option(o.texto, o.valor)));
          lista.value = coincidencias.some(o => o.valor === elegido) ? elegido : '';
        };

        buscador.addEventListener('input', filtrar);
        filtrar();
      },
      preConfirm: () => {
        const destino = (document.getElementById('swal-tecnico-destino') as HTMLSelectElement)?.value;
        const motivo = (document.getElementById('swal-motivo-transferencia') as HTMLTextAreaElement)?.value?.trim();

        if (!destino) {
          Swal.showValidationMessage('¡Debe seleccionar un técnico de destino!');
          return false;
        }
        if (!motivo || motivo.length < 10) {
          Swal.showValidationMessage('¡Debe detallar el motivo de la transferencia (mínimo 10 caracteres)!');
          return false;
        }

        return {
          iCveTecnicoDestino: parseInt(destino, 10),
          cMotivo: motivo
        };
      }
    }).then((result) => {
      if (result.isConfirmed && result.value) {
        this.ejecutarTransferencias(result.value.iCveTecnicoDestino, result.value.cMotivo);
      }
    });
  }

  ejecutarTransferencias(iCveTecnicoDestino: number, cMotivo: string): void {
    this.ejecutandoTransferencia = true;

    // Obtener iCveUsuario directamente de la sesión activa
    let usuarioSesion: any = this._utilidadService.obtenerSesionUsuarioStorage();
    if (!usuarioSesion) {
      try {
        usuarioSesion = JSON.parse(sessionStorage.getItem('usuario') || localStorage.getItem('usuario') || '{}');
      } catch (e) {
        usuarioSesion = {};
      }
    }
    const idUsuarioCambio = Number(usuarioSesion?.iCveUsuario || this.idUsuarioSesion || 0);

    const peticiones = this.seleccion.selected.map(com => {
      const payload = {
        iCveComunidad: com.iCveComunidad,
        iCveTecnicoDestino: iCveTecnicoDestino,
        iCveUsuarioCambio: idUsuarioCambio,
        cMotivo: cMotivo
      };
      return this._comunidadesService.transferirComunidad(payload);
    });

    forkJoin(peticiones).subscribe({
      next: (resultados) => {
        this.ejecutandoTransferencia = false;
        const fallos = resultados.filter(r => !r.status);

        if (fallos.length === 0) {
          Swal.fire({
            title: '¡Transferencia Exitosa!',
            text: `Se han reasignado satisfactoriamente ${resultados.length} comunidad(es) al nuevo técnico.`,
            icon: 'success',
            confirmButtonColor: '#5b0e22'
          });
        } else {
          Swal.fire({
            title: 'Traspaso Parcial',
            text: `Se transfirieron algunas comunidades, pero fallaron ${fallos.length} registro(s).`,
            icon: 'warning',
            confirmButtonColor: '#a57f2c'
          });
        }

        this.cargarComunidades();
      },
      error: (err) => {
        this.ejecutandoTransferencia = false;
        const msg = err?.error?.msg || err?.message || 'Error al ejecutar la transferencia de comunidades.';
        Swal.fire({
          title: 'Error en la Transferencia',
          text: msg,
          icon: 'error',
          confirmButtonColor: '#5b0e22'
        });
      }
    });
  }
}
