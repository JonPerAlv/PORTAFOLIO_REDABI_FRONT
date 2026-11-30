import { Injectable } from '@angular/core';
import { CanDeactivate } from '@angular/router';
import { Observable } from 'rxjs';

export interface PuedeSalirConCambios {
  puedeSalir(): boolean | Observable<boolean> | Promise<boolean>;
}

@Injectable({
  providedIn: 'root'
})
export class CambiosSinGuardarGuard implements CanDeactivate<PuedeSalirConCambios> {
  canDeactivate(component: PuedeSalirConCambios): boolean | Observable<boolean> | Promise<boolean> {
    return component && typeof component.puedeSalir === 'function' ? component.puedeSalir() : true;
  }
}
