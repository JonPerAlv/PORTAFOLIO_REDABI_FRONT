import { Component, OnInit, Inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MAT_DATE_FORMATS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom, lastValueFrom } from 'rxjs';
import { CatEntidadFederativaDTO } from 'src/app/Interfaces/cat-entidad-federativa-dto';
import { CatMunicipioDTO } from 'src/app/Interfaces/cat-municipio-dto';
import { CatPerfilAcademicoDTO } from 'src/app/Interfaces/cat-perfil-academico-dto';
import { REDABICatCargoTecnicoDTO } from 'src/app/Interfaces/REDABI-cat-cargo-tecnico-dto';
import { REDABICatGrupoIndigenaDTO } from 'src/app/Interfaces/REDABI-cat-grupo-indigena-dto';
import { REDABICatLenguaIndigenaDTO } from 'src/app/Interfaces/REDABI-cat-lengua-indigena-dto';
import { REDABITecnicoECADTO } from 'src/app/Interfaces/REDABI-tecnico-eca-dto';
import { REDABICatGradoAcademicoDTO } from 'src/app/Interfaces/REDABI-cat-grado-academico-dto';
import { REDABICatEstatusAcademicoDTO } from 'src/app/Interfaces/REDABI-cat-estatus-academico-dto';
import { REDABICatPuestoDTO } from 'src/app/Interfaces/REDABI-cat-puesto-dto';
import { REDABICatUniversidadDTO } from 'src/app/Interfaces/REDABI-cat-universidad-dto';
import { REDABITecnicoUbicacionAdicionalDTO } from 'src/app/Interfaces/redabi-tecnico-ubicacion-adicional-dto';
import { VDatosTecnicoDTO } from 'src/app/Interfaces/v-datos-tecnico-dto';
import { MY_DATE_FORMATS } from 'src/app/Reutilizable/date-format';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { MIGService } from 'src/app/Services/mig.service';
// import { REDABIService } from 'src/app/Services/REDABI.service'; // TODO: Crear servicio si es necesario
import { CatalogosService } from 'src/app/Services/catalogos.service';
// import { ECASService } from 'src/app/Services/ecas.service'; // TODO: Crear servicio
import { TecnicosService } from 'src/app/Services/tecnicos.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import Swal from 'sweetalert2';
// import { ModalSeleccionECAComponent } from '../Modales/modal-seleccion-eca/modal-seleccion-eca.component'; // TODO: Crear modal
import { VDatosECADTO } from 'src/app/Interfaces/v-datos-eca-dto';
// import { AnalyticsService } from 'src/app/Services/analytics.service'; // TODO: Crear servicio
import { Router } from '@angular/router';
import { AuthGuard } from 'src/app/Guard/auth-guard';
// import { ModalSeleccionDomicilioSecundarioComponent } from '../Modales/modal-seleccion-domicilio-secundario/modal-seleccion-domicilio-secundario.component'; // TODO: Crear modal

@Component({
    selector: 'app-redabi-datos-tecnico',
    templateUrl: './redabi-datos-tecnico.component.html',
    styleUrls: ['./redabi-datos-tecnico.component.css'],
    providers: [
        { provide: MAT_DATE_FORMATS, useValue: MY_DATE_FORMATS }
    ],
    standalone: false
})
export class REDABIDatosTecnicoComponent implements OnInit {

  tecnicoForm: FormGroup;
  loading: boolean = false;
  curpValida: boolean = true;

  // Catalog lists
  lista_CatCargoTecnico: REDABICatCargoTecnicoDTO[] = [];
  lista_CatEntidadFederativa: CatEntidadFederativaDTO[] = [];
  lista_CatMunicipio: CatMunicipioDTO[] = [];

  lista_CatEntidadFederativa_Part: CatEntidadFederativaDTO[] = [];
  lista_CatMunicipio_Part: CatMunicipioDTO[] = [];

  lista_CatPerfilAcademico: CatPerfilAcademicoDTO[] = [];
  listaECA: VDatosECADTO[] = [];
  // Filtered lists
  lista_CatMunicipioFiltrados: CatMunicipioDTO[] = [];
  lista_CatMunicipioFiltrados_Part: CatMunicipioDTO[] = [];


  listaGrupoIndigena: REDABICatGrupoIndigenaDTO[] = [];
  listaLenguaIndigena: REDABICatLenguaIndigenaDTO[] = [];
  listaGradoAcademico: REDABICatGradoAcademicoDTO[] = [];
  listaEstatusAcademico: REDABICatEstatusAcademicoDTO[] = [];
  listaPuesto: REDABICatPuestoDTO[] = [];
  listaUniversidad: REDABICatUniversidadDTO[] = [];

  minDateIngreso: Date = new Date(2026, 5, 27);
  maxDateIngreso: Date = new Date();

  iCveMunicipioOrigen: number | null = null;
  permisospagina: any;
  PermisosEdicion: boolean = false;
  esRolAdmin: boolean = false; // roles 0 o 6

  // Nuevas propiedades para domicilios secundarios
  listaDomiciliosSecundarios: REDABITecnicoUbicacionAdicionalDTO[] = [];

  constructor(
    private fb: FormBuilder,
    private _utilidadService: UtilidadService,
    // private _REDABIService: REDABIService, // TODO: Crear servicio si es necesario
    private _catalogosService: CatalogosService,
    // private _ecasService: ECASService, // TODO: Crear servicio
    private _tecnicosService: TecnicosService,
    @Inject(UnidadesService) private _unidadesService: UnidadesService,
    private _migService: MIGService,
    private dialog: MatDialog,
    // private analytics: AnalyticsService, // TODO: Crear servicio
    private router: Router,
    private guard: AuthGuard
  ) { }

  async ngOnInit() {
    const rutaActual = this.router.url;
    // this.analytics.trackPageView(rutaActual, 'Acceso'); // TODO: Descomentar cuando se cree AnalyticsService

    // Permitir carga por navigation state (desde lista de técnicos)
    let iCveTecnicoNavegacion = null;
    if (history.state && history.state.numero) {
      iCveTecnicoNavegacion = history.state.numero;
    }

    // 🔍 DEBUG: Verificar datos del usuario
    const sesionUsuario = this._utilidadService.obtenerSesionUsuarioStorage();
this.PermisosEdicion = this._utilidadService.obtenerPermisoDePagina(rutaActual).bActualizacion;

    this.loading = true;
    await this.inicializarFormulario(iCveTecnicoNavegacion);
    await this.cargarDatosTecnico(iCveTecnicoNavegacion);
    this.setupFormListeners();
    
    // Cargar domicilios secundarios al iniciar
    try {
      const idTecnico = iCveTecnicoNavegacion || (sesionUsuario ? sesionUsuario.iCveTecnico : null);
      
      if (idTecnico && idTecnico !== 'null' && idTecnico > 0) {
        const domiciliossecundarios = await firstValueFrom(this._tecnicosService.REDABI_Leer_Lista_UbicacionesAdicionales(idTecnico));
        this.listaDomiciliosSecundarios = domiciliossecundarios.value || [];
      }
    } catch (error) {
      console.warn('⚠️ Error al cargar domicilios secundarios (puede ser un técnico nuevo):', error);
      this.listaDomiciliosSecundarios = [];
    }

    this.loading = false;

    const sesionUsuarioActual = this._utilidadService.obtenerSesionUsuarioStorage();
    this.esRolAdmin = !!sesionUsuarioActual && (sesionUsuarioActual.iCveRol === 0 || sesionUsuarioActual.iCveRol === 6);

    // Roles 0 y 6: sin restricciones, pueden modificar todo
    if (this.esRolAdmin) {
      // No aplicar ninguna restricción de catálogos ni deshabilitar campos
      return;
    }

    // Filtra catálogo para roles 1/2
    if (sesionUsuarioActual.iCveRol === 1 || sesionUsuarioActual.iCveRol === 2) {
      // VALIDACIÓN: Verificar que el usuario tenga entidad federativa asignada
      if (!sesionUsuarioActual.iCveEntidadFederativa) {
        this._utilidadService.mostrarAlerta(
          'Su usuario no tiene asignada una entidad federativa. Por favor, contacte al administrador del sistema para que actualice su configuración de usuario.',
          'Configuración de Usuario Incompleta'
        );
        console.error('❌ Usuario sin iCveEntidadFederativa:', {
          cUsuario: sesionUsuarioActual.cUsuario,
          iCveRol: sesionUsuarioActual.iCveRol,
          iCveEntidadFederativa: sesionUsuarioActual.iCveEntidadFederativa
        });
        // No filtrar la lista si no tiene entidad - dejar todos los estados visibles pero deshabilitados
        this.tecnicoForm.get('iCveEntidadFederativa')?.disable();
        return;
      }
      
      this.lista_CatEntidadFederativa = this.lista_CatEntidadFederativa.filter(entidad => entidad.iCveEntidadFederativa === sesionUsuarioActual.iCveEntidadFederativa);
    }

    // Bloquear modificación de EF para no-admin (distinto de 0/6)
    // Si es alta y sin valor aún, prefija EF del usuario si existe para evitar un campo deshabilitado vacío
    if (!this.tecnicoForm.get('iCveTecnico')?.value && !this.tecnicoForm.get('iCveEntidadFederativa')?.value && sesionUsuarioActual?.iCveEntidadFederativa) {
      this.tecnicoForm.get('iCveEntidadFederativa')?.setValue(sesionUsuarioActual.iCveEntidadFederativa);
    }
    this.tecnicoForm.get('iCveEntidadFederativa')?.disable();
    if (!this.esRolAdmin) {
      this.tecnicoForm.get('iCveTecnicoCargo')?.disable();
    }
  }

  async inicializarFormulario(iCveTecnicoNavegacion?: number): Promise<void> {
    this.tecnicoForm = this.fb.group({
      iCveTecnico: [null],
      cCURP: ['', [
        Validators.required,
        (control) => this._utilidadService.ValidarCURP(control.value)
      ]],
      cNombre: ['', Validators.required],
      cPrimerApellido: ['', Validators.required],
      cSegundoApellido: [''],
      iCveTecnicoCargo: [null, Validators.required],
      iCveEntidadFederativa: [null, Validators.required],
      iCveMunicipio: [null, Validators.required],
      iCveEntidadFederativa_Part: [null, Validators.required],
      iCveMunicipio_Part: [null, Validators.required],
      cLocalidad: [''],
      iCvePerfilAcademico: [null, Validators.required],
      iCveGrupoIndigena: [null],
      iCveLenguaIndigena: [null],
      cEmail: ['', [
        Validators.required,
        Validators.email,
        (control) => this._utilidadService.validaCorreoGMAIL(control.value)
      ]],
      cTelefono: ['', Validators.required],
      dFechaIngreso: [null, Validators.required],
      // Campos adicionales que estaban faltando
      iCveEntidadFederativa_Nacimiento: [null, Validators.required],
      bHablaLenguaIndigena: [false],
      cVarianteLengua: [''],
      iCveGradoAcademico: [null],
      iCveEstatusAcademico: [null],
      cSedeLaboral: [''],
      iCvePuesto: [null],
      iCveUniversidad: [null]
    });

    const sesionUsuario = this._utilidadService.obtenerSesionUsuarioStorage();
    const idTecnico = iCveTecnicoNavegacion || sesionUsuario.iCveTecnico;

    try {
      // TODO: Muchos catálogos REDABI no están implementados en el backend
      // Cargar solo los que existan
      const catalogosPromises: Promise<any>[] = [];
      
      // Catálogo de entidades (existe en Unidades)
      catalogosPromises.push(
        lastValueFrom(this._unidadesService.Leer_CatEntidadFederativa())
          .catch(() => ({ value: [] }))
      );
      
      // Catálogos REDABI
      catalogosPromises.push(
        lastValueFrom(this._catalogosService.Leer_Lista_REDABI_CatCargoTecnico())
          .catch(() => ({ value: [] }))
      );
      catalogosPromises.push(
        lastValueFrom(this._migService.Leer_Cat_PerfilAcademico())
          .catch(() => ({ value: [] }))
      );
      catalogosPromises.push(
        lastValueFrom(this._catalogosService.Leer_Lista_REDABI_CatLenguaIndigena())
          .catch(() => ({ value: [] }))
      );
      catalogosPromises.push(
        lastValueFrom(this._catalogosService.Leer_Lista_REDABI_CatGrupoIndigena())
          .catch(() => ({ value: [] }))
      );
      catalogosPromises.push(
        lastValueFrom(this._catalogosService.Leer_Lista_REDABI_CatGradoAcademico())
          .catch(() => ({ value: [] }))
      );
      catalogosPromises.push(
        lastValueFrom(this._catalogosService.Leer_Lista_REDABI_CatEstatusAcademico())
          .catch(() => ({ value: [] }))
      );
      catalogosPromises.push(
        lastValueFrom(this._catalogosService.Leer_Lista_REDABI_CatPuesto())
          .catch(() => ({ value: [] }))
      );
      catalogosPromises.push(
        lastValueFrom(this._catalogosService.Leer_Lista_REDABI_CatUniversidad())
          .catch(() => ({ value: [] }))
      );

      const [entidades, cargos, perfiles, lenguas, grupos, grados, estatus, puestos, universidades] = await Promise.all(catalogosPromises);

      this.lista_CatEntidadFederativa = entidades.value || [];
      this.lista_CatEntidadFederativa_Part = entidades.value || [];
      const todosCargos = cargos.value || [];
      this.lista_CatCargoTecnico = todosCargos.filter((c: any) => {
        const desc = (c.cDescCargoTecnico || '').toLowerCase();
        return desc.includes('territorial') || desc.includes('eca');
      });
      this.lista_CatPerfilAcademico = perfiles.value || [];
      this.listaLenguaIndigena = lenguas.value || [];
      this.listaGrupoIndigena = grupos.value || [];
      this.listaGradoAcademico = (grados.value || []).map((g: any) => ({
        ...g,
        cDescGradoAcademico: (g.cDescGradoAcademico || '').replace(/Maestr[Ãï]a|Maestr[^\s]*a/gi, 'Maestría')
      }));
      this.listaEstatusAcademico = estatus.value || [];
      this.listaPuesto = puestos.value || [];
      this.listaUniversidad = universidades.value || [];

      if (!this.esRolAdmin) {
        this.tecnicoForm.get('iCveTecnicoCargo')?.disable();
      }

      // console.log('📋 Catálogos cargados:', {
      //   entidades: this.lista_CatEntidadFederativa.length,
      //   cargos: this.lista_CatCargoTecnico.length,
      //   perfiles: this.lista_CatPerfilAcademico.length,
      //   grados: this.listaGradoAcademico.length,
      //   universidades: this.listaUniversidad.length
      // });
      
    } catch (error) {
      console.warn('⚠️ Error cargando catálogos (algunos pueden no estar implementados):', error);
      // Inicializar arrays vacíos si todo falla
      this.lista_CatEntidadFederativa = this.lista_CatEntidadFederativa || [];
      this.lista_CatEntidadFederativa_Part = this.lista_CatEntidadFederativa_Part || [];
      this.lista_CatCargoTecnico = this.lista_CatCargoTecnico || [];
      this.lista_CatPerfilAcademico = this.lista_CatPerfilAcademico || [];
      this.listaLenguaIndigena = this.listaLenguaIndigena || [];
      this.listaGrupoIndigena = this.listaGrupoIndigena || [];
      this.listaGradoAcademico = this.listaGradoAcademico || [];
      this.listaEstatusAcademico = this.listaEstatusAcademico || [];
      this.listaPuesto = this.listaPuesto || [];
      this.listaUniversidad = this.listaUniversidad || [];
    }
  }

  private setupFormListeners(): void {
    // CURP validation
    this.tecnicoForm.get('cCURP')?.valueChanges.subscribe(curp => {
      if (curp && curp.length === 18) {
        const resVal = this._utilidadService.validarCURPCompleta(curp);
        this.curpValida = resVal.valido;
        if (!resVal.valido) {
          this._utilidadService.mostrarAlerta(resVal.mensaje, 'error');
        } else if (resVal.esAdvertencia) {
          this._utilidadService.mostrarAlerta(resVal.mensaje, 'warning');
        }
      } else {
        this.curpValida = false;
      }
    });

    // State change
    this.tecnicoForm.get('iCveEntidadFederativa')?.valueChanges.subscribe(async () => {
      await this.cargarMunicipiosPorEstado();
    });

    this.tecnicoForm.get('iCveEntidadFederativa_Part')?.valueChanges.subscribe(async () => {
      await this.cargarMunicipiosPorEstado_Part();
    });
  }

  // Modifica para aceptar parámetro opcional
  async cargarDatosTecnico(iCveTecnicoNavegacion?: number): Promise<void> {
    try {
      const sesionUsuario = this._utilidadService.obtenerSesionUsuarioStorage();
      const idTecnico = iCveTecnicoNavegacion || (sesionUsuario ? sesionUsuario.iCveTecnico : null);

      if (!idTecnico || idTecnico === 'null' || idTecnico <= 0) {
        console.warn('⚠️ No hay técnico válido para cargar (idTecnico es nulo o 0)');
        return;
      }

      const datosTecnico = await firstValueFrom(
        this._tecnicosService.Leer_V_DatosTecnico(idTecnico)
      );
if (!datosTecnico || !datosTecnico.value) {
        console.warn('⚠️ No se encontraron datos del técnico en la respuesta');
        return;
      }
this.tecnicoForm.patchValue(datosTecnico.value);
      this.curpValida = this._utilidadService.ValidarCURP(datosTecnico.value.cCURP);

      this.iCveMunicipioOrigen = datosTecnico.value.iCveMunicipio;
      // Load dependent data after patching form
      if (datosTecnico.value.iCveEntidadFederativa) {
        await this.cargarMunicipiosPorEstado();
      }

      if (datosTecnico.value.iCveEntidadFederativa_Part) {
        await this.cargarMunicipiosPorEstado_Part();
      }
    } catch (error) {
      console.error('❌ Error loading technician data:', error);
      // No mostrar alerta si el técnico no existe aún (puede ser un usuario nuevo)
    }
  }

  async cargarMunicipiosPorEstado(): Promise<void> {
    const estadoId = this.tecnicoForm.get('iCveEntidadFederativa')?.value;

    if (!estadoId) {
      this.lista_CatMunicipioFiltrados = [];
      this.tecnicoForm.get('iCveMunicipio')?.reset();
      return;
    }

    this.loading = true;

    try {
      const municipios = await firstValueFrom(this._unidadesService.Leer_CatMunicipios(estadoId));

      this.lista_CatMunicipio = municipios.value || [];
      this.lista_CatMunicipioFiltrados = this.lista_CatMunicipio;

      // Check if current municipality belongs to the new state
      const municipioActual = this.tecnicoForm.get('iCveMunicipio')?.value;
      if (municipioActual && !this.lista_CatMunicipioFiltrados.some(m => m.iCveMunicipio === municipioActual)) {
        this.tecnicoForm.get('iCveMunicipio')?.reset();
      }
    } catch (error) {
      console.warn('⚠️ Error al cargar municipios (endpoint puede no estar disponible):', error);
      this.lista_CatMunicipioFiltrados = [];
    } finally {
      this.loading = false;
    }
  }

  async cargarMunicipiosPorEstado_Part(): Promise<void> {
    const estadoId = this.tecnicoForm.get('iCveEntidadFederativa_Part')?.value;

    if (!estadoId) {
      this.lista_CatMunicipioFiltrados_Part = [];
      this.tecnicoForm.get('iCveMunicipio_Part')?.reset();
      return;
    }

    this.loading = true;

    try {
      const municipios = await firstValueFrom(this._unidadesService.Leer_CatMunicipios(estadoId));
      this.lista_CatMunicipio_Part = municipios.value || [];
      this.lista_CatMunicipioFiltrados_Part = this.lista_CatMunicipio_Part;
      
      // Check if current municipality belongs to the new state
      const municipioActual = this.tecnicoForm.get('iCveMunicipio_Part')?.value;
      if (municipioActual && !this.lista_CatMunicipioFiltrados_Part.some(m => m.iCveMunicipio === municipioActual)) {
        this.tecnicoForm.get('iCveMunicipio_Part')?.reset();
      }
    } catch (error) {
      console.warn('⚠️ Error al cargar municipios (endpoint puede no estar disponible):', error);
      this.lista_CatMunicipioFiltrados_Part = [];
    } finally {
      this.loading = false;
    }
  }

  marcarCamposComoTouched(): void {
    Object.values(this.tecnicoForm.controls).forEach(control => {
      control.markAsTouched();
    });

    if (!this.tecnicoForm.valid) {
      this.MostrarAlertaErrores()
    }
  }
  async MostrarAlertaErrores() {
    const result = await Swal.fire({
      title: 'Errores',
      text: 'No se puede continuar con el guardado porque presenta errores. Verifique los campos marcados en rojo.',
      icon: 'error',
      showCancelButton: true,
      showConfirmButton: false,
      cancelButtonColor: '#d33',
      cancelButtonText: 'Cerrar',
    });

    // Aquí puedes hacer algo después de que el usuario cierre la alerta si es necesario
  }


  async guardarDatos(): Promise<void> {
    const usuarioSesion = this._utilidadService.obtenerSesionUsuarioStorage();

    // Evento de intento de edición
    /* this.analytics.trackEvent(
      'Editar datos técnico',
      'Edición',
      `Usuario: ${usuario.cUsuario}`
    ); */

    // Evento de cambio de municipio con más detalles
    if (this.iCveMunicipioOrigen !== this.tecnicoForm.get('iCveMunicipio')?.value) {
      const nuevoMunicipio = this.tecnicoForm.get('iCveMunicipio')?.value;

      /* this.analytics.trackEvent(
        'Cambio de municipio',
        'Modificación',
        `Usuario: ${usuario.cUsuario} | Municipio: ${nuevoMunicipio}`,
        1  // Valor cuantificable
      ); */
    }

    this.marcarCamposComoTouched();

    if (this.tecnicoForm.invalid) {
      await this.MostrarAlertaErrores();
      this.focusFirstInvalidControl();
      return;
    }

    const formValues = this.tecnicoForm.getRawValue();
    const curp = formValues.cCURP?.toUpperCase() || '';

    const resVal = this._utilidadService.validarCURPCompleta(curp);
    if (!resVal.valido) {
      this._utilidadService.mostrarAlerta(resVal.mensaje, 'error');
      return;
    }
    if (resVal.esAdvertencia) {
      this._utilidadService.mostrarAlerta(resVal.mensaje, 'warning');
    }

    // Validación de consistencia entre nombres y CURP (igual que en la función de referencia)
    const primerApellido = formValues.cPrimerApellido?.toUpperCase() || '';
    const segundoApellido = formValues.cSegundoApellido?.toUpperCase() || '';
    const nombre = formValues.cNombre?.toUpperCase() || '';

    const getCurpLetters = (texto: string, tipo: 'primerApellido' | 'segundoApellido' | 'nombre') => {
      if (!texto) return 'X';

      const palabras = texto.split(' ');
      let primeraPalabra = palabras[0];

      const preposiciones = ['DA', 'DAS', 'DE', 'DEL', 'DER', 'DI', 'DIE', 'DD', 'Y', 'EL', 'LA', 'LOS', 'LAS', 'LE', 'LES', 'MAC', 'MC', 'VAN', 'VON'];
      if (preposiciones.includes(primeraPalabra) && palabras.length > 1) {
        primeraPalabra = palabras[1];
      }

      switch (tipo) {
        case 'primerApellido':
          const primeraLetra = primeraPalabra[0];
          const vocales = ['A', 'E', 'I', 'O', 'U'];
          for (let i = 1; i < primeraPalabra.length; i++) {
            if (vocales.includes(primeraPalabra[i])) {
              return primeraLetra + primeraPalabra[i];
            }
          }
          return primeraLetra + 'X';

        case 'segundoApellido':
          return primeraPalabra[0];

        case 'nombre':
          const nombresIgnorar = ['MARIA', 'JOSE', 'MA', 'J'];
          if (nombresIgnorar.includes(primeraPalabra) && palabras.length > 1) {
            return palabras[1][0];
          }
          return primeraPalabra[0];
      }
    };

    const letrasPrimerApellido = getCurpLetters(primerApellido, 'primerApellido');
    const letrasSegundoApellido = getCurpLetters(segundoApellido, 'segundoApellido');
    const letrasNombre = getCurpLetters(nombre, 'nombre');

    // Catálogo de palabras inconvenientes de RENAPO: si las iniciales forman una, la
    // segunda letra se asigna como X (COGE -> CXGE)
    const palabrasInconvenientes: string[] = [
      'BACA', 'BAKA', 'BUEI', 'BUEY', 'CACA', 'CACO', 'CAGA', 'CAGO', 'CAKA', 'CAKO',
      'COGE', 'COGI', 'COJA', 'COJE', 'COJI', 'COJO', 'COLA', 'CULO', 'FALO', 'FETO',
      'GETA', 'GUEI', 'GUEY', 'JETA', 'JOTO', 'KACA', 'KACO', 'KAGA', 'KAGO', 'KAKA',
      'KAKO', 'KOGE', 'KOGI', 'KOJA', 'KOJE', 'KOJI', 'KOJO', 'KOLA', 'KULO', 'LILO',
      'LOCA', 'LOCO', 'LOKA', 'LOKO', 'MAME', 'MAMO', 'MEAR', 'MEAS', 'MEON', 'MIAR',
      'MION', 'MOCO', 'MOKO', 'MULA', 'MULO', 'NACA', 'NACO', 'PEDA', 'PEDO', 'PENE',
      'PIPI', 'PITO', 'POPO', 'PUTA', 'PUTO', 'QULO', 'RATA', 'ROBA', 'ROBE', 'ROBO',
      'RUIN', 'SENO', 'TETA', 'VACA', 'VAGA', 'VAGO', 'VAKA', 'VUEI', 'VUEY', 'WUEI',
      'WUEY'
    ];

    const curpIniciales = curp.substring(0, 4);
    let inicialesCalculadas = letrasPrimerApellido + letrasSegundoApellido + letrasNombre;
    if (palabrasInconvenientes.includes(inicialesCalculadas)) {
      inicialesCalculadas = inicialesCalculadas[0] + 'X' + inicialesCalculadas.substring(2);
    }

    if (curpIniciales !== inicialesCalculadas) {
      const confirmResult = await Swal.fire({
        title: 'Inconsistencia en los datos',
        html: `Los nombres y apellidos no coinciden con el formato oficial de la CURP.<br><br>
                   <strong>CURP proporcionada:</strong> ${curp}<br>
                   <strong>Primer Apellido (${letrasPrimerApellido}):</strong> ${primerApellido}<br>
                   <strong>Segundo Apellido (${letrasSegundoApellido}):</strong> ${segundoApellido || 'N/A'}<br>
                   <strong>Nombre (${letrasNombre}):</strong> ${nombre}<br><br>
                   Las primeras 4 letras de la CURP deberían ser: <strong>${inicialesCalculadas}</strong><br><br>
                   ¿Desea continuar con el guardado de todas formas?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#3085d6',
        cancelButtonColor: '#d33',
        confirmButtonText: 'Sí, guardar igual',
        cancelButtonText: 'No, corregir'
      });

      if (!confirmResult.isConfirmed) {
        return;
      }
    }

    this.loading = true;

    try {
      const datosGuardadoTecnico: VDatosTecnicoDTO = { ...formValues };
      const usuarioActualizacion = this._utilidadService.obtenerSesionUsuarioStorage();
      datosGuardadoTecnico.iCveUsuarioUltimaActualizacion = usuarioActualizacion ? usuarioActualizacion.iCveUsuario : 1;
      datosGuardadoTecnico.iCveUsuarioRegistro = usuarioActualizacion ? usuarioActualizacion.iCveUsuario : 1;

      const esNuevo = !datosGuardadoTecnico.iCveTecnico || datosGuardadoTecnico.iCveTecnico <= 0;
      
      const resultado = await firstValueFrom(
        esNuevo 
          ? this._tecnicosService.REDABI_ADD_V_DatosTecnico(datosGuardadoTecnico)
          : this._tecnicosService.REDABI_Editar_V_DatosTecnico(datosGuardadoTecnico)
      );

      if (resultado && (resultado.status || (resultado.value && resultado.value > 0))) {
        const mensaje = esNuevo ? 'Registro guardado correctamente' : 'Registro actualizado correctamente';
        this._utilidadService.MostrarMensajeAccionOK(mensaje);
        this._utilidadService.mostrarAlerta(mensaje, 'success');
        if (esNuevo && resultado.value) {
          const idNuevoTecnico = typeof resultado.value === 'number' ? resultado.value : resultado.value.iCveTecnico;
          if (idNuevoTecnico) {
            this.tecnicoForm.patchValue({ iCveTecnico: idNuevoTecnico });
          }
        }
      } else {
        this._utilidadService.mostrarAlerta(resultado?.msg || 'No se pudo guardar el registro', 'error');
      }
    } catch (error) {
      this._utilidadService.mostrarAlerta('Error al guardar los datos', 'error');
      console.error('Error saving data:', error);
    } finally {
      this.loading = false;
    }
  }

  // Enfoca el primer control inválido para ayudar al usuario
  private focusFirstInvalidControl(): void {
    const firstInvalidControlName = Object.keys(this.tecnicoForm.controls)
      .find(key => this.tecnicoForm.get(key)?.invalid);

    if (firstInvalidControlName) {
      const invalidControl = document.querySelector(`[formControlName="${firstInvalidControlName}"]`) as HTMLElement | null;
      if (invalidControl) {
        invalidControl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const input = invalidControl.querySelector('input, textarea, select') as HTMLElement | null;
        (input || invalidControl).focus?.();
      }
    }
  }

  async cancelarEdicion(): Promise<void> {
    const result = await Swal.fire({
      title: 'Cancelación',
      text: '¿Está seguro que desea cancelar? Los cambios no guardados se perderán.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Continuar editando',
      cancelButtonText: 'Sí, cancelar',
    });

    if (result.dismiss === Swal.DismissReason.cancel) {
      // Reload original data
      await this.cargarDatosTecnico();
    }
  }

  EliminarRelacionECA(ecaIn: VDatosECADTO) {
    if (!this.PermisosEdicion) {
      this._utilidadService.mostrarAlerta('No tiene permisos para eliminar ECAs', 'warning');
      return;
    }

    // Obtener el técnico correcto (de navegación o usuario logueado)
    const usuarioSesion = this._utilidadService.obtenerSesionUsuarioStorage();
    let iCveTecnicoNavegacion = null;
    if (history.state && history.state.numero) {
      iCveTecnicoNavegacion = history.state.numero;
    }
    let idTecnico = iCveTecnicoNavegacion || usuarioSesion.iCveTecnico;

    let eca: REDABITecnicoECADTO = {
      iCveTecnico: idTecnico,
      iCveECA: ecaIn.iCveECA,
    };

    Swal.fire({
      title: 'Eliminar ECA',
      text: '¿Está seguro que desea eliminar la relación con la ECA?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Eliminar',
      cancelButtonText: 'Cancelar',
    }).then(async (result) => {
      if (result.isConfirmed) {
        this.loading = true;
        try {
          const usuarioActualizacion = this._utilidadService.obtenerSesionUsuarioStorage();
          eca.iCveUsuarioUltimaActualizacion = usuarioActualizacion.iCveUsuario;
          eca.bActivo = false; // Marcar como inactivo en lugar de eliminar
          // await firstValueFrom(this._ecasService.REDABI_EliminarRelacionECA(eca)); // TODO: Crear servicio
          this._utilidadService.mostrarAlerta('Función no disponible - ECASService pendiente', 'warning');
          // await this.cargarDatosTecnico(iCveTecnicoNavegacion); // Recargar datos después de eliminar
        } catch (error) {
          this._utilidadService.mostrarAlerta('Error al eliminar la relación', 'error');
        } finally {
          this.loading = false;
          this.inicializarFormulario(iCveTecnicoNavegacion); // Mover aquí la inicialización
        }
      }
    });
  }



  // Método para agregar ubicación adicional (comunidad milpera)
  async abrirSeleccionDomicilioSecundario(): Promise<void> {
    if (!this.PermisosEdicion && !this.esRolAdmin) {
      this._utilidadService.mostrarAlerta('No tiene permisos para agregar ubicaciones', 'warning');
      return;
    }

    const sesionUsuario = this._utilidadService.obtenerSesionUsuarioStorage();
    let iCveTecnicoNavegacion = null;
    if (history.state && history.state.numero) {
      iCveTecnicoNavegacion = history.state.numero;
    }
    const idTecnico = iCveTecnicoNavegacion || sesionUsuario.iCveTecnico;

    if (!idTecnico) {
      this._utilidadService.mostrarAlerta('Debe guardar primero los datos del técnico', 'warning');
      return;
    }

    // Formulario para agregar ubicación usando SweetAlert2
    const { value: formValues } = await Swal.fire({
      title: 'Agregar Comunidad Milpera',
      html: `
        <div style="text-align: left;">
          <label style="display: block; margin-bottom: 5px; font-weight: bold;">Estado: <span style="color: red;">*</span></label>
          <select id="swal-estado" class="swal2-input" style="width: 100%; margin-bottom: 15px;">
            <option value="">Seleccione un estado</option>
            ${this.lista_CatEntidadFederativa.map(e => 
              `<option value="${e.iCveEntidadFederativa}">${e.cDescEntidadFederativa}</option>`
            ).join('')}
          </select>
          
          <label style="display: block; margin-bottom: 5px; font-weight: bold;">Municipio: <span style="color: red;">*</span></label>
          <select id="swal-municipio" class="swal2-input" style="width: 100%; margin-bottom: 15px;">
            <option value="">Primero seleccione un estado</option>
          </select>
          
          <label style="display: block; margin-bottom: 5px; font-weight: bold;">Localidad:</label>
          <input id="swal-localidad" type="text" class="swal2-input" style="width: 100%; margin-bottom: 15px;" placeholder="Ej: Colonia Centro">
          
          <label style="display: block; margin-bottom: 5px; font-weight: bold;">Nombre de Comunidad Milpera:</label>
          <input id="swal-nombre" type="text" class="swal2-input" style="width: 100%; margin-bottom: 15px;" placeholder="Ej: Comunidad Las Flores">
          
          <label style="display: block; margin-bottom: 5px; font-weight: bold;">Número de Productores: <span style="color: red;">*</span></label>
          <input id="swal-numero" type="number" class="swal2-input" style="width: 100%;" placeholder="Ej: 25" min="1">
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: 'Agregar',
      cancelButtonText: 'Cancelar',
      width: '600px',
      didOpen: () => {
        const estadoSelect = document.getElementById('swal-estado') as HTMLSelectElement;
        const municipioSelect = document.getElementById('swal-municipio') as HTMLSelectElement;
        
        estadoSelect?.addEventListener('change', async () => {
          const estadoId = parseInt(estadoSelect.value);
          if (estadoId) {
            try {
              const municipios = await firstValueFrom(this._unidadesService.Leer_CatMunicipios(estadoId));
              municipioSelect.innerHTML = '<option value="">Seleccione un municipio</option>' +
                (municipios.value || []).map((m: any) => 
                  `<option value="${m.iCveMunicipio}">${m.cDescMunicipio}</option>`
                ).join('');
            } catch (error) {
              console.error('Error cargando municipios:', error);
            }
          } else {
            municipioSelect.innerHTML = '<option value="">Primero seleccione un estado</option>';
          }
        });
      },
      preConfirm: () => {
        const estado = (document.getElementById('swal-estado') as HTMLSelectElement)?.value;
        const municipio = (document.getElementById('swal-municipio') as HTMLSelectElement)?.value;
        const localidad = (document.getElementById('swal-localidad') as HTMLInputElement)?.value;
        const nombre = (document.getElementById('swal-nombre') as HTMLInputElement)?.value;
        const numero = (document.getElementById('swal-numero') as HTMLInputElement)?.value;
        
        if (!estado || !municipio) {
          Swal.showValidationMessage('Debe seleccionar estado y municipio');
          return false;
        }
        
        if (!numero || parseInt(numero) < 1) {
          Swal.showValidationMessage('Debe ingresar un número de productores válido (mayor a 0)');
          return false;
        }
        
        return {
          iCveEntidadFederativa: parseInt(estado),
          iCveMunicipio: parseInt(municipio),
          cLocalidad: localidad || null,
          cNombreComunidadMilpera: nombre || null,
          iNumeroProductores: parseInt(numero)
        };
      }
    });

    if (!formValues) return;

    this.loading = true;
    try {
      const nuevaUbicacion: REDABITecnicoUbicacionAdicionalDTO = {
        iCveTecnicoUbicacion: 0, // 0 para insert, >0 para update
        iCveTecnico: idTecnico,
        iCveEntidadFederativa: formValues.iCveEntidadFederativa,
        iCveMunicipio: formValues.iCveMunicipio,
        cLocalidad: formValues.cLocalidad,
        cNombreComunidadMilpera: formValues.cNombreComunidadMilpera,
        iNumeroProductores: formValues.iNumeroProductores,
        bActivo: true
      };

      const resultado = await firstValueFrom(
        this._tecnicosService.REDABI_Upsert_UbicacionAdicional(nuevaUbicacion)
      );

      if (resultado.status) {
        this._utilidadService.mostrarAlerta('Comunidad milpera agregada correctamente', 'success');
        // Recargar lista
        const domicilios = await firstValueFrom(
          this._tecnicosService.REDABI_Leer_Lista_UbicacionesAdicionales(idTecnico)
        );
        this.listaDomiciliosSecundarios = domicilios.value || [];
      } else {
        this._utilidadService.mostrarAlerta(resultado.msg || 'Error al agregar la ubicación', 'error');
      }
    } catch (error) {
      console.error('Error al agregar ubicación:', error);
      this._utilidadService.mostrarAlerta('Error al agregar la comunidad milpera', 'error');
    } finally {
      this.loading = false;
    }
  }

  async eliminarDomicilioSecundario(domicilio: any): Promise<void> {
    if (!this.PermisosEdicion && !this.esRolAdmin) {
      this._utilidadService.mostrarAlerta('No tiene permisos para eliminar ubicaciones', 'warning');
      return;
    }

    const result = await Swal.fire({
      title: 'Eliminar Comunidad',
      text: `¿Está seguro de eliminar la comunidad en ${domicilio.cDescEntidadFederativa} - ${domicilio.cDescMunicipio}?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    });

    if (!result.isConfirmed) return;

    this.loading = true;
    try {
      const resultado = await firstValueFrom(
        this._tecnicosService.REDABI_Eliminar_UbicacionAdicional(domicilio.iCveTecnicoUbicacion)
      );

      if (resultado.status) {
        this._utilidadService.mostrarAlerta('Comunidad eliminada correctamente', 'success');
        // Recargar lista
        const sesionUsuario = this._utilidadService.obtenerSesionUsuarioStorage();
        let iCveTecnicoNavegacion = null;
        if (history.state && history.state.numero) {
          iCveTecnicoNavegacion = history.state.numero;
        }
        const idTecnico = iCveTecnicoNavegacion || sesionUsuario.iCveTecnico;
        
        const domicilios = await firstValueFrom(
          this._tecnicosService.REDABI_Leer_Lista_UbicacionesAdicionales(idTecnico)
        );
        this.listaDomiciliosSecundarios = domicilios.value || [];
      } else {
        this._utilidadService.mostrarAlerta(resultado.msg || 'Error al eliminar', 'error');
      }
    } catch (error) {
      console.error('Error al eliminar ubicación:', error);
      this._utilidadService.mostrarAlerta('Error al eliminar la comunidad', 'error');
    } finally {
      this.loading = false;
    }
  }
}
