import { Component } from '@angular/core';
import { Router } from '@angular/router';

@Component({
    selector: 'app-mig-sin-permiso',
    templateUrl: './mig-sin-permiso.component.html',
    styleUrls: ['./mig-sin-permiso.component.css'],
    standalone: false
})
export class MIGSinPermisoComponent {
  constructor(private router: Router) { }

  regresarInicio() {
    this.router.navigate(['/pages/Inicio']);
  }
}
