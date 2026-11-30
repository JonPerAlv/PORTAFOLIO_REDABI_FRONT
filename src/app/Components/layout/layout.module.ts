import { RedabiDocumentosProductorComponent } from './Pages/REDABI/redabi-documentos-productor/redabi-documentos-productor.component';
import { NgModule } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { CurpLectorComponent } from './Pages/REDABI/curp-lector/curp-lector.component';
import { IneLectorComponent } from './Pages/REDABI/ine-lector/ine-lector.component';
import { IneRepartoComponent } from './Pages/REDABI/ine-reparto/ine-reparto.component';
import { TransferenciaProductoresComponent } from './Pages/REDABI/migracion-productores/transferencia-productores.component';

import { LayoutRoutingModule } from './layout-routing.module';
import { SharedModule } from 'src/app/Reutilizable/shared/shared.module';
import { PdfComponent } from './Utilidades/PDF/pdf/pdf.component';


import { NgbModule } from '@ng-bootstrap/ng-bootstrap';

import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatIconModule } from '@angular/material/icon';
import { MatStepperModule } from '@angular/material/stepper';
import { HTTP_INTERCEPTORS } from '@angular/common/http';
import { JwtInterceptor } from 'src/app/Interceptor/jwt-interceptor';

import { MatTableModule } from '@angular/material/table';
import { MatSortModule } from '@angular/material/sort';
import { MatGridListModule } from '@angular/material/grid-list';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatRadioModule } from '@angular/material/radio';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatTreeModule } from '@angular/material/tree';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { NgxMaterialTimepickerModule } from 'ngx-material-timepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialogModule } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatBadgeModule } from '@angular/material/badge';
import { MatChipsModule } from '@angular/material/chips';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { ScrollingModule } from '@angular/cdk/scrolling';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDividerModule } from '@angular/material/divider';

import { InicioComponent } from './Pages/MIG/inicio/inicio.component';
import { MIGTecnicoInicioComponent } from './Pages/MIG/mig-tecnico-inicio/mig-tecnico-inicio.component';
import { MIGNCInicioComponent } from './Pages/MIG/mig-nc-inicio/mig-nc-inicio.component';
import { MIGEEInicioComponent } from './Pages/MIG/mig-ee-inicio/mig-ee-inicio.component';
import { MIGSinPermisoComponent } from './Pages/MIG/mig-sin-permiso/mig-sin-permiso.component';
import { MIGDatosUsuarioComponent } from './Pages/MIG/mig-datos-usuario/mig-datos-usuario.component';
import { MIGGestionUsuariosComponent } from './Pages/MIG/mig-gestion-usuarios/mig-gestion-usuarios.component';
import { MIGGestionrolesUsuarioComponent } from './Pages/MIG/mig-gestionroles-usuario/mig-gestionroles-usuario.component';
import { MIGRecuperarPAsswordComponent } from './Pages/MIG/mig-recuperar-password/mig-recuperar-password.component';
import { MIGRegistroUsuariosComponent } from './Pages/MIG/mig-registro-usuarios/mig-registro-usuarios.component';
import { REDABIListaTecnicosComponent } from './Pages/REDABI/redabi-lista-tecnicos/redabi-lista-tecnicos.component';
import { REDABIDatosTecnicoComponent } from './Pages/REDABI/redabi-datos-tecnico/redabi-datos-tecnico.component';
import { AdminUsuariosCrudComponent } from './Pages/ADMIN/admin-usuarios-crud/admin-usuarios-crud.component';
import { AdminRolesCrudComponent } from './Pages/ADMIN/admin-roles-crud/admin-roles-crud.component';
import { RedabiHistorialComponent } from './Pages/REDABI/redabi-historial/redabi-historial.component';
import { RedabiConfiguracionComponent } from './Pages/REDABI/redabi-configuracion/redabi-configuracion.component';
import { RedabiListaProductoresComponent } from './Pages/REDABI/redabi-lista-productores/redabi-lista-productores.component';
import { RedabiPeriodosCapturaComponent } from './Pages/REDABI/redabi-periodos-captura/redabi-periodos-captura.component';
import { RedabiMigracionDialogComponent } from './Pages/REDABI/redabi-migracion-dialog/redabi-migracion-dialog.component';
import { RedabiProductorDialogComponent } from './Pages/REDABI/redabi-productor-dialog/redabi-productor-dialog.component';
import { REDABINCEditDatosTecnicoComponent } from './Pages/REDABI/redabi-nc-edit-datos-tecnico/redabi-nc-edit-datos-tecnico.component';
import { RedabiReportesComponent } from './Pages/REDABI/redabi-reportes/redabi-reportes.component';
import { RedabiRegistroProductorComponent } from './Pages/REDABI/redabi-registro-productor/redabi-registro-productor.component';
import { RedabiRegistroComunidadComponent } from './Pages/REDABI/redabi-registro-comunidad/redabi-registro-comunidad.component';
import { RedabiListaComunidadesComponent } from './Pages/REDABI/redabi-lista-comunidades/redabi-lista-comunidades.component';
import { RedabiRevisionesComponent } from './Pages/REDABI/redabi-revisiones/redabi-revisiones.component';
import { AdminAsignacionCzComponent } from './Pages/ADMIN/admin-asignacion-cz/admin-asignacion-cz.component';
import { RedabiModuloDialogComponent } from './Pages/REDABI/Modales/redabi-modulo-dialog/redabi-modulo-dialog.component';
import { RedabiIndicadoresMaizListaComponent } from './Pages/REDABI/redabi-indicadores-maiz-lista/redabi-indicadores-maiz-lista.component';
import { RedabiIndicadoresMaizComponent } from './Pages/REDABI/redabi-indicadores-maiz/redabi-indicadores-maiz.component';
import { RedabiIndicadoresMaizTutorialDialogComponent } from './Pages/REDABI/redabi-indicadores-maiz/redabi-indicadores-maiz-tutorial-dialog.component';
import { RedabiIndicadoresMaizFinalizarDialogComponent } from './Pages/REDABI/redabi-indicadores-maiz/redabi-indicadores-maiz-finalizar-dialog.component';
import { RedabiComiteTitularDialogComponent } from './Pages/REDABI/Modales/redabi-comite-titular-dialog/redabi-comite-titular-dialog.component';
import { RedabiElegibilidadTarjetaDialogComponent } from './Pages/REDABI/Modales/redabi-elegibilidad-tarjeta-dialog/redabi-elegibilidad-tarjeta-dialog.component';
import { RedabiSembrandoVidaDialogComponent } from './Pages/REDABI/Modales/redabi-sembrando-vida-dialog/redabi-sembrando-vida-dialog.component';
import { RedabiDescargarCartasSvDialogComponent } from './Pages/REDABI/Modales/redabi-descargar-cartas-sv-dialog/redabi-descargar-cartas-sv-dialog.component';
import { RedabiBitacoraTecnicoComponent } from './Pages/REDABI/redabi-bitacora-tecnico/redabi-bitacora-tecnico.component';
import { RedabiBitacoraConsultaComponent } from './Pages/REDABI/redabi-bitacora-consulta/redabi-bitacora-consulta.component';
import { RedabiSeguimientoVegetativoComponent } from './Pages/REDABI/redabi-seguimiento-vegetativo/redabi-seguimiento-vegetativo.component';

import { BrowserAnimationsModule, NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { CatCargoTecnicoComponent } from './Pages/ADMIN/cat-cargo-tecnico/cat-cargo-tecnico.component';
import { CatCategoriaCultivoComponent } from './Pages/ADMIN/cat-categoria-cultivo/cat-categoria-cultivo.component';
import { CatPerfilAcademicoComponent } from './Pages/ADMIN/cat-perfil-academico/cat-perfil-academico.component';
import { ModalPerfilComponent } from './Pages/ADMIN/cat-perfil-academico/modal-perfil.component';
import { ModalCargoComponent } from './Pages/ADMIN/cat-cargo-tecnico/modal-cargo.component';
import { ModalCategoriaComponent } from './Pages/ADMIN/cat-categoria-cultivo/modal-categoria.component';
import { CatUniversidadComponent } from './Pages/ADMIN/cat-universidad/cat-universidad.component';
import { ModalUniversidadComponent } from './Pages/ADMIN/cat-universidad/modal-universidad.component';
import { CatGrupoIndigenaComponent } from './Pages/ADMIN/cat-grupo-indigena/cat-grupo-indigena.component';
import { ModalGrupoIndigenaComponent } from './Pages/ADMIN/cat-grupo-indigena/modal-grupo-indigena.component';
import { CatLenguaIndigenaComponent } from './Pages/ADMIN/cat-lengua-indigena/cat-lengua-indigena.component';
import { ModalLenguaIndigenaComponent } from './Pages/ADMIN/cat-lengua-indigena/modal-lengua-indigena.component';
import { CatSistemaCultivoComponent } from './Pages/ADMIN/cat-sistema-cultivo/cat-sistema-cultivo.component';
import { ModalSistemaCultivoComponent } from './Pages/ADMIN/cat-sistema-cultivo/modal-sistema-cultivo.component';
import { CatEstatusAcademicoComponent } from './Pages/ADMIN/cat-estatus-academico/cat-estatus-academico.component';
import { ModalEstatusAcademicoComponent } from './Pages/ADMIN/cat-estatus-academico/modal-estatus-academico.component';
import { CatGradoAcademicoComponent } from './Pages/ADMIN/cat-grado-academico/cat-grado-academico.component';
import { ModalGradoAcademicoComponent } from './Pages/ADMIN/cat-grado-academico/modal-grado-academico.component';

import { CatSexoComponent } from './Pages/ADMIN/cat-sexo/cat-sexo.component';
import { NgxMatSelectSearchModule } from 'ngx-mat-select-search';
import { CargaMasivaTecnicosComponent } from './Pages/ADMIN/carga-masiva-tecnicos/carga-masiva-tecnicos.component';
import { REDABIDashboardGeneralComponent } from './Pages/REDABI/redabi-dashboard-general/redabi-dashboard-general.component';
import { RedabiDocumentosComunidadComponent } from './Pages/REDABI/redabi-documentos-comunidad/redabi-documentos-comunidad.component';
import { RedabiRastreoDocumentalComponent } from './Pages/REDABI/redabi-rastreo-documental/redabi-rastreo-documental.component';
import { RedabiReportesCompartidosComponent } from './Pages/REDABI/redabi-reportes-compartidos/redabi-reportes-compartidos.component';
import { RedabiPdfViewerDialogComponent } from './Pages/REDABI/redabi-pdf-viewer-dialog/redabi-pdf-viewer-dialog.component';
import { RedabiValidacionDocumentalComponent } from './Pages/REDABI/redabi-validacion-documental/redabi-validacion-documental.component';
import { DescargaFormatosComponent } from './Pages/REDABI/descarga-formatos/descarga-formatos.component';
import { NotebookConsultasComponent } from './Pages/REDABI/notebook-consultas/notebook-consultas.component';
import { NotebookConsultasEstatalComponent } from './Pages/REDABI/notebook-consultas/notebook-consultas-estatal/notebook-consultas-estatal.component';
import { MaiztraChatComponent } from './Pages/REDABI/maiztra-chat/maiztra-chat.component';
import { InicioDireccionComponent } from './Pages/REDABI/inicio-direccion/inicio-direccion.component';
import { MapaEstadosDireccionComponent } from './Pages/REDABI/inicio-direccion/mapa-estados-direccion.component';
import { OcChipComponent } from './Pages/REDABI/oficinas-centrales/oc-chip.component';
import { OcActualizarComponent } from './Pages/REDABI/oficinas-centrales/oc-actualizar.component';
import { OcInicioComponent } from './Pages/REDABI/oficinas-centrales/oc-inicio/oc-inicio.component';
import { OcEncabezadoComponent } from './Pages/REDABI/oficinas-centrales/oc-encabezado.component';
import { OcCuellosBotellaComponent } from './Pages/REDABI/oficinas-centrales/oc-cuellos-botella/oc-cuellos-botella.component';
import { ReportesDescargaComponent } from './Pages/REDABI/reportes-descarga/reportes-descarga.component';
import { OcTecnicosComponent } from './Pages/REDABI/oficinas-centrales/oc-tecnicos/oc-tecnicos.component';
import { StatCardComponent, LoadingSpinnerComponent, PageHeaderComponent } from 'src/app/Reutilizable/UI';

// Componentes del Módulo JCF (Jóvenes Construyendo el Futuro)
import { JCF_InicioComponent } from './Pages/JCF/jcf-inicio/jcf-inicio.component';
import { JCF_CargaComponent } from './Pages/JCF/jcf-carga/jcf-carga.component';
import { JCF_ExcepcionesComponent } from './Pages/JCF/jcf-excepciones/jcf-excepciones.component';
import { JCF_TableroNacionalComponent } from './Pages/JCF/jcf-tablero-nacional/jcf-tablero-nacional.component';
import { JCF_PadronTutoresComponent } from './Pages/JCF/jcf-padron-tutores/jcf-padron-tutores.component';
import { JCF_PadronJovenesComponent } from './Pages/JCF/jcf-padron-jovenes/jcf-padron-jovenes.component';
import { JCF_TableroEnlaceComponent } from './Pages/JCF/jcf-tablero-enlace/jcf-tablero-enlace.component';
import { JCF_VerificarBajasComponent } from './Pages/JCF/jcf-verificar-bajas/jcf-verificar-bajas.component';
import { JCF_TramitarBajasComponent } from './Pages/JCF/jcf-tramitar-bajas/jcf-tramitar-bajas.component';
import { JCF_PadronBajasComponent } from './Pages/JCF/jcf-padron-bajas/jcf-padron-bajas.component';
import { JCF_PadronTecnicoComponent } from './Pages/JCF/jcf-padron-tecnico/jcf-padron-tecnico.component';
import { JCF_AnexoBModalComponent } from './Pages/JCF/jcf-anexo-b-modal/jcf-anexo-b-modal.component';
import { JCF_SelectComponent } from './Pages/JCF/jcf-select/jcf-select.component';
import { JCF_SolicitudBajaModalComponent } from './Pages/JCF/jcf-solicitud-baja-modal/jcf-solicitud-baja-modal.component';

import { AdminCatDinamicoComponent } from './Pages/ADMIN/admin-cat-dinamico/admin-cat-dinamico.component';
import { AdminAvisosCrudComponent } from './Pages/ADMIN/admin-avisos-crud/admin-avisos-crud.component';
import { ModalAvisoComponent } from './Pages/ADMIN/admin-avisos-crud/modal-aviso.component';
import { TransferenciaComunidadesComponent } from './Pages/REDABI/transferencia-comunidades/transferencia-comunidades.component';
import { AdminDriveConfigComponent } from './Pages/ADMIN/admin-drive-config/admin-drive-config.component';
import { ModalDriveConfigComponent } from './Pages/ADMIN/admin-drive-config/modal-drive-config.component';

@NgModule({
  declarations: [
    AdminDriveConfigComponent,
    ModalDriveConfigComponent,
    AdminCatDinamicoComponent,
    AdminAvisosCrudComponent,
    ModalAvisoComponent,
    PdfComponent,
    InicioComponent,
    MIGTecnicoInicioComponent,
    MIGNCInicioComponent,
    MIGEEInicioComponent,
    MIGSinPermisoComponent,
    MIGDatosUsuarioComponent,
    MIGRegistroUsuariosComponent,
    MIGRecuperarPAsswordComponent,
    MIGGestionUsuariosComponent,
    MIGGestionrolesUsuarioComponent,
    REDABIListaTecnicosComponent,
    REDABIDatosTecnicoComponent,
    AdminUsuariosCrudComponent,
    AdminRolesCrudComponent,
    RedabiHistorialComponent,
    RedabiConfiguracionComponent,
    RedabiListaProductoresComponent,
    RedabiPeriodosCapturaComponent,
    RedabiDocumentosProductorComponent,
    RedabiMigracionDialogComponent,
    RedabiProductorDialogComponent,
    REDABINCEditDatosTecnicoComponent,
    RedabiReportesComponent,
    CatCargoTecnicoComponent,
    CatCategoriaCultivoComponent,
    CatPerfilAcademicoComponent,
    ModalCargoComponent,
    ModalCategoriaComponent,
    ModalPerfilComponent,
    CatUniversidadComponent,
    ModalUniversidadComponent,
    CatGrupoIndigenaComponent,
    ModalGrupoIndigenaComponent,
    CatLenguaIndigenaComponent,
    ModalLenguaIndigenaComponent,
    CatSistemaCultivoComponent,
    ModalSistemaCultivoComponent,
    CatEstatusAcademicoComponent,
    ModalEstatusAcademicoComponent,
    CatGradoAcademicoComponent,
    ModalGradoAcademicoComponent,
    CatSexoComponent,
    CargaMasivaTecnicosComponent,
    REDABIDashboardGeneralComponent,
    RedabiRegistroProductorComponent,
    RedabiRegistroComunidadComponent,
    RedabiListaComunidadesComponent,
    RedabiRevisionesComponent,
    AdminAsignacionCzComponent,
    RedabiModuloDialogComponent,
    RedabiComiteTitularDialogComponent,
    RedabiElegibilidadTarjetaDialogComponent,
    RedabiSembrandoVidaDialogComponent,
    RedabiDescargarCartasSvDialogComponent,
    RedabiDocumentosComunidadComponent,
    RedabiRastreoDocumentalComponent,
    RedabiReportesCompartidosComponent,
    RedabiPdfViewerDialogComponent,
    RedabiValidacionDocumentalComponent,
    DescargaFormatosComponent,
    RedabiBitacoraTecnicoComponent,
    RedabiBitacoraConsultaComponent,
    RedabiSeguimientoVegetativoComponent,
    JCF_InicioComponent,
    JCF_CargaComponent,
    JCF_ExcepcionesComponent,
    JCF_TableroNacionalComponent,
    JCF_PadronTutoresComponent,
    JCF_PadronJovenesComponent,
    JCF_TableroEnlaceComponent,
    JCF_VerificarBajasComponent,
    JCF_TramitarBajasComponent,
    JCF_PadronBajasComponent,
    JCF_PadronTecnicoComponent,
    JCF_AnexoBModalComponent,
    JCF_SelectComponent,
    JCF_SolicitudBajaModalComponent,
    TransferenciaProductoresComponent,
    TransferenciaComunidadesComponent,
    MaiztraChatComponent,
    InicioDireccionComponent,
    MapaEstadosDireccionComponent,
    OcChipComponent,
    OcActualizarComponent,
    OcInicioComponent,
    OcEncabezadoComponent,
    OcCuellosBotellaComponent,
    ReportesDescargaComponent,
    OcTecnicosComponent,
    RedabiIndicadoresMaizListaComponent,
    RedabiIndicadoresMaizComponent,
    RedabiIndicadoresMaizTutorialDialogComponent,
    RedabiIndicadoresMaizFinalizarDialogComponent
  ],
  imports: [
    NotebookConsultasComponent,
    NotebookConsultasEstatalComponent,
    CommonModule,
    LayoutRoutingModule,
    SharedModule,
    FormsModule,
    ReactiveFormsModule,
    NgbModule,
    MatSlideToggleModule,
    MatMenuModule,
    MatPaginatorModule,
    MatIconModule,
    MatTableModule,
    MatSortModule,
    MatGridListModule,
    MatCardModule,
    MatButtonModule,
    MatInputModule,
    MatSelectModule,
    MatRadioModule,
    MatTreeModule,
    MatToolbarModule,
    MatSidenavModule,
    MatListModule,
    MatDatepickerModule,
    MatDialogModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    NgxMaterialTimepickerModule,
    MatFormFieldModule,
    MatTooltipModule,
    MatBadgeModule,
    MatChipsModule,
    MatDividerModule,
    MatCheckboxModule,
    DragDropModule,
    ScrollingModule,
    NgxMatSelectSearchModule,
    MatStepperModule,
    CurpLectorComponent,
    IneLectorComponent,
    IneRepartoComponent,
    StatCardComponent,
    LoadingSpinnerComponent,
    PageHeaderComponent
  ],
  providers: [
    DatePipe,
    { provide: HTTP_INTERCEPTORS, useClass: JwtInterceptor, multi: true }
  ],
})
export class LayoutModule { }

