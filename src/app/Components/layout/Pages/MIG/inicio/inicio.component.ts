import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';

@Component({
    selector: 'app-inicio',
    templateUrl: './inicio.component.html',
    styleUrls: ['./inicio.component.css'],
    standalone: false
})


export class InicioComponent implements OnInit {

  constructor(
    private router: Router,
    private _utilidadServicio: UtilidadService,

  ) { 

    
  }

  ngOnInit() {
const usuario = this._utilidadServicio.obtenerSesionUsuarioStorage();
if (usuario === null) {
      console.warn('🏠 [InicioComponent] No hay usuario, redirigiendo a login');
      this.router.navigate(['/login']);
    }
    else {
      // El inicio de JCF lo decide el permiso de la página (mig_roloperacion), no el rol:
      // quien tiene JCF_Inicio entra ahí; al admin se le quita esa casilla en Roles.
      const permisoJcf = this._utilidadServicio.obtenerPermisoDePagina('JCF_Inicio');
      if (permisoJcf && (permisoJcf.bAcceso || permisoJcf.bConsulta)) {
        this.router.navigate(['pages/JCF_Inicio']);
        return;
      }

      // Igual para Oficinas Centrales: quien tiene REDABI_OCInicio entra a su seguimiento.
      const permisoOc = this._utilidadServicio.obtenerPermisoDePagina('REDABI_OCInicio');
      if (permisoOc && (permisoOc.bAcceso || permisoOc.bConsulta)) {
        this.router.navigate(['pages/REDABI_OCInicio']);
        return;
      }

      // Roles NC / Admin (0, 3, 4, 6, 9, 10, 11), APB-DG (19) y Consultivo (22)
      const rolesNC = [0, 3, 4, 6, 9, 10, 11, 19, 22];
      // Roles Tecnico (1, 8) y Coordinador de Zona (20), que comparte su inicio sin dashboard
      const rolesTecnico = [1, 8, 20];

      if (rolesNC.includes(usuario.iCveRol)) {
        this.router.navigate(['pages/MIG_NCInicio']);
      }
      else if (rolesTecnico.includes(usuario.iCveRol) || (usuario.iCveTecnico && usuario.iCveTecnico > 0)) {
        this.router.navigate(['pages/MIG_TecnicoInicio']);
      }
      else {
        if (usuario.iCveEntidadFederativa === null) {
          this.router.navigate(['pages/MIG_NCInicio']);
        }
        else {
          this.router.navigate(['pages/MIG_EEInicio']);
        }
      }
    }
  }
}


