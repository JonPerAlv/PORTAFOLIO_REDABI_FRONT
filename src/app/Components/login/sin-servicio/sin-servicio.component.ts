import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { MIGService } from 'src/app/Services/mig.service';
import { interval, Subscription } from 'rxjs';

@Component({
    selector: 'app-sin-servicio',
    templateUrl: './sin-servicio.component.html',
    styleUrls: ['./sin-servicio.component.css'],
    standalone: false
})
export class SinServicioComponent implements OnInit, OnDestroy {
  isLoading = false;
  statusMessage: string | null = null;
  private autoCheckSub?: Subscription;constructor(private migService: MIGService, private router: Router) { }

  ngOnInit(): void {
    

    // Inicia verificación cada 30 segundos
    this.autoCheckSub = interval(30000).subscribe(() => {
      this.verificarConexion(false); // Sin loading visible
    });
  }

  ngOnDestroy(): void {
    this.autoCheckSub?.unsubscribe();
  }

  verificarConexion(showLoading: boolean = true): void {
    if (showLoading) this.isLoading = true;
    this.statusMessage = null;

    this.migService.verificarConexionAPI().subscribe({
      next: (data) => {
        if (data.status) {
          this.migService.verificarConexionBD().subscribe({
            next: (data2) => {
              this.isLoading = false;

              if (data2.status && data2.value === 1) {
                this.statusMessage = 'Conexión establecida. Redirigiendo...';
                setTimeout(() => {
                  this.router.navigate(['/login']);
                }, 1500);
              } else if (showLoading) {
                this.statusMessage = 'Sin conexión a base de datos';
              }
            },
            error: () => {
              this.isLoading = false;
              if (showLoading) {
                this.statusMessage = 'Error al verificar base de datos';
              }
            }
          });
        } else {
          this.isLoading = false;
          if (showLoading) {
            this.statusMessage = 'Error al verificar conexión API';
          }
        }
      },
      error: () => {
        this.isLoading = false;
        if (showLoading) {
          this.statusMessage = 'Error al verificar conexión API';
        }
      }
    });
  }
}


