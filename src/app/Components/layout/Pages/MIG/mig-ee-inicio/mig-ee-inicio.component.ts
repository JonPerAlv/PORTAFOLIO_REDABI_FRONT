import { Component, OnInit } from '@angular/core';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';

@Component({
  selector: 'app-mig-ee-inicio',
  templateUrl: './mig-ee-inicio.component.html',
  styleUrls: ['./mig-ee-inicio.component.css'],
  standalone: false
})
export class MIGEEInicioComponent implements OnInit {
  usuario: any;

  constructor(
    private _utilidadServicio: UtilidadService
  ) { }

  ngOnInit() {
this.usuario = this._utilidadServicio.obtenerSesionUsuarioStorage();
  }
}
