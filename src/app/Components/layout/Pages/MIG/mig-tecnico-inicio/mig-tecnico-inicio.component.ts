import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { TecnicosService } from 'src/app/Services/tecnicos.service';
import { AvisosService, AvisoDTO } from 'src/app/Services/avisos.service';

@Component({
  selector: 'app-mig-tecnico-inicio',
  templateUrl: './mig-tecnico-inicio.component.html',
  styleUrls: ['./mig-tecnico-inicio.component.css'],
  standalone: false
})
export class MIGTecnicoInicioComponent implements OnInit {
  usuario: any;
  nombreUsuario: string = '';
  cDescRol: string = '';
  cDescEntidadFederativa: string = '';
  avisos: AvisoDTO[] = [];
  mostrarAvisosLateral: boolean = true;

  constructor(
    private _utilidadServicio: UtilidadService,
    private _tecnicosService: TecnicosService,
    private _avisosService: AvisosService,
    private _router: Router
  ) { }

  abrirElMaiztro() {
    const permisos = this._utilidadServicio.obtenerSesionListaPermisosRolStorage();
    const tieneEstatal = Array.isArray(permisos) && permisos.some(p => (p.cRuta === 'NotebookConsultasEstatal' || p.cNombrePagina === 'NotebookConsultasEstatal') && (p.bAcceso || p.bConsulta));
    if (tieneEstatal) {
      this._router.navigate(['/pages/NotebookConsultasEstatal']);
    } else {
      this._router.navigate(['/pages/NotebookConsultas']);
    }
  }

  ngOnInit() {
    this.usuario = this._utilidadServicio.obtenerSesionUsuarioStorage();
    if (this.usuario) {
      this.actualizarNombreUsuario(this.usuario);
      if (this.usuario.iCveUsuario) {
        this._utilidadServicio.detalleUsuario(this.usuario.iCveUsuario).subscribe((res: any) => {
          if (res && res.status && res.value) {
            this.actualizarNombreUsuario(res.value);
          }
        });
      }
    }
    this.cargarAvisos();
  }

  private actualizarNombreUsuario(u: any) {
    if (!u) return;
    let full = u.cNombrePersona || u.cNombreCompleto;
    if (!full && u.cNombre) {
      full = `${u.cNombre} ${u.cPrimerApellido || ''} ${u.cSegundoApellido || ''}`.trim();
    }
    if (full && !full.includes('@')) {
      this.nombreUsuario = full.toUpperCase();
    } else if (u.cUsuario && !u.cUsuario.includes('@')) {
      this.nombreUsuario = u.cUsuario.toUpperCase();
    } else {
      this.nombreUsuario = u.cUsuario || '';
    }

    const idTec = u.iCveTecnico || u.iCveUsuario;
    if (idTec && (this.nombreUsuario.includes('@') || !this.nombreUsuario)) {
      this._tecnicosService.Leer_V_DatosTecnico(idTec).subscribe({
        next: (res) => {
          if (res && res.status && res.value) {
            const t = res.value;
            const nomTec = `${t.cNombre || ''} ${t.cPrimerApellido || ''} ${t.cSegundoApellido || ''}`.trim();
            if (nomTec) {
              this.nombreUsuario = nomTec.toUpperCase();
            }
          }
        }
      });
    }

    this.cDescRol = u.cDescRol || this.cDescRol;
    this.cDescEntidadFederativa = u.cDescEntidadFederativa || this.cDescEntidadFederativa;
  }

  cargarAvisos() {
    this._avisosService.listar(true).subscribe({
      next: (res) => {
        if (res.status && res.value) {
          this.avisos = res.value;
        }
      }
    });
  }

  toggleAvisos() {
    this.mostrarAvisosLateral = !this.mostrarAvisosLateral;
  }
}
