
import { Component, OnInit, OnDestroy, AfterViewInit } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { firstValueFrom, lastValueFrom } from 'rxjs';
import { REDABILeerListaUsuariosDTO } from 'src/app/Interfaces/REDABI-leer-lista-usuarios-dto';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import Swal from 'sweetalert2';
import { MatPaginator } from '@angular/material/paginator';
import { ViewChild } from '@angular/core';
import { UsuarioService } from 'src/app/Services/usuario.service';
import { MatSort } from '@angular/material/sort';
import { FormControl } from '@angular/forms';


@Component({
    selector: 'app-mig-gestion-usuarios',
    templateUrl: './mig-gestion-usuarios.component.html',
    styleUrls: ['./mig-gestion-usuarios.component.css'],
    standalone: false
})
export class MIGGestionUsuariosComponent implements OnInit, AfterViewInit, OnDestroy {

  loading: boolean = false;
  listaUsuarios: REDABILeerListaUsuariosDTO[] = [];

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  filterCtrl = new FormControl('');

  displayedColumns: string[] = [
    'iCveUsuario',
    'nombreCompleto',
    'cDescEntidadFederativa',
    'cUsuario',
    'cEmail',
    'iCveEstatus',
    'dFechaUltimaActualizacion',
    'acciones'
  ];

  dataSource = new MatTableDataSource<REDABILeerListaUsuariosDTO>();

  constructor(
    private _utilidadService: UtilidadService,
    private _UsuarioService: UsuarioService
  ) { }

  async ngOnInit(): Promise<void> {
    await this.cargarUsuarios();
    this.configureFilterPredicate();
  }

  ngAfterViewInit(): void {
    // Asegurar que sort y paginator queden conectados cuando la vista ya existe
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  ngOnDestroy(): void {
    // No suscripciones activas que limpiar actualmente
  }

  async cargarUsuarios(): Promise<void> {
    this.loading = true;
    try {
      const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
      let entidadFiltro = 0
      if (usuario.iCveRol === 2) {
        entidadFiltro = usuario.iCveEntidadFederativa;
      }

      const response = await lastValueFrom(
        this._UsuarioService.REDABI_LeerListaUsuarios(entidadFiltro ?? 0)
      );

      if (response && response.status && Array.isArray(response.value)) {
        this.listaUsuarios = response.value;
      } else {
        this.listaUsuarios = [];
      }
      // Preconstruir índice de búsqueda por fila para un filtro rápido
      this.buildSearchIndex(this.listaUsuarios);
      this.dataSource.data = this.listaUsuarios;
      this.dataSource.paginator = this.paginator;
      this.dataSource.sort = this.sort;
      // Asegurar que el paginador arranque en la primera página tras recarga
      if (this.dataSource.paginator) {
        this.dataSource.paginator.firstPage();
      }

    } catch (error) {
      this._utilidadService.mostrarAlerta('Error al cargar usuarios', 'error');
      console.error('Error loading users:', error);
    } finally {
      this.loading = false;
    }
  }

  exportarExcel(): void {
    // Exportación removida en la versión básica
  }

  // Predicate del filtro: compara contra el índice _search
  private configureFilterPredicate(): void {
    this.dataSource.filterPredicate = (item: any, filter: string) => {
      if (!filter) return true;
      const haystack = (item._search ?? '').toString();
      return haystack.includes(filter);
    };
  }

  // Construye cadena de búsqueda por registro
  private buildSearchIndex(list: REDABILeerListaUsuariosDTO[]): void {
    for (const u of list as any[]) {
      const nombre = `${u.cPrimerApellido || ''} ${u.cSegundoApellido || ''} ${u.cNombre || ''}`.trim();
      const estatus = u.iCveEstatus === 1 ? 'activo' : 'inactivo';
      const campos = [
        u.iCveUsuario,
        nombre,
        u.cCURP,
        u.cDescEntidadFederativa,
        u.cUsuario,
        u.cEmail,
        estatus,
        u.dFechaUltimaActualizacion
      ]
        .filter(v => v !== null && v !== undefined)
        .map(v => String(v).toLowerCase());
      u._search = campos.join(' | ');
    }
  }

  applySearch(): void {
    const normalized = (this.filterCtrl.value || '').toString().trim().toLowerCase();
    this.dataSource.filter = normalized;
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  clearFilter(): void {
    this.filterCtrl.setValue('');
    this.dataSource.filter = '';
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  restaurarPassword(usuario: REDABILeerListaUsuariosDTO): void {
    Swal.fire({
      title: '¿Restaurar contraseña?',
      text: `¿Desea restaurar la contraseña de ${usuario.cUsuario}?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, restaurar',
      cancelButtonText: 'Cancelar'
    }).then(async (result) => {
      if (result.isConfirmed) {
        this.loading = true;
        try {

          const response = await firstValueFrom(this._UsuarioService.REDABI_RestaurarPassword(usuario));
          // Extraer mensaje desde response.value (si viene) o desde response.msg / response.message
          const obtenerMsg = (resp: any) => {
            if (!resp) { return null; }
            if (resp.value && typeof resp.value === 'string') { return resp.value; }
            if (resp.value && typeof resp.value === 'object') {
              return resp.value.msg || resp.value.message || null;
            }
            return resp.msg || resp.message || null;
          };
          const msg = obtenerMsg(response) || 'Operación completada.';

          if (response.value) {
            await Swal.fire({
              title: 'Password restaurado',
              text: msg,
              icon: 'success',
              confirmButtonColor: '#3085d6',
              confirmButtonText: 'Aceptar'
            });
            this.cargarUsuarios();
          } else {
            await Swal.fire({
              title: 'No se pudo restaurar',
              text: msg,
              icon: 'error',
              confirmButtonColor: '#3085d6',
              confirmButtonText: 'Aceptar'
            });
          }

        } catch (error) {
          this._utilidadService.mostrarAlerta('Error al restaurar password', 'error');
        } finally {
          this.loading = false;
        }
      }
    });
  }

  restaurarEstatus(usuario: REDABILeerListaUsuariosDTO): void {
    Swal.fire({
      title: '¿Restaurar estatus?',
      text: `¿Desea restaurar el estatus de ${usuario.cUsuario}?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, restaurar',
      cancelButtonText: 'Cancelar'
    }).then(async (result) => {
      if (result.isConfirmed) {
        this.loading = true;
        try {
          const response = await firstValueFrom(this._UsuarioService.REDABI_RestaurarUsuarioEstatus(usuario));
          const obtenerMsg = (resp: any) => {
            if (!resp) { return null; }
            if (resp.value && typeof resp.value === 'string') { return resp.value; }
            if (resp.value && typeof resp.value === 'object') {
              return resp.value.msg || resp.value.message || null;
            }
            return resp.msg || resp.message || null;
          };
          const msg = obtenerMsg(response) || 'Operación completada.';

          if (response.value) {
            await Swal.fire({
              title: 'Estatus restaurado',
              text: msg,
              icon: 'success',
              confirmButtonColor: '#3085d6',
              confirmButtonText: 'Aceptar'
            });
            this.cargarUsuarios();
          } else {
            await Swal.fire({
              title: 'No se pudo restaurar',
              text: msg,
              icon: 'error',
              confirmButtonColor: '#3085d6',
              confirmButtonText: 'Aceptar'
            });
          }
        } catch (error) {
          this._utilidadService.mostrarAlerta('Error al restaurar estatus', 'error');
        } finally {
          this.loading = false;
        }
      }
    });
  }

}
