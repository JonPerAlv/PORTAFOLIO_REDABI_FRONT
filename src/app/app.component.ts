// import { Component, OnDestroy, OnInit } from '@angular/core';
// import { Subscription } from 'rxjs';
// import { SecurityService } from './Services/security.service';
// import { MIGService } from './Services/mig.service';

// @Component({
//   selector: 'app-root',
//   templateUrl: './app.component.html',
//   styleUrls: ['./app.component.css'],
// })
// export class AppComponent implements OnInit, OnDestroy {
//   IsAuthenticated = false;
//   private subsAuth$: Subscription;

//   title = 'REDABI';
//   isLogged: boolean = false;

//   constructor(
//     private _SecurityService: SecurityService,
//     private _MIGService: MIGService
//   ) {
//     this.IsAuthenticated = this._SecurityService.IsAuthorized;

//     this.subsAuth$ = this._SecurityService.authChallenge$.subscribe(
//       (isAuth) => {
//         this.IsAuthenticated = isAuth;
//       }
//     );
//   }

//   ngOnDestroy() {
//     if (this.subsAuth$) {
//       this.subsAuth$.unsubscribe();
//     }
//   }

//   ngOnInit() {
//     this._MIGService.initVersionCheck();
//   }
// }
import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { NavigationEnd, NavigationStart, Router, RouteReuseStrategy } from '@angular/router';
import { filter } from 'rxjs/operators';
import { SecurityService } from './Services/security.service';
import { MIGService } from './Services/mig.service';
import { UtilidadService } from './Reutilizable/utilidad.service';
import { AnalyticsService } from './Services/analytics.service';


@Component({
    selector: 'app-root',
    templateUrl: './app.component.html',
    styleUrls: ['./app.component.css'],
    standalone: false
})
export class AppComponent implements OnInit, OnDestroy {
  IsAuthenticated = false;
  private subsAuth$: Subscription;

  title = 'REDABI';
  isLogged: boolean = false;

  constructor(
    private _SecurityService: SecurityService,
    private _MIGService: MIGService,
    private router: Router,
    private routeReuseStrategy: RouteReuseStrategy,
    private utilidadService: UtilidadService,
    private analytics: AnalyticsService
  ) {
    this.IsAuthenticated = this._SecurityService.IsAuthorized;

    // Rastreo automático de page views via AnalyticsService
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: NavigationEnd) => {
      this.analytics.trackPageView(event.urlAfterRedirects);
    });

    // Limpiar cache de rutas cuando se navega al login (entrada directa o redirección)
    this.router.events.pipe(
      filter(event => event instanceof NavigationStart)
    ).subscribe((event: NavigationStart) => {
      const nav = event as NavigationStart;
      if (nav.url && nav.url.startsWith('/login')) {
        // Notificar a componentes que se entre a login (limpiar caches locales)
        try {
          this.utilidadService.notify();
        } catch (e) {
          console.warn('No se pudo notificar entrada a login', e);
        }

        // Limpiar cache de rutas si la estrategia lo soporta
        try {
          const anyStrategy: any = this.routeReuseStrategy as any;
          if (anyStrategy && typeof anyStrategy.clear === 'function') {
            anyStrategy.clear();
          }
        } catch (e) {
          console.warn('No se pudo limpiar RouteReuseStrategy cache', e);
        }
      }
    });

    this.subsAuth$ = this._SecurityService.authChallenge$.subscribe(
      (isAuth) => {
        this.IsAuthenticated = isAuth;
        if (isAuth) {
          this.analytics.trackLogin(true);
        }
      }
    );
  }

  private getPageTitle(url: string): string {
    const route = url.split('/')[1] || 'home';
    return `REDABI - ${route.charAt(0).toUpperCase() + route.slice(1)}`;
  }

  ngOnDestroy() {
    if (this.subsAuth$) {
      this.subsAuth$.unsubscribe();
    }
  }

  ngOnInit() {
    this._MIGService.initVersionCheck();
  }
}
