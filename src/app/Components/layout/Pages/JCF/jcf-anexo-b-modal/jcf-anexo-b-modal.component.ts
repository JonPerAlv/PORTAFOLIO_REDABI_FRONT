import { Component, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { forkJoin, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { CatalogosService } from 'src/app/Services/catalogos.service';
import { JcfService } from 'src/app/Services/jcf.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import Swal from 'sweetalert2';

/**
 * Perfil del Joven (Anexo B).
 *
 * El expediente se divide en dos: lo que el técnico captura y lo que ya existe en
 * otro lado. Lo segundo llega resuelto desde el backend y solo se muestra —
 * identidad y contacto vienen del archivo de la STPS, la información laboral de la
 * Comunidad Milpera asignada, y el sexo de la posición 11 del CURP.
 *
 * Tres preguntas abren o cierran campos: si pertenece a un pueblo indígena, si habla
 * una lengua, y si el último grado de estudios implica universidad. Lo que no aplica
 * no se pide ni cuenta para el avance.
 */
@Component({
  selector: 'app-jcf-anexo-b-modal',
  templateUrl: './jcf-anexo-b-modal.component.html',
  styleUrls: ['./jcf-anexo-b-modal.component.css'],
  standalone: false
})
export class JCF_AnexoBModalComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  @Input() aprendiz: any;
  @Output() cerrar = new EventEmitter<void>();
  /** Avance que quedó guardado, para que la fila del padrón lo refleje sin recargar. */
  @Output() guardado = new EventEmitter<number>();

  cargando: boolean = false;
  guardando: boolean = false;

  // Catálogos
  entidades: any[] = [];
  /** Las 32: hay aprendices que nacieron fuera de los estados donde opera el programa. */
  entidadesNacimiento: any[] = [];
  municipiosResidencia: any[] = [];
  localidadesResidencia: any[] = [];
  lenguas: any[] = [];
  pueblosIndigenas: any[] = [];
  gradosAcademicos: any[] = [];
  estatusAcademicos: any[] = [];
  universidades: any[] = [];

  /** Lo que el backend resuelve y esta pantalla solo muestra. */
  derivados: any = {
    cNombre: '',
    cCURP: '',
    cSexo: null,
    cTelefono: '',
    cCorreo: '',
    dFechaInicio: null,
    iCveComunidad: null,
    cNombreComunidad: '',
    iCveEntidadBase: null,
    iCveMunicipioBase: null,
    cLocalidadBase: ''
  };

  /** Lo único que viaja en el guardado. */
  formulario: any = {
    iCveAprendiz: 0,
    iCveEntidadNacimiento: null,
    iCveEntidadResidencia: null,
    iCveMunicipioResidencia: null,
    cLocalidadResidencia: null,
    bPuebloIndigena: null,
    iCvePuebloIndigena: null,
    bHablaLenguaIndigena: null,
    iCveLenguaIndigena: null,
    cVarianteLengua: null,
    bEsMadreSoltera: null,
    iCveGradoAcademico: null,
    iCveEstatusAcademico: null,
    cPerfilCarrera: null,
    iCveEntidadUniversidad: null,
    iCveUniversidad: null,
    cOtraUniversidad: null
  };

  /**
   * Clave de la opción "Otra" de la lista de universidades. Solo existe en esta pantalla:
   * al guardar viaja como iCveUniversidad null + cOtraUniversidad con el nombre escrito.
   */
  readonly OTRA_UNIVERSIDAD: number = -1;

  /**
   * Entidad de nacimiento "Nacido en el extranjero" (clave NE de la CURP). Vive solo en esta
   * lista y se guarda tal cual: CatEntidadFederativa la comparten 9 FK y 54 procedimientos, y una
   * fila 33 ahí aparecería en todos los selectores de estado. iCveEntidadNacimiento no tiene FK.
   */
  readonly NACIDO_EXTRANJERO: number = 33;

  /**
   * Se guardan como campos, no como getters: un getter en el template se recalcula en
   * cada ciclo de detección de cambios.
   */
  esMujer: boolean = false;
  requiereUniversidad: boolean = false;

  avancePct: number = 0;
  camposFaltantes: number = 0;

  /** Foto del formulario tal como llegó, para saber al cerrar si hay algo sin guardar. */
  private formularioGuardado: string = '';

  constructor(
    private _jcfService: JcfService,
    private _catalogosService: CatalogosService,
    private _unidadesService: UnidadesService,
    private _util: UtilidadService
  ) {}

  ngOnInit(): void {
    this.formulario.iCveAprendiz = this.aprendiz?.iCveAprendiz || 0;
    this.cargarTodo();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Los catálogos y el expediente se piden juntos: el expediente decide qué cascadas
   * hay que abrir, y sin los catálogos cargados no habría contra qué mostrarlas.
   */
  cargarTodo(): void {
    this.cargando = true;
    forkJoin({
      entidades: this._unidadesService.Leer_CatEntidadFederativa(),
      entidadesNacimiento: this._unidadesService.Leer_CatEntidadFederativa_Todas(),
      lenguas: this._catalogosService.Leer_Lista_REDABI_CatLenguaIndigena(),
      pueblos: this._catalogosService.Leer_Lista_REDABI_CatGrupoIndigena(),
      grados: this._jcfService.obtenerCatalogoGradoAcademico(),
      estatus: this._catalogosService.Leer_Lista_REDABI_CatEstatusAcademico(),
      expediente: this._jcfService.obtenerAnexoB(this.formulario.iCveAprendiz)
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.cargando = false;
          this.entidades = res.entidades?.value || [];
          this.entidadesNacimiento = [
            ...(res.entidadesNacimiento?.value || []),
            { iCveEntidadFederativa: this.NACIDO_EXTRANJERO, cDescEntidadFederativa: 'Nacido en el extranjero' }
          ];
          this.lenguas = res.lenguas?.value || [];
          this.pueblosIndigenas = res.pueblos?.value || [];
          this.gradosAcademicos = res.grados?.value || [];
          this.estatusAcademicos = res.estatus?.value || [];

          if (res.expediente?.status && res.expediente.value) {
            this.aplicarExpediente(res.expediente.value);
          } else {
            this._util.mostrarAlerta(
              'No se pudo cargar el expediente: ' + (res.expediente?.msg || 'sin detalle'),
              'Error'
            );
          }
        },
        error: () => {
          this.cargando = false;
          this._util.mostrarAlerta('Error de servidor al cargar el expediente.', 'Error');
        }
      });
  }

  /** Reparte la respuesta entre lo capturable y lo derivado, y abre las cascadas. */
  private aplicarExpediente(dato: any): void {
    Object.keys(this.formulario).forEach((campo) => {
      if (dato[campo] !== undefined) { this.formulario[campo] = dato[campo]; }
    });
    Object.keys(this.derivados).forEach((campo) => {
      if (dato[campo] !== undefined) { this.derivados[campo] = dato[campo]; }
    });

    if (this.formulario.cOtraUniversidad && this.formulario.iCveUniversidad == null) {
      this.formulario.iCveUniversidad = this.OTRA_UNIVERSIDAD;
    }

    if (this.formulario.iCveEntidadNacimiento == null) {
      this.formulario.iCveEntidadNacimiento = this.entidadDesdeCurp(this.derivados.cCURP);
    }

    this.esMujer = this.derivados.cSexo === 'M';
    this.actualizarRequiereUniversidad();

    if (this.formulario.iCveEntidadResidencia) { this.cargarMunicipiosResidencia(false); }
    if (this.formulario.iCveMunicipioResidencia) { this.cargarLocalidadesResidencia(false); }
    if (this.formulario.iCveEntidadUniversidad) { this.cargarUniversidades(false); }

    this.calcularAvance();
    this.formularioGuardado = JSON.stringify(this.formulario);
  }

  /**
   * Propuesta, no dato: la CURP trae la entidad donde se registró el nacimiento (pos. 12-13),
   * que casi siempre es donde nació. El técnico la corrige si no. Las claves van en el orden
   * INEGI de CatEntidadFederativa, así que la posición en la cadena + 1 es iCveEntidadFederativa.
   * 'NE' propone "Nacido en el extranjero"; una CURP incompleta no propone nada.
   */
  private entidadDesdeCurp(curp: string): number | null {
    const clave: string = (curp || '').toUpperCase().substring(11, 13);
    if (clave === 'NE') { return this.NACIDO_EXTRANJERO; }
    const indice: number = clave.length === 2
      ? 'AS BC BS CC CL CM CS CH DF DG GT GR HG JC MC MN MS NT NL OC PL QT QR SP SL SR TC TS TL VZ YN ZS'.split(' ').indexOf(clave)
      : -1;
    return indice >= 0 ? indice + 1 : null;
  }

  cargarMunicipiosResidencia(limpiarSeleccion: boolean = true): void {
    if (limpiarSeleccion) {
      this.formulario.iCveMunicipioResidencia = null;
      this.formulario.cLocalidadResidencia = null;
      this.localidadesResidencia = [];
    }
    if (!this.formulario.iCveEntidadResidencia) {
      this.municipiosResidencia = [];
      this.calcularAvance();
      return;
    }
    this._unidadesService.Leer_CatMunicipios(this.formulario.iCveEntidadResidencia)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => { this.municipiosResidencia = res.status && res.value ? res.value : []; },
        error: () => { this.municipiosResidencia = []; }
      });
    this.calcularAvance();
  }

  cargarLocalidadesResidencia(limpiarSeleccion: boolean = true): void {
    if (limpiarSeleccion) { this.formulario.cLocalidadResidencia = null; }
    if (!this.formulario.iCveEntidadResidencia || !this.formulario.iCveMunicipioResidencia) {
      this.localidadesResidencia = [];
      this.calcularAvance();
      return;
    }
    this._catalogosService.GetLocalidades(
      this.formulario.iCveEntidadResidencia,
      this.formulario.iCveMunicipioResidencia
    )
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => { this.localidadesResidencia = res.status && res.value ? res.value : []; },
        error: () => { this.localidadesResidencia = []; }
      });
    this.calcularAvance();
  }

  cargarUniversidades(limpiarSeleccion: boolean = true): void {
    if (limpiarSeleccion) {
      this.formulario.iCveUniversidad = null;
      this.formulario.cOtraUniversidad = null;
    }
    if (!this.formulario.iCveEntidadUniversidad) {
      this.universidades = [];
      this.calcularAvance();
      return;
    }
    // "Otra" va al final aunque el catálogo falle: es justo la salida cuando no está.
    const otra = { iCveUniversidad: this.OTRA_UNIVERSIDAD, cDescUniversidad: 'Otra (no está en la lista)' };
    this._catalogosService.Leer_Lista_REDABI_CatUniversidad(this.formulario.iCveEntidadUniversidad, true)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => { this.universidades = [...(res.status && res.value ? res.value : []), otra]; },
        error: () => { this.universidades = [otra]; }
      });
    this.calcularAvance();
  }

  onUniversidadChange(): void {
    if (this.formulario.iCveUniversidad !== this.OTRA_UNIVERSIDAD) {
      this.formulario.cOtraUniversidad = null;
    }
    this.calcularAvance();
  }

  /**
   * Quien estudió hasta secundaria o preparatoria no tiene carrera ni universidad que
   * capturar. La marca sale del catálogo, no de una lista fija aquí, para que el
   * backend aplique exactamente la misma regla al calcular el avance.
   */
  private actualizarRequiereUniversidad(): void {
    const grado = this.gradosAcademicos.find(
      (g: any) => g.iCveGradoAcademico === this.formulario.iCveGradoAcademico
    );
    this.requiereUniversidad = !!grado && grado.bRequiereUniversidad === true;
  }

  onGradoChange(): void {
    this.actualizarRequiereUniversidad();
    if (!this.requiereUniversidad) {
      this.formulario.cPerfilCarrera = null;
      this.formulario.iCveEntidadUniversidad = null;
      this.formulario.iCveUniversidad = null;
      this.formulario.cOtraUniversidad = null;
      this.universidades = [];
    }
    this.calcularAvance();
  }

  /** Las compuertas dejan en null lo que colgaba de ellas, para no guardar restos. */
  establecerBooleano(campo: string, valor: boolean): void {
    this.formulario[campo] = valor;
    if (campo === 'bPuebloIndigena' && !valor) {
      this.formulario.iCvePuebloIndigena = null;
    }
    if (campo === 'bHablaLenguaIndigena' && !valor) {
      this.formulario.iCveLenguaIndigena = null;
      this.formulario.cVarianteLengua = null;
    }
    this.calcularAvance();
  }

  /**
   * Mismo cálculo que hace el backend al guardar, replicado para mover la barra
   * mientras se escribe. El denominador cambia por expediente: si un campo no aplica,
   * tampoco cuenta, porque si no nadie podría llegar al 100%.
   *
   * La lista está documentada en el contrato de la API; si cambia de un lado tiene que
   * cambiar del otro. Al guardar manda el valor del servidor, que es el que vale.
   */
  calcularAvance(): void {
    const f = this.formulario;
    const campos: any[] = [
      f.iCveEntidadNacimiento,
      f.iCveEntidadResidencia,
      f.iCveMunicipioResidencia,
      f.cLocalidadResidencia,
      f.bPuebloIndigena,
      f.bHablaLenguaIndigena,
      f.iCveGradoAcademico,
      f.iCveEstatusAcademico
    ];

    if (f.bPuebloIndigena === true) { campos.push(f.iCvePuebloIndigena); }
    if (f.bHablaLenguaIndigena === true) { campos.push(f.iCveLenguaIndigena); }
    if (this.esMujer) { campos.push(f.bEsMadreSoltera); }
    if (this.requiereUniversidad) {
      campos.push(f.cPerfilCarrera);
      campos.push(f.iCveEntidadUniversidad);
      // Con "Otra" la universidad cuenta hasta que se escribe cuál.
      campos.push(f.iCveUniversidad === this.OTRA_UNIVERSIDAD
        ? (String(f.cOtraUniversidad ?? '').trim() || null)
        : f.iCveUniversidad);
    }

    const llenos = campos.filter((v) => v !== null && v !== undefined && v !== '').length;
    this.camposFaltantes = campos.length - llenos;
    this.avancePct = Math.round(llenos * 100 / campos.length);
  }

  esRequeridoSinCapturar(campo: string): boolean {
    const valor = this.formulario[campo];
    return valor === null || valor === undefined || valor === '';
  }

  guardarExpediente(): void {
    this.guardando = true;
    const esOtra = this.formulario.iCveUniversidad === this.OTRA_UNIVERSIDAD;
    const payload = {
      ...this.formulario,
      iCveUniversidad: esOtra ? null : this.formulario.iCveUniversidad,
      cOtraUniversidad: esOtra ? this.formulario.cOtraUniversidad : null
    };
    this._jcfService.guardarAnexoB(payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.guardando = false;
          if (res.status) {
            // El porcentaje bueno es el que devuelve el servidor: es el que quedó guardado.
            this.avancePct = res.value ?? this.avancePct;
            this._util.mostrarAlerta(
              `Perfil del Joven guardado. Avance ${this.avancePct}%.`,
              'Expediente actualizado'
            );
            this.guardado.emit(this.avancePct);
            this.cerrar.emit();
          } else {
            this._util.mostrarAlerta('No se pudo guardar el expediente: ' + res.msg, 'Error');
          }
        },
        error: () => {
          this.guardando = false;
          this._util.mostrarAlerta('Error de servidor al guardar el expediente.', 'Error');
        }
      });
  }

  /**
   * Cerrar con cambios sin guardar pregunta, en vez de tirarlos: el modal se cierra
   * también con un clic fuera, y ahí es fácil perder diez campos capturados.
   */
  cerrarModal(): void {
    if (this.guardando || JSON.stringify(this.formulario) === this.formularioGuardado) {
      this.cerrar.emit();
      return;
    }
    Swal.fire({
      title: 'Hay cambios sin guardar',
      text: '¿Qué quieres hacer con el Perfil del Joven?',
      icon: 'warning',
      showDenyButton: true,
      showCancelButton: true,
      confirmButtonText: 'Guardar y cerrar',
      denyButtonText: 'Cerrar sin guardar',
      cancelButtonText: 'Seguir editando',
      confirmButtonColor: '#9f2241'
    }).then((r) => {
      if (r.isConfirmed) { this.guardarExpediente(); }
      else if (r.isDenied) { this.cerrar.emit(); }
    });
  }
}
