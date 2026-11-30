import { NgModule } from '@angular/core';
import { NoPreloading, RouterModule, Routes } from '@angular/router';
import { LoginComponent } from './Components/login/login/login.component';
import { SinServicioComponent } from './Components/login/sin-servicio/sin-servicio.component';

const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' }, // Ruta vacía redirige a 'login'
  { path: 'login', component: LoginComponent, data: { name: 'login' } }, // Ruta de login
  { path: 'sinServicio', component: SinServicioComponent }, // Ruta sin servicio
  {
    path: 'pages',loadChildren: () => import('./Components/layout/layout.module').then((m) => m.LayoutModule), // Lazy loading de LayoutModule

  },
  { path: '**', redirectTo: 'login' }, // Ruta comodín (redirige a 'login')
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { useHash: true ,preloadingStrategy: NoPreloading})], // Habilita HashLocationStrategy
  exports: [RouterModule],
})
export class AppRoutingModule {}

