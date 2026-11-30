import { Component, OnDestroy, OnInit } from '@angular/core';
import { forkJoin, of, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { JcfService } from 'src/app/Services/jcf.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import Swal from 'sweetalert2';

interface DistanciaDetalle {
  comunidad: string;
  localidadComunidad: string;
  localidadJoven: string;
}

interface JovenItem {
  iCveAprendiz: number;
  nombre: string;
  folio: string;
  curp: string;
  tutor: string;
  entidad: string;
  municipio: string;
  perfilPct: number;
  estatus: string;
  distanciaKm: number | null;
  // Lo que se pinta cuando no hay cifra, y lo que va al Excel en los dos casos.
  distanciaTexto: string;
  distanciaDetalle: DistanciaDetalle | null;
}

@Component({
  selector: 'app-jcf-padron-jovenes',
  templateUrl: './jcf-padron-jovenes.component.html',
  styleUrls: ['./jcf-padron-jovenes.component.css'],
  standalone: false
})
export class JCF_PadronJovenesComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  cargando: boolean = false;
  esEncargada: boolean = false;
  jovenes: JovenItem[] = [];
  jovenesFiltrados: JovenItem[] = [];
  jovenesPaginados: JovenItem[] = [];

  // KPIs de la cabecera
  totalVinculados: number = 0;
  totalPerfilCompleto: number = 0;
  totalBajasEnCurso: number = 0;
  private aprendicesConBajaEnCurso: Set<number> = new Set<number>();

  // Filtros
  filtroBusqueda: string = '';
  filtroEntidad: string = '';
  entidadesList: string[] = [];

  // Orden y paginación
  columnaOrden: string = 'nombre';
  ordenAscendente: boolean = true;
  paginaActual: number = 1;
  itemsPorPagina: number = 15;
  totalPaginas: number = 1;

  constructor(
    private _jcfService: JcfService,
    private _util: UtilidadService
  ) {}

  ngOnInit(): void {
    this.cargarPadron();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  cargarPadron(): void {
    this.cargando = true;
    const sesion = this._util.obtenerSesionUsuarioStorage();
    this.esEncargada = String(sesion?.cDescRol ?? '').trim() === 'JCF_EncargadaApB';

    // PadronTecnico trae el iCveTutor del aprendiz pero no el nombre del tutor.
    // El nombre solo viaja en PadronPlanes, asi que se cruzan aqui: sin esto la
    // columna "Tutor vinculado" sale vacia y parece que nadie esta vinculado.
    // DistanciaResidencia solo se pide si es encargada: el back la niega con 403 a
    // cualquier otro rol, y no tiene sentido disparar una peticion que va a fallar.
    forkJoin({
      aprendices: this._jcfService.obtenerPadronTecnico(),
      planes: this._jcfService.obtenerPadronPlanes(),
      distancias: this.esEncargada
        ? this._jcfService.obtenerDistanciaResidencia()
        : of({ status: true, msg: '', value: [] } as any),
      // Una solicitud de baja no cambia el estatus del joven, así que "Bajas en curso"
      // sale de las solicitudes y no del padrón, igual que en Mis jóvenes.
      solicitudes: this._jcfService.listarSolicitudesBaja()
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.cargando = false;
          this._util.hayErrorApi(res.aprendices, 'Padrón de jóvenes');
          const lista: any[] = res.aprendices.status && res.aprendices.value ? res.aprendices.value : [];

          const solicitudes: any[] = res.solicitudes?.status && res.solicitudes.value ? res.solicitudes.value : [];
          this.aprendicesConBajaEnCurso = new Set<number>(solicitudes
            .filter((s) => ['PENDIENTE', 'SOLICITADA', 'VERIFICADA', 'TRAMITADA']
              .indexOf((s.cEstatusDictamen || 'PENDIENTE').toUpperCase()) >= 0)
            .map((s) => s.iCveAprendiz));

          const nombrePorTutor = new Map<number, string>();
          if (res.planes?.status && res.planes.value) {
            for (const p of res.planes.value as any[]) {
              const nom = String(p.cNombreTutor ?? '').trim();
              if (p.iCveTutor != null && nom && nom !== '—' && !nombrePorTutor.has(p.iCveTutor)) {
                nombrePorTutor.set(p.iCveTutor, nom);
              }
            }
          }

          const distanciaPorAprendiz = new Map<number, any>();
          if (res.distancias?.status && res.distancias.value) {
            for (const d of res.distancias.value as any[]) {
              distanciaPorAprendiz.set(d.iCveAprendiz, d);
            }
          }

          // Ojo con los || encadenados: el back manda " " (un espacio) en los
          // nombres que no tiene, y un espacio es truthy, asi que se colaba como
          // nombre valido y la columna salia en blanco en vez de avisar.
          const texto = (...vs: any[]) => vs.map(v => String(v ?? '').trim()).find(Boolean);
          this.jovenes = lista.map((a) => {
            const distancia = distanciaPorAprendiz.get(a.iCveAprendiz);
            return {
              iCveAprendiz: a.iCveAprendiz,
              nombre: texto(a.cNombreCompleto) || '—',
              folio: texto(a.cFolio, a.cFolioSTPS) || '—',
              curp: texto(a.cCURP) || '—',
              tutor: texto(a.cNombreTutor, nombrePorTutor.get(a.iCveTutor))
                     // Con clave de tutor pero sin nombre el vinculo si existe; decir
                     // "sin tutor" mandaria a buscar un problema de vinculacion que no hay.
                     || (a.iCveTutor != null ? `Tutor #${a.iCveTutor} (falta nombre)` : 'Sin tutor vinculado'),
              entidad: texto(a.cDescEntidadFederativa, a.cEntidad) || '—',
              municipio: texto(a.cDescMunicipio, a.cSucursal) || '—',
              perfilPct: Math.round(a.dPorcentajeAnexoB || a.dAnexoBCompletitudPct || 0),
              estatus: texto(a.cEstatusVinculacion, a.cEstatus) || 'CARGADO',
              distanciaKm: distancia?.dDistanciaKm ?? null,
              distanciaTexto: this.textoDistancia(distancia, a.iCveComunidad),
              distanciaDetalle: distancia ? {
                comunidad: texto(distancia.cNombreComunidad, a.cNombreComunidad) || '—',
                localidadComunidad: texto(distancia.cLocalidadComunidad) || 'No está en el catálogo',
                localidadJoven: texto(distancia.cLocalidadResidencia) || 'No está en el catálogo'
              } : null
            };
          });
          this.calcularKPIs();
          this.entidadesList = Array.from(
            new Set(this.jovenes.map((j) => j.entidad).filter((e) => e && e !== '—'))
          ).sort();
          this.actualizarListas();
        },
        error: () => {
          this.cargando = false;
          this.jovenes = [];
          this.calcularKPIs();
          this.actualizarListas();
        }
      });
  }

  private calcularKPIs(): void {
    this.totalVinculados = this.jovenes.length;
    this.totalPerfilCompleto = this.jovenes.filter((j) => j.perfilPct >= 100).length;
    this.totalBajasEnCurso = this.jovenes.filter(
      (j) => this.aprendicesConBajaEnCurso.has(j.iCveAprendiz)
    ).length;
  }

  actualizarListas(): void {
    const busqueda = this.filtroBusqueda.trim().toLowerCase();
    const lista = this.jovenes.filter((j) => {
      const cumpleBusqueda = !busqueda ||
        j.nombre.toLowerCase().includes(busqueda) ||
        j.curp.toLowerCase().includes(busqueda) ||
        j.tutor.toLowerCase().includes(busqueda);
      const cumpleEntidad = !this.filtroEntidad || j.entidad === this.filtroEntidad;
      return cumpleBusqueda && cumpleEntidad;
    });

    lista.sort((a, b) => {
      let valA: any = a[this.columnaOrden as keyof JovenItem] ?? '';
      let valB: any = b[this.columnaOrden as keyof JovenItem] ?? '';
      if (typeof valA === 'string') { valA = valA.toLowerCase(); }
      if (typeof valB === 'string') { valB = valB.toLowerCase(); }
      if (valA < valB) { return this.ordenAscendente ? -1 : 1; }
      if (valA > valB) { return this.ordenAscendente ? 1 : -1; }
      return 0;
    });

    this.jovenesFiltrados = lista;
    this.totalPaginas = Math.ceil(lista.length / this.itemsPorPagina) || 1;
    if (this.paginaActual > this.totalPaginas) { this.paginaActual = this.totalPaginas; }
    this.actualizarPaginacion();
  }

  actualizarPaginacion(): void {
    const inicio = (this.paginaActual - 1) * this.itemsPorPagina;
    this.jovenesPaginados = this.jovenesFiltrados.slice(inicio, inicio + this.itemsPorPagina);
  }

  onFiltroChange(): void {
    this.paginaActual = 1;
    this.actualizarListas();
  }

  ordenar(columna: string): void {
    if (this.columnaOrden === columna) {
      this.ordenAscendente = !this.ordenAscendente;
    } else {
      this.columnaOrden = columna;
      this.ordenAscendente = true;
    }
    this.paginaActual = 1;
    this.actualizarListas();
  }

  iconoOrden(columna: string): string {
    if (this.columnaOrden !== columna) { return 'unfold_more'; }
    return this.ordenAscendente ? 'arrow_upward' : 'arrow_downward';
  }

  limpiarFiltros(): void {
    this.filtroBusqueda = '';
    this.filtroEntidad = '';
    this.paginaActual = 1;
    this.actualizarListas();
  }

  anteriorPagina(): void {
    if (this.paginaActual > 1) {
      this.paginaActual--;
      this.actualizarPaginacion();
    }
  }

  siguientePagina(): void {
    if (this.paginaActual < this.totalPaginas) {
      this.paginaActual++;
      this.actualizarPaginacion();
    }
  }

  claseEstatus(estatus: string): string {
    const valor = (estatus || '').toUpperCase();
    if (valor === 'VALIDADO') { return 'jcf-chip--success'; }
    if (valor.indexOf('BAJA') >= 0) { return 'jcf-chip--guinda'; }
    if (valor === 'EXCEPCION') { return 'jcf-chip--warning'; }
    return 'jcf-chip--neutral';
  }

  // El back solo devuelve a quien tiene comunidad y localidad; el motivo de la
  // ausencia se deduce con lo que ya trae el padron, sin otra peticion.
  private textoDistancia(distancia: any, iCveComunidad: number | null): string {
    if (!distancia) { return iCveComunidad != null ? 'Sin localidad del joven' : 'Sin comunidad asignada'; }
    if (distancia.bMismaLocalidad) { return 'Misma localidad'; }
    return distancia.dDistanciaKm != null ? `${distancia.dDistanciaKm} km` : 'Sin coordenadas';
  }

  verDetalleDistancia(j: JovenItem): void {
    if (!j.distanciaDetalle) { return; }
    const d = j.distanciaDetalle;
    Swal.fire({
      title: j.distanciaTexto,
      html: `<div style="text-align:left">
        <p><strong>${j.nombre}</strong></p>
        <p><strong>Comunidad:</strong> ${d.comunidad}<br>
        <strong>Localidad de la comunidad:</strong> ${d.localidadComunidad}</p>
        <p><strong>Localidad del joven:</strong> ${d.localidadJoven}</p>
      </div>`,
      confirmButtonText: 'Cerrar'
    });
  }

  async exportarExcel(): Promise<void> {
    if (!this.jovenesFiltrados.length) { return; }
    const XLSX = await import('xlsx');
    const datos = this.jovenesFiltrados.map((j) => {
      const fila: any = {
        'Joven': j.nombre,
        'Folio': j.folio,
        'CURP': j.curp,
        'Tutor vinculado': j.tutor,
        'Entidad': j.entidad,
        'Municipio': j.municipio,
        'Perfil %': j.perfilPct,
        'Estatus': j.estatus
      };
      if (this.esEncargada) {
        fila['Distancia a la comunidad'] = j.distanciaTexto;
      }
      return fila;
    });
    const hoja = XLSX.utils.json_to_sheet(datos);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Padrón de jóvenes');
    XLSX.writeFile(libro, 'padron_jovenes.xlsx');
  }

  trackPorJoven(_indice: number, joven: JovenItem): number {
    return joven.iCveAprendiz;
  }
}
