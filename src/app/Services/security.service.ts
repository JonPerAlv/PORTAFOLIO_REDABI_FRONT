import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import { StorageService } from './storage.service';
import { Router } from '@angular/router';
import { UtilidadService } from '../Reutilizable/utilidad.service';

@Injectable({
  providedIn: 'root',
})
export class SecurityService {
  IsAuthorized: any;


  isLogged = new Subject<boolean>();
  private logging: boolean = false;

  private authSource = new Subject<boolean>();
  authChallenge$ = this.authSource.asObservable();

  constructor(
    private storeService: StorageService  ) {
    if (this.storeService.retrieve('IsAuthorized') !== '') {
      this.IsAuthorized = this.storeService.retrieve('IsAuthorized');
      this.authSource.next(this.IsAuthorized);
    }
  }

  GetToken(): any {
    return this.storeService.retrieve('authData');
  }

  ResetAuthData() {
    this.storeService.store('authData', '');
    this.IsAuthorized = false;
    this.storeService.store('IsAuthorized', false);
  }

  SetAuthData(token: any) {
    this.storeService.store('authData', token);
    this.IsAuthorized = true;
    this.storeService.store('IsAuthorized', true);

    this.authSource.next(true);
  }

  LogOff() {
    this.ResetAuthData();

    this.isLogged.next(false);
    this.logging = false;

    this.authSource.next(false);
  }

  loging() {
    this.isLogged.next(true);
    this.logging = true;
  }

  isLogging() {
    return this.logging;
  }
}
