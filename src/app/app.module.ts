import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { NgbModule } from '@ng-bootstrap/ng-bootstrap';
import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { HTTP_INTERCEPTORS, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

import { SharedModule } from './Reutilizable/shared/shared.module';
import { LayoutComponent } from './Components/layout/layout.component';

import { LoginComponent } from './Components/login/login/login.component';
import { SinServicioComponent } from './Components/login/sin-servicio/sin-servicio.component';

import { MatPaginatorIntl } from '@angular/material/paginator';
import { getEspañolPaginatorIntl } from './Reutilizable/espanol-paginator-intl';
import { RouterModule } from '@angular/router';
import { DateAdapter, MAT_DATE_FORMATS, MAT_DATE_LOCALE } from '@angular/material/core';
import { MAT_TOOLTIP_DEFAULT_OPTIONS, MatTooltipDefaultOptions } from '@angular/material/tooltip';

import { MatGridListModule } from '@angular/material/grid-list';
import { MatCardModule } from '@angular/material/card';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { JwtInterceptor } from './Interceptor/jwt-interceptor';

import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatMomentDateModule, MomentDateAdapter } from '@angular/material-moment-adapter';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { NgxMaterialTimepickerModule } from 'ngx-material-timepicker';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';

import { HashLocationStrategy, LocationStrategy } from '@angular/common';
import { RouteReuseStrategy } from '@angular/router';
import { AppRouteReuseStrategy } from './core/route-reuse.strategy';
import { MatChipsModule } from '@angular/material/chips';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatExpansionModule } from '@angular/material/expansion';
import { MY_DATE_FORMATS } from './Reutilizable/date-format';


import { APP_INITIALIZER } from '@angular/core';
import { ConfigService } from './Services/config.service';

@NgModule({
    declarations: [
        AppComponent,
        LayoutComponent,
        LoginComponent,
        SinServicioComponent,
    ],
    bootstrap: [AppComponent], imports: [
        BrowserModule,
        BrowserAnimationsModule,
        AppRoutingModule,
        SharedModule,
        NgbModule,
        MatGridListModule,
        MatCardModule,
        MatMenuModule,
        MatIconModule,
        MatButtonModule,
        MatDatepickerModule,
        MatMomentDateModule,
        MatInputModule,
        NgxMaterialTimepickerModule,
        MatChipsModule,
        MatSelectModule,
        MatButtonToggleModule,
        MatExpansionModule,
        FormsModule,
        ReactiveFormsModule // Make sure to include your route configurations inside forRoot
    ], providers: [
        { provide: HTTP_INTERCEPTORS, useClass: JwtInterceptor, multi: true },
        { provide: MatPaginatorIntl, useValue: getEspañolPaginatorIntl() },
        { provide: MAT_DATE_FORMATS, useValue: MY_DATE_FORMATS },
        { provide: MAT_DATE_LOCALE, useValue: 'es-MX' },
        { provide: DateAdapter, useClass: MomentDateAdapter, deps: [MAT_DATE_LOCALE] },
        { provide: MAT_TOOLTIP_DEFAULT_OPTIONS, useValue: { showDelay: 200, hideDelay: 100, touchGestures: 'auto' } as MatTooltipDefaultOptions },
        ////    { provide: LocationStrategy, useClass: HashLocationStrategy },
        { provide: LocationStrategy, useClass: HashLocationStrategy },
        { provide: RouteReuseStrategy, useClass: AppRouteReuseStrategy },
        {
          provide: APP_INITIALIZER,
          useFactory: (configService: ConfigService) => () => configService.loadConfig(),
          deps: [ConfigService],
          multi: true
        },
        provideHttpClient(withInterceptorsFromDi()),
    ]
})
export class AppModule { }

//Al principio solo Dios y yo sabiamos como funcionaba esto
//Ahora solo Dios sabe, suerte programador
//JPA
