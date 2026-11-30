import { Component, OnInit, ViewEncapsulation } from '@angular/core';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';

@Component({
  selector: 'app-mig-nc-inicio',
  templateUrl: './mig-nc-inicio.component.html',
  styleUrls: ['./mig-nc-inicio.component.css'],
  standalone: false,
  encapsulation: ViewEncapsulation.None
})
export class MIGNCInicioComponent implements OnInit {
  usuario: any;
  esDireccion: boolean = false;

  constructor(
    private _utilidadServicio: UtilidadService
  ) { }

  ngOnInit() {
    this.usuario = this._utilidadServicio.obtenerSesionUsuarioStorage();
    // APB-DG (19) y Consultivo (22); los demás roles NC conservan el inicio general.
    this.esDireccion = [19, 22].includes(this.usuario?.iCveRol);
  }
}
