import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { LayoutComponent } from './layout.component';
import { InicioComponent } from './Pages/MIG/inicio/inicio.component';
import { MIGTecnicoInicioComponent } from './Pages/MIG/mig-tecnico-inicio/mig-tecnico-inicio.component';
import { MIGNCInicioComponent } from './Pages/MIG/mig-nc-inicio/mig-nc-inicio.component';
import { MIGEEInicioComponent } from './Pages/MIG/mig-ee-inicio/mig-ee-inicio.component';
import { MIGSinPermisoComponent } from './Pages/MIG/mig-sin-permiso/mig-sin-permiso.component';
import { AuthGuard } from '../../Guard/auth-guard';
import { TransferenciaProductoresComponent } from './Pages/REDABI/migracion-productores/transferencia-productores.component';
import { TransferenciaComunidadesComponent } from './Pages/REDABI/transferencia-comunidades/transferencia-comunidades.component';
import { OcInicioComponent } from './Pages/REDABI/oficinas-centrales/oc-inicio/oc-inicio.component';
import { OcCuellosBotellaComponent } from './Pages/REDABI/oficinas-centrales/oc-cuellos-botella/oc-cuellos-botella.component';
import { OcTecnicosComponent } from './Pages/REDABI/oficinas-centrales/oc-tecnicos/oc-tecnicos.component';

import { MIGDatosUsuarioComponent } from './Pages/MIG/mig-datos-usuario/mig-datos-usuario.component';
import { MIGGestionUsuariosComponent } from './Pages/MIG/mig-gestion-usuarios/mig-gestion-usuarios.component';
import { MIGGestionrolesUsuarioComponent } from './Pages/MIG/mig-gestionroles-usuario/mig-gestionroles-usuario.component';
import { MIGRegistroUsuariosComponent } from './Pages/MIG/mig-registro-usuarios/mig-registro-usuarios.component';
import { MIGRecuperarPAsswordComponent } from './Pages/MIG/mig-recuperar-password/mig-recuperar-password.component';
import { REDABIListaTecnicosComponent } from './Pages/REDABI/redabi-lista-tecnicos/redabi-lista-tecnicos.component';
import { REDABIDatosTecnicoComponent } from './Pages/REDABI/redabi-datos-tecnico/redabi-datos-tecnico.component';
import { AdminUsuariosCrudComponent } from './Pages/ADMIN/admin-usuarios-crud/admin-usuarios-crud.component';
import { AdminRolesCrudComponent } from './Pages/ADMIN/admin-roles-crud/admin-roles-crud.component';
import { AdminAvisosCrudComponent } from './Pages/ADMIN/admin-avisos-crud/admin-avisos-crud.component';
import { AdminDriveConfigComponent } from './Pages/ADMIN/admin-drive-config/admin-drive-config.component';
import { RedabiHistorialComponent } from './Pages/REDABI/redabi-historial/redabi-historial.component';
import { RedabiConfiguracionComponent } from './Pages/REDABI/redabi-configuracion/redabi-configuracion.component';
import { RedabiListaProductoresComponent } from './Pages/REDABI/redabi-lista-productores/redabi-lista-productores.component';
import { RedabiPeriodosCapturaComponent } from './Pages/REDABI/redabi-periodos-captura/redabi-periodos-captura.component';
import { REDABINCEditDatosTecnicoComponent } from './Pages/REDABI/redabi-nc-edit-datos-tecnico/redabi-nc-edit-datos-tecnico.component';
import { RedabiReportesComponent } from './Pages/REDABI/redabi-reportes/redabi-reportes.component';
import { CatCargoTecnicoComponent } from './Pages/ADMIN/cat-cargo-tecnico/cat-cargo-tecnico.component';
import { CatCategoriaCultivoComponent } from './Pages/ADMIN/cat-categoria-cultivo/cat-categoria-cultivo.component';
import { CatUniversidadComponent } from './Pages/ADMIN/cat-universidad/cat-universidad.component';
import { CatPerfilAcademicoComponent } from './Pages/ADMIN/cat-perfil-academico/cat-perfil-academico.component';
import { CatGrupoIndigenaComponent } from './Pages/ADMIN/cat-grupo-indigena/cat-grupo-indigena.component';
import { CatLenguaIndigenaComponent } from './Pages/ADMIN/cat-lengua-indigena/cat-lengua-indigena.component';
import { CatSistemaCultivoComponent } from './Pages/ADMIN/cat-sistema-cultivo/cat-sistema-cultivo.component';
import { CatEstatusAcademicoComponent } from './Pages/ADMIN/cat-estatus-academico/cat-estatus-academico.component';
import { CatGradoAcademicoComponent } from './Pages/ADMIN/cat-grado-academico/cat-grado-academico.component';
import { CatSexoComponent } from './Pages/ADMIN/cat-sexo/cat-sexo.component';
import { AdminCatDinamicoComponent } from './Pages/ADMIN/admin-cat-dinamico/admin-cat-dinamico.component';
import { CargaMasivaTecnicosComponent } from './Pages/ADMIN/carga-masiva-tecnicos/carga-masiva-tecnicos.component';
import { REDABIDashboardGeneralComponent } from './Pages/REDABI/redabi-dashboard-general/redabi-dashboard-general.component';
import { RedabiRegistroProductorComponent } from './Pages/REDABI/redabi-registro-productor/redabi-registro-productor.component';
import { RedabiRegistroComunidadComponent } from './Pages/REDABI/redabi-registro-comunidad/redabi-registro-comunidad.component';
import { RedabiListaComunidadesComponent } from './Pages/REDABI/redabi-lista-comunidades/redabi-lista-comunidades.component';
import { RedabiRevisionesComponent } from './Pages/REDABI/redabi-revisiones/redabi-revisiones.component';
import { AdminAsignacionCzComponent } from './Pages/ADMIN/admin-asignacion-cz/admin-asignacion-cz.component';
import { RedabiRastreoDocumentalComponent } from './Pages/REDABI/redabi-rastreo-documental/redabi-rastreo-documental.component';
import { RedabiReportesCompartidosComponent } from './Pages/REDABI/redabi-reportes-compartidos/redabi-reportes-compartidos.component';
import { RedabiValidacionDocumentalComponent } from './Pages/REDABI/redabi-validacion-documental/redabi-validacion-documental.component';
import { DescargaFormatosComponent } from './Pages/REDABI/descarga-formatos/descarga-formatos.component';
import { RedabiBitacoraTecnicoComponent } from './Pages/REDABI/redabi-bitacora-tecnico/redabi-bitacora-tecnico.component';
import { RedabiBitacoraConsultaComponent } from './Pages/REDABI/redabi-bitacora-consulta/redabi-bitacora-consulta.component';
import { RedabiSeguimientoVegetativoComponent } from './Pages/REDABI/redabi-seguimiento-vegetativo/redabi-seguimiento-vegetativo.component';
import { RedabiIndicadoresMaizListaComponent } from './Pages/REDABI/redabi-indicadores-maiz-lista/redabi-indicadores-maiz-lista.component';
import { RedabiIndicadoresMaizComponent } from './Pages/REDABI/redabi-indicadores-maiz/redabi-indicadores-maiz.component';
import { CambiosSinGuardarGuard } from '../../Guard/cambios-sin-guardar.guard';
import { NotebookConsultasComponent } from './Pages/REDABI/notebook-consultas/notebook-consultas.component';
import { NotebookConsultasEstatalComponent } from './Pages/REDABI/notebook-consultas/notebook-consultas-estatal/notebook-consultas-estatal.component';
import { JCF_AnexoBModalComponent } from './Pages/JCF/jcf-anexo-b-modal/jcf-anexo-b-modal.component';
import { JCF_CargaComponent } from './Pages/JCF/jcf-carga/jcf-carga.component';
import { JCF_ExcepcionesComponent } from './Pages/JCF/jcf-excepciones/jcf-excepciones.component';
import { JCF_InicioComponent } from './Pages/JCF/jcf-inicio/jcf-inicio.component';
import { JCF_PadronTecnicoComponent } from './Pages/JCF/jcf-padron-tecnico/jcf-padron-tecnico.component';
import { JCF_PadronTutoresComponent } from './Pages/JCF/jcf-padron-tutores/jcf-padron-tutores.component';
import { JCF_PadronJovenesComponent } from './Pages/JCF/jcf-padron-jovenes/jcf-padron-jovenes.component';
import { JCF_SolicitudBajaModalComponent } from './Pages/JCF/jcf-solicitud-baja-modal/jcf-solicitud-baja-modal.component';
import { JCF_TableroEnlaceComponent } from './Pages/JCF/jcf-tablero-enlace/jcf-tablero-enlace.component';
import { JCF_TableroNacionalComponent } from './Pages/JCF/jcf-tablero-nacional/jcf-tablero-nacional.component';
import { JCF_VerificarBajasComponent } from './Pages/JCF/jcf-verificar-bajas/jcf-verificar-bajas.component';
import { JCF_TramitarBajasComponent } from './Pages/JCF/jcf-tramitar-bajas/jcf-tramitar-bajas.component';
import { JCF_PadronBajasComponent } from './Pages/JCF/jcf-padron-bajas/jcf-padron-bajas.component';

// Componentes del Módulo JCF (Jóvenes Construyendo el Futuro)

const routes: Routes = [{
  path: '',
  component: LayoutComponent,
  children: [
    { path: '', component: InicioComponent, pathMatch: "full" },
    { path: 'NotebookConsultas', component: NotebookConsultasComponent, canActivate: [AuthGuard], data: { name: 'NotebookConsultas' } },
    { path: 'NotebookConsultasEstatal', component: NotebookConsultasEstatalComponent, canActivate: [AuthGuard], data: { name: 'NotebookConsultasEstatal' } },
    { path: 'MIG_SinPermiso', component: MIGSinPermisoComponent, canActivate: [AuthGuard], data: { name: 'MIG_SinPermiso' } },
    { path: 'Inicio', component: InicioComponent, canActivate: [AuthGuard], data: { name: 'Inicio' } },
    { path: 'MIG_TecnicoInicio', component: MIGTecnicoInicioComponent, canActivate: [AuthGuard], data: { name: 'MIG_TecnicoInicio' } },
    { path: 'MIG_NCInicio', component: MIGNCInicioComponent, canActivate: [AuthGuard], data: { name: 'MIG_NCInicio' } },
    { path: 'MIG_EEInicio', component: MIGEEInicioComponent, canActivate: [AuthGuard], data: { name: 'MIG_EEInicio' } },
    { path: 'MIG_DatosUsuario', component: MIGDatosUsuarioComponent, canActivate: [AuthGuard], data: { name: 'MIG_DatosUsuario' } },
    { path: 'REDABI_DatosTecnico', component: REDABINCEditDatosTecnicoComponent, canActivate: [AuthGuard], data: { name: 'REDABI_DatosTecnico' } },
    { path: 'MIG_RecuperarPAssword', component: MIGRecuperarPAsswordComponent, canActivate: [AuthGuard], data: { name: 'MIG_RecuperarPAssword' } },

    // Rutas del Módulo JCF (Jóvenes Construyendo el Futuro)
    { path: 'JCF_Inicio', component: JCF_InicioComponent, canActivate: [AuthGuard], data: { name: 'JCF_Inicio' } },
    { path: 'JCF_InicioComponent', component: JCF_InicioComponent, canActivate: [AuthGuard], data: { name: 'JCF_Inicio' } },
    { path: 'JCF_CargaComponent', component: JCF_CargaComponent, canActivate: [AuthGuard], data: { name: 'JCF_CargaComponent' } },
    { path: 'JCF_ExcepcionesComponent', component: JCF_ExcepcionesComponent, canActivate: [AuthGuard], data: { name: 'JCF_ExcepcionesComponent' } },
    { path: 'JCF_TableroNacionalComponent', component: JCF_TableroNacionalComponent, canActivate: [AuthGuard], data: { name: 'JCF_TableroNacionalComponent' } },
    { path: 'JCF_PadronTutoresComponent', component: JCF_PadronTutoresComponent, canActivate: [AuthGuard], data: { name: 'JCF_PadronTutoresComponent' } },
    { path: 'JCF_PadronJovenesComponent', component: JCF_PadronJovenesComponent, canActivate: [AuthGuard], data: { name: 'JCF_PadronJovenesComponent' } },
    { path: 'JCF_TableroEnlaceComponent', component: JCF_TableroEnlaceComponent, canActivate: [AuthGuard], data: { name: 'JCF_TableroEnlaceComponent' } },
    { path: 'JCF_VerificarBajasComponent', component: JCF_VerificarBajasComponent, canActivate: [AuthGuard], data: { name: 'JCF_VerificarBajasComponent' } },
    { path: 'JCF_TramitarBajasComponent', component: JCF_TramitarBajasComponent, canActivate: [AuthGuard], data: { name: 'JCF_TramitarBajasComponent' } },
    { path: 'JCF_PadronBajasComponent', component: JCF_PadronBajasComponent, canActivate: [AuthGuard], data: { name: 'JCF_PadronBajasComponent' } },
    { path: 'JCF_PadronTecnicoComponent', component: JCF_PadronTecnicoComponent, canActivate: [AuthGuard], data: { name: 'JCF_PadronTecnicoComponent' } },
    { path: 'JCF_AnexoBModalComponent', component: JCF_AnexoBModalComponent, canActivate: [AuthGuard], data: { name: 'JCF_AnexoBModalComponent' } },
    { path: 'JCF_SolicitudBajaModalComponent', component: JCF_SolicitudBajaModalComponent, canActivate: [AuthGuard], data: { name: 'JCF_SolicitudBajaModalComponent' } },
    // Nuevas rutas del flujo continuo JCF (máquina de estados / reconciliación)
    { path: 'JCF_ReconciliarPadron', component: JCF_CargaComponent, canActivate: [AuthGuard], data: { name: 'JCF_ReconciliarPadron' } },
    { path: 'JCF_CorreccionManual', component: JCF_ExcepcionesComponent, canActivate: [AuthGuard], data: { name: 'JCF_CorreccionManual' } },
    { path: 'JCF_BandejaExcepciones', component: JCF_ExcepcionesComponent, canActivate: [AuthGuard], data: { name: 'JCF_BandejaExcepciones' } },

    // Administración (Roles y Usuarios)
    { path: 'AdminUsuarios', component: AdminUsuariosCrudComponent, canActivate: [AuthGuard], data: { name: 'AdminUsuarios' } },
    { path: 'AdminRoles', component: AdminRolesCrudComponent, canActivate: [AuthGuard], data: { name: 'AdminRoles' } },
    { path: 'AdminAvisos', component: AdminAvisosCrudComponent, canActivate: [AuthGuard], data: { name: 'AdminAvisos' } },
    { path: 'AdminDriveConfig', component: AdminDriveConfigComponent, canActivate: [AuthGuard], data: { name: 'AdminDriveConfig' } },
    { path: 'Reportes', component: RedabiReportesComponent, canActivate: [AuthGuard], data: { name: 'Reportes' } },

    // Legacy User endpoints (in case you need them depending on role configuration, keeping them if they are bound)
    { path: 'MIG_GestionUsuarios', component: MIGGestionUsuariosComponent, canActivate: [AuthGuard], data: { name: 'MIG_GestionUsuarios', reuse: true } },
    { path: 'MIG_GestionrolesUsuario', component: MIGGestionrolesUsuarioComponent, canActivate: [AuthGuard], data: { name: 'MIG_GestionrolesUsuario', reuse: true } },
    { path: 'MIG_RegistroUsuarios', component: MIGRegistroUsuariosComponent, canActivate: [AuthGuard], data: { name: 'MIG_RegistroUsuarios' } },

    // Gestión de Técnicos
    { path: 'REDABI_ListaTecnicos', component: REDABIListaTecnicosComponent, canActivate: [AuthGuard], data: { name: 'REDABI_ListaTecnicos' } },
    { path: 'REDABI_DashboardGeneral', component: REDABIDashboardGeneralComponent, canActivate: [AuthGuard], data: { name: 'REDABI_DashboardGeneral' } },
    { path: 'REDABI_Historial', component: RedabiHistorialComponent, canActivate: [AuthGuard], data: { name: 'REDABI_Historial' } },
    { path: 'REDABI_Configuracion', component: RedabiConfiguracionComponent, canActivate: [AuthGuard], data: { name: 'REDABI_Configuracion' } },
    { path: 'REDABI_ListaProductores', component: RedabiListaProductoresComponent, canActivate: [AuthGuard], data: { name: 'REDABI_ListaProductores' } },
    { path: 'REDABI_ListaComunidades', component: RedabiListaComunidadesComponent, canActivate: [AuthGuard], data: { name: 'REDABI_ListaComunidades' } },
    { path: 'REDABI_Revisiones', component: RedabiRevisionesComponent, canActivate: [AuthGuard], data: { name: 'REDABI_Revisiones' } },

    // Oficinas Centrales (rol 23)
    { path: 'REDABI_OCInicio', component: OcInicioComponent, canActivate: [AuthGuard], data: { name: 'REDABI_OCInicio' } },
    { path: 'REDABI_OCCuellosBotella', component: OcCuellosBotellaComponent, canActivate: [AuthGuard], data: { name: 'REDABI_OCCuellosBotella' } },
    { path: 'REDABI_OCTecnicos', component: OcTecnicosComponent, canActivate: [AuthGuard], data: { name: 'REDABI_OCTecnicos' } },
    { path: 'AdminAsignacionCZ', component: AdminAsignacionCzComponent, canActivate: [AuthGuard], data: { name: 'AdminAsignacionCZ' } },
    { path: 'REDABI_PeriodosCaptura', component: RedabiPeriodosCapturaComponent, canActivate: [AuthGuard], data: { name: 'REDABI_PeriodosCaptura' } },
    { path: 'REDABI_NC_Edit_Datos_Tecnico', component: REDABINCEditDatosTecnicoComponent, canActivate: [AuthGuard], data: { name: 'REDABI_NC_Edit_Datos_Tecnico' } },
    
    // Catálogos Dinámicos (Solo roles 0 y 6)
    { path: 'AdminCatDinamico', component: AdminCatDinamicoComponent, canActivate: [AuthGuard], data: { name: 'AdminCatDinamico' } },
    { path: 'CatCargoTecnico', component: CatCargoTecnicoComponent, canActivate: [AuthGuard], data: { name: 'CatCargoTecnico' } },
    { path: 'CatCategoriaCultivo', component: CatCategoriaCultivoComponent, canActivate: [AuthGuard], data: { name: 'CatCategoriaCultivo' } },
    { path: 'CatPerfilAcademico', component: CatPerfilAcademicoComponent, canActivate: [AuthGuard], data: { name: 'CatPerfilAcademico' } },
    { path: 'CatUniversidad', component: CatUniversidadComponent, canActivate: [AuthGuard], data: { name: 'CatUniversidad' } },
    { path: 'CatGrupoIndigena', component: CatGrupoIndigenaComponent, canActivate: [AuthGuard], data: { name: 'CatGrupoIndigena' } },
    { path: 'CatLenguaIndigena', component: CatLenguaIndigenaComponent, canActivate: [AuthGuard], data: { name: 'CatLenguaIndigena' } },
    { path: 'CatSistemaCultivo', component: CatSistemaCultivoComponent, canActivate: [AuthGuard], data: { name: 'CatSistemaCultivo' } },
    { path: 'CatEstatusAcademico', component: CatEstatusAcademicoComponent, canActivate: [AuthGuard], data: { name: 'CatEstatusAcademico' } },
    { path: 'CatGradoAcademico', component: CatGradoAcademicoComponent, canActivate: [AuthGuard], data: { name: 'CatGradoAcademico' } },
    { path: 'CatSexo', component: CatSexoComponent, canActivate: [AuthGuard], data: { name: 'CatSexo' } },
    
    // Carga Masiva
    { path: 'CargaMasivaTecnicos', component: CargaMasivaTecnicosComponent, canActivate: [AuthGuard], data: { name: 'CargaMasivaTecnicos' } },
    { path: 'REDABI_RegistroProductor', component: RedabiRegistroProductorComponent, canActivate: [AuthGuard], data: { name: 'REDABI_RegistroProductor' } },
    { path: 'REDABI_RegistroComunidad', component: RedabiRegistroComunidadComponent, canActivate: [AuthGuard], data: { name: 'REDABI_RegistroComunidad' } },
    { path: 'REDABI_RastreoDocumental', component: RedabiRastreoDocumentalComponent, canActivate: [AuthGuard], data: { name: 'REDABI_RastreoDocumental' } },
    { path: 'REDABI_TransferenciaProductores', component: TransferenciaProductoresComponent, canActivate: [AuthGuard], data: { name: 'REDABI_TransferenciaProductores' } },
    { path: 'REDABI_TransferenciaComunidades', component: TransferenciaComunidadesComponent, canActivate: [AuthGuard], data: { name: 'REDABI_TransferenciaComunidades' } },
    { path: 'REDABI_ReportesCompartidos', component: RedabiReportesCompartidosComponent, canActivate: [AuthGuard], data: { name: 'REDABI_ReportesCompartidos' } },
    { path: 'REDABI_ValidacionDocumental', component: RedabiValidacionDocumentalComponent, canActivate: [AuthGuard], data: { name: 'REDABI_ValidacionDocumental' } },
    { path: 'DescargaFormatos', component: DescargaFormatosComponent, canActivate: [AuthGuard], data: { name: 'DescargaFormatos' } },
    { path: 'REDABI_BitacoraTecnico', component: RedabiBitacoraTecnicoComponent, canActivate: [AuthGuard], data: { name: 'REDABI_BitacoraTecnico' } },
    { path: 'REDABI_BitacoraConsulta', component: RedabiBitacoraConsultaComponent, canActivate: [AuthGuard], data: { name: 'REDABI_BitacoraConsulta' } },
    { path: 'REDABI_SeguimientoVegetativo', component: RedabiSeguimientoVegetativoComponent, canActivate: [AuthGuard], data: { name: 'REDABI_SeguimientoVegetativo' } },
    { path: 'REDABI_IndicadoresMaiz', component: RedabiIndicadoresMaizListaComponent, canActivate: [AuthGuard], data: { name: 'REDABI_IndicadoresMaiz' } },
    { path: 'REDABI_IndicadoresMaiz/:iCveParcela', component: RedabiIndicadoresMaizComponent, canActivate: [AuthGuard], canDeactivate: [CambiosSinGuardarGuard], data: { name: 'REDABI_IndicadoresMaiz' } }
  ]
}];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class LayoutRoutingModule { }





