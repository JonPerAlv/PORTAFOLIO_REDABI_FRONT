import { Injectable, OnDestroy } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MIGUsuariosAccesoDTO } from '../Interfaces/migusuarios-acceso-dto';
import moment from 'moment';
import { Observable, Subject, filter, map, mergeMap, takeUntil } from 'rxjs';
import { AbstractControl, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import {
  ActivatedRoute,
  ActivatedRouteSnapshot,
  NavigationEnd,
  Router,
  RouteReuseStrategy,
} from '@angular/router';
import Swal from 'sweetalert2';
import { MatDialog } from '@angular/material/dialog';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root',
})
export class UtilidadService implements OnDestroy {
  cierreSwal() {
    Swal.close();
  }

  // En tu utilidad.service.ts
  mostrarConfirmacion(mensaje: string, callbackConfirm: () => void): void {
    Swal.fire({
      title: 'Confirmación',
      text: mensaje,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, continuar',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        callbackConfirm();
      }
    });
  }
  validaCorreoGMAIL(correo: string): boolean {
    if (!correo) return false;

    // Expresión regular para validar el formato de email y dominio gmail
    const gmailPattern = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;

    // Verificar el formato básico de email y dominio gmail
    if (!gmailPattern.test(correo)) {
      return false;
    }

    // Validaciones adicionales
    const partes = correo.split('@');
    const usuario = partes[0];

    // 1. No puede empezar o terminar con punto
    if (usuario.startsWith('.') || usuario.endsWith('.')) {
      return false;
    }

    // 2. No puede tener puntos consecutivos
    if (usuario.includes('..')) {
      return false;
    }

    // 3. Longitud máxima de usuario (30 caracteres antes del @gmail.com)
    if (usuario.length > 30) {
      return false;
    }

    // 4. Caracteres permitidos en el nombre de usuario
    const usuarioValidoPattern = /^[a-zA-Z0-9.]+$/;
    if (!usuarioValidoPattern.test(usuario)) {
      return false;
    }

    return true;
  }

  coordenadasEnMexico(lat: any, lon: any): boolean {
    if (lat === null || lat === undefined || lat === '' || lon === null || lon === undefined || lon === '') return false;
    const numLat = Number(lat);
    const numLon = Number(lon);
    if (isNaN(numLat) || isNaN(numLon)) return false;
    // Bounding box geográfico de la República Mexicana:
    // Latitud norte: 14.0° a 33.5°
    // Longitud oeste: -119.0° a -86.0°
    return numLat >= 14.0 && numLat <= 33.5 && numLon >= -119.0 && numLon <= -86.0;
  }

  cierrePopUps() {
    this.dialog.closeAll();
  }
  private destroy$ = new Subject<void>();


  MostrarMensajeAccionOK(Accion: string) {
    const fechaActual = new Date();
    const fechaFormateada = fechaActual.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const horaFormateada = fechaActual.toLocaleTimeString('es-ES', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    Swal.fire({
      title: Accion,
      html: `Fecha: ${fechaFormateada} ${horaFormateada}`,
      icon: 'success',
      confirmButtonColor: '#3085d6',
      confirmButtonText: '<i class="bi bi-save"></i> Si,registrar!',
      showConfirmButton: false,
      showCancelButton: true,
      cancelButtonColor: '#6A9955',
      cancelButtonText: 'Enterado',
    }).then(async (result) => {
      if (result.dismiss === Swal.DismissReason.cancel) {
      }
    });
  }

  MostrarMensajeAccionWarning(Accion: string) {
    const fechaActual = new Date();
    const fechaFormateada = fechaActual.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const horaFormateada = fechaActual.toLocaleTimeString('es-ES', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    Swal.fire({
      title: Accion,
      html: `Fecha: ${fechaFormateada} ${horaFormateada}`,
      icon: 'warning',
      confirmButtonColor: '#FF9800',
      confirmButtonText: '<i class="bi bi-save"></i> Si,registrar!',
      showConfirmButton: false,
      showCancelButton: true,
      cancelButtonColor: '#FF9800',
      cancelButtonText: 'Enterado',
      width: 600
    }).then(async (result) => {
      if (result.dismiss === Swal.DismissReason.cancel) {
      }
    });
  }

  positivoValidator(control) {
    const value = control.value;

    if (value <= 0) {
      return { 'positivo': true };
    }

    return null;
  }

  positivoValidatorMinMax(min: number, max: number) {
    return (control: AbstractControl): { [key: string]: any } | null => {
      const value = control.value;

      if (isNaN(value) || value <= 0 || value < min || value > max) {
        return { 'positivoMinMax': true };
      }

      return null;
    };
  }


  getPermisoPaginaActual(): any {
    const url = this.router.url;
    const segments = url.split('/');
    const pagina = segments[segments.length - 1];

    const permisos = this.obtenerSesionListaPermisosRolStorage();
    const permisoActual = permisos.find((p) => p.cRuta === pagina);
    return permisoActual;
  }
  MostrarMensajeOK_ADD(modalActual: any) {
    const fechaActual = new Date();
    const fechaFormateada = fechaActual.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const horaFormateada = fechaActual.toLocaleTimeString('es-ES', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    Swal.fire({
      title: 'Registro Agregado correctamente',
      html: `Fecha: ${fechaFormateada} ${horaFormateada}`,
      icon: 'success',
      confirmButtonColor: '#3085d6',
      confirmButtonText: '<i class="bi bi-save"></i> Si, registrar!',
      showConfirmButton: false,
      showCancelButton: true,
      cancelButtonColor: '#6A9955',
      cancelButtonText: 'Enterado',
    }).then((result) => {
      if (result.dismiss === Swal.DismissReason.cancel) {
        modalActual.close('true');
      }
    });
  }

  MostrarMensajeOK_UPD(modalActual: any) {
    const fechaActual = new Date();
    const fechaFormateada = fechaActual.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const horaFormateada = fechaActual.toLocaleTimeString('es-ES', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    Swal.fire({
      title: 'Registro Actualizado correctamente',
      html: `Fecha: ${fechaFormateada} ${horaFormateada}`,
      icon: 'success',
      confirmButtonColor: '#3085d6',
      confirmButtonText: '<i class="bi bi-save"></i> Si, registrar!',
      showConfirmButton: false,
      showCancelButton: true,
      cancelButtonColor: '#6A9955',
      cancelButtonText: 'Enterado',
    }).then((result) => {
      if (result.dismiss === Swal.DismissReason.cancel) {
        modalActual.close('true');
      }
    });
  }

  private readonly USER_SESSION = 'usuario';
  private readonly JWT_TOKEN = 'TOKEN_JWT';
  private readonly ROLE_PERMISSIONS = 'ListaPermisosRol';

  constructor(
    //private _SecurityService: SecurityService,
    private router: Router,
    private _snackBar: MatSnackBar,
    private activatedRoute: ActivatedRoute,
    private dialog: MatDialog,
    private routeReuseStrategy: RouteReuseStrategy,
    private http: HttpClient
  ) { }

  detalleUsuario(iCveUsuario: number): Observable<any> {
    return this.http.get<any>(`${environment.endpoint}Usuario/Detalle/${iCveUsuario}`);
  }

  ngOnDestroy() {
    // Emit a value to complete all active subscriptions
    this.destroy$.next();
    this.destroy$.complete();
  }

  //Sesion
  guardarSesionPermisosRol(ListaPermisosRol: any[]) {
    localStorage.removeItem(this.ROLE_PERMISSIONS);
    localStorage.setItem(
      this.ROLE_PERMISSIONS,
      JSON.stringify(ListaPermisosRol)
    );
  }
  obtenerSesionListaPermisosRolStorage() {
    const dataCadena = localStorage.getItem(this.ROLE_PERMISSIONS);
    const permisos = JSON.parse(dataCadena!);
    return permisos;
  }
  async eliminarSesionListaPermisosRol() {
    await localStorage.removeItem(this.ROLE_PERMISSIONS);
  }
  guardarSesionUsuario(usuarioSession: MIGUsuariosAccesoDTO) {
    localStorage.removeItem(this.USER_SESSION);
    localStorage.removeItem(this.JWT_TOKEN);
    localStorage.removeItem(this.ROLE_PERMISSIONS);

    localStorage.setItem(this.USER_SESSION, JSON.stringify(usuarioSession));
    const token = usuarioSession.Token || (usuarioSession as any).token;
    localStorage.setItem(this.JWT_TOKEN, JSON.stringify(token));

    // CAMBIO: Limpiar cache de RouteReuseStrategy al cambiar de usuario
    // Esto evita que se muestren componentes cacheados con datos del usuario anterior
    try {
      const anyStrategy: any = this.routeReuseStrategy as any;
      if (anyStrategy && typeof anyStrategy.clear === 'function') {
        anyStrategy.clear();
      }
    } catch (e) {
      console.warn('No se pudo limpiar RouteReuseStrategy cache al cambiar usuario', e);
    }

    // Notificar a componentes suscritos que cambió el usuario
    try {
      this.notify();
    } catch (e) {
      console.warn('Error notificando cambio de usuario', e);
    }
  }
  async cerrarSesion() {
    // Cerrar todos los modales de Angular Material
    try {
      this.cierrePopUps();
    } catch (e) {
      console.warn('Error al cerrar diálogos en utilidad.cerrarSesion', e);
    }

    // Cerrar alertas de SweetAlert2
    try {
      const Swal = (window as any).Swal;
      if (Swal && typeof Swal.close === 'function') {
        Swal.close();
      }
    } catch (e) {
      console.warn('Error al cerrar SweetAlert2 en utilidad.cerrarSesion', e);
    }

    // Limpiar datos en storage
    await this.eliminarSesionListaPermisosRol();
    await this.eliminarSesionUsuario();

    // Notificar a componentes/servicios suscritos para que vacíen caches locales
    try {
      this.notify();
    } catch (e) {
      // No bloquear si hay algún problema notificando
      console.warn('Error notificando cierre de sesión', e);
    }

    // Limpiar cache de rutas preservadas para evitar mostrar componentes con datos
    // de la sesión anterior (ej: cuando se reutiliza la ruta del instrumento)
    try {
      const anyStrategy: any = this.routeReuseStrategy as any;
      if (anyStrategy && typeof anyStrategy.clear === 'function') {
        anyStrategy.clear();
      }
    } catch (e) {
      // no bloquear el flujo si algo falla
      console.warn('No se pudo limpiar RouteReuseStrategy cache', e);
    }

    //await this._SecurityService.LogOff();
    this.router.navigate(['/login']);
  }
  // getTokenStorage() {
  //   const dataCadena = localStorage.getItem(this.JWT_TOKEN);
  //   const token = JSON.parse(dataCadena!);
  //   return token;
  // }
  obtenerSesionUsuarioStorage() {
    const dataCadena = localStorage.getItem(this.USER_SESSION);
    const usuario = JSON.parse(dataCadena!);
    return usuario;
  }
  async eliminarSesionUsuario() {
    await localStorage.removeItem(this.USER_SESSION);
    await localStorage.removeItem(this.JWT_TOKEN);
    await localStorage.removeItem(this.ROLE_PERMISSIONS);

    await this.eliminarSesion();
  }
  async eliminarSesion() {
    await localStorage.clear();
  }

  //Validaciones
  ValidarSeleccionSINO(valor: any): string {
    if (valor == null) {
      return '';
    } else {
      if (valor === 'true' || valor === true) {
        return 'SI';
      } else {
        return 'NO';
      }
    }
  }
  ValidarSeleccionX(valor: any, arg1: number): string {
    if (valor == null) {
      return '';
    } else {
      if (valor == arg1) {
        return 'X';
      } else {
        return '';
      }
    }
  }
  ValidarFechaString(FechaARevisar: any): string {
    let resultado = '';

    if (FechaARevisar != null) {
      resultado = this.ObtenerFechaFormateada(new Date(FechaARevisar));
    } else {
      resultado = '';
    }

    return resultado;
  }
  ValidarCURP(curp: string): boolean {
    const normalizedCURP = curp.trim().toUpperCase();

    // 1. Validación básica de formato con expresión alineada al SQL (incluye NE)
    const regex = /^[A-Z][AEIOUX][A-Z]{2}\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[HM](AS|BC|BS|CC|CL|CM|CS|CH|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NE|NL|OC|PL|QT|QR|SP|SL|SR|TC|TL|TS|VZ|YN|ZS)[B-DF-HJ-NP-TV-Z]{3}[0-9A-J][0-9]$/;
    if (!regex.test(normalizedCURP) || normalizedCURP.length !== 18) {
      return false;
    }

    // 2. Obtener año de nacimiento (YY), año actual (YY), carácter de año y dígito verificador
    const birthYearYY = parseInt(normalizedCURP.substring(4, 6));
    const currentYearYY = new Date().getFullYear() % 100;
    const caracterAnio = normalizedCURP.charAt(16); // posición 17
    const digitoVerificador = normalizedCURP.charAt(17); // posición 18

    // 3. Validación del carácter de año (posición 17) según lógica SQL
    if (birthYearYY > currentYearYY && birthYearYY <= 99) {
      if (!/^[0-9]$/.test(caracterAnio)) return false;
    } else if (birthYearYY >= 0 && birthYearYY <= currentYearYY) {
      if (!/^[0-9A-J]$/.test(caracterAnio)) return false;
    } else {
      return false;
    }

    // 4. Validación del dígito verificador (posición 18)
    return this.ValidardigitoVerificador(normalizedCURP.substring(0, 17)) === digitoVerificador;
  }

  validarCURPCompleta(curp: string): { valido: boolean; mensaje: string; esAdvertencia: boolean } {
    const normalizedCURP = curp.trim().toUpperCase();

    // 1. Validar formato
    const regex = /^[A-Z][AEIOUX][A-Z]{2}\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[HM](AS|BC|BS|CC|CL|CM|CS|CH|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NE|NL|OC|PL|QT|QR|SP|SL|SR|TC|TL|TS|VZ|YN|ZS)[B-DF-HJ-NP-TV-Z]{3}[0-9A-J][0-9]$/;
    if (!regex.test(normalizedCURP) || normalizedCURP.length !== 18) {
      return { valido: false, mensaje: 'El formato de la CURP no es válido.', esAdvertencia: false };
    }

    // 2. Validar dígito verificador
    const curp17 = normalizedCURP.substring(0, 17);
    const digitoVerificador = normalizedCURP.charAt(17);
    if (this.ValidardigitoVerificador(curp17) !== digitoVerificador) {
      return { valido: false, mensaje: 'El dígito verificador de la CURP no es correcto.', esAdvertencia: false };
    }

    // 3. Obtener fecha de nacimiento
    const birthYearYY = parseInt(normalizedCURP.substring(4, 6));
    const caracterAnio = normalizedCURP.charAt(16);
    let anioNacimiento = 1900 + birthYearYY;
    if (/^[A-J]$/.test(caracterAnio)) {
      anioNacimiento = 2000 + birthYearYY;
    }

    const birthMonth = parseInt(normalizedCURP.substring(6, 8)) - 1; // 0-indexed
    const birthDay = parseInt(normalizedCURP.substring(8, 10));

    const birthDate = new Date(anioNacimiento, birthMonth, birthDay);
    const today = new Date();

    if (isNaN(birthDate.getTime())) {
      return { valido: false, mensaje: 'La fecha de nacimiento contenida en la CURP no es válida.', esAdvertencia: false };
    }

    // Calcular edad
    let edad = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      edad--;
    }

    // 4. Validar menor de edad
    if (edad < 18) {
      return { valido: false, mensaje: 'No se permiten menores de edad.', esAdvertencia: false };
    }

    // 5. Validar mayor de 100 años
    if (edad > 100) {
      return { valido: true, mensaje: `Advertencia: La persona es mayor de 100 años (${edad} años).`, esAdvertencia: true };
    }

    return { valido: true, mensaje: '', esAdvertencia: false };
  }

  ValidardigitoVerificador(curp17: string): string {
    const diccionario: Record<string, number> = {
      '0': 0, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9,
      'A': 10, 'B': 11, 'C': 12, 'D': 13, 'E': 14, 'F': 15, 'G': 16, 'H': 17, 'I': 18,
      'J': 19, 'K': 20, 'L': 21, 'M': 22, 'N': 23, 'Ñ': 24, 'O': 25, 'P': 26, 'Q': 27,
      'R': 28, 'S': 29, 'T': 30, 'U': 31, 'V': 32, 'W': 33, 'X': 34, 'Y': 35, 'Z': 36
    };

    let suma = 0;

    for (let i = 0; i < 17; i++) {
      const char = curp17[i].toUpperCase(); // <-- importante convertir a mayúscula
      const valor = diccionario[char] ?? 0;
      const peso = 18 - i; // peso correcto igual que SQL
      suma += valor * peso;
    }

    const digito = 10 - (suma % 10);
    return digito === 10 ? '0' : digito.toString();
  }
  Validator_Minimo1(fieldNames: string[]) {
    return (formGroup: FormGroup) => {
      const hasValue = fieldNames.some((fieldName) => {
        const control = formGroup.get(fieldName);
        return control && control.value && control.value.trim() !== ''; // Verificamos que control.value no sea nulo antes de llamar a trim()
      });

      if (!hasValue) {
        fieldNames.forEach((fieldName) => {
          const control = formGroup.get(fieldName);
          if (control) {
            control.setErrors({ required: true });
          }
        });
      } else {
        fieldNames.forEach((fieldName) => {
          const control = formGroup.get(fieldName);
          if (control) {
            control.setErrors(null);
          }
        });
      }
    };
  }
  ValidarddlSeleccionado(
    control: AbstractControl
  ): { [key: string]: boolean } | null {
    const value = control.value;
    return value !== '0' ? null : { invalid: true };
  }

  validaTrueFalse(value: any): boolean | null {
    if (value === null || value === undefined) {
      return false;
    } else {
      if (
        value.toString() === 'true' ||
        value.toString() === 'True' ||
        value === true
      ) {
        return true;
      } else {
        return false;
      }
    }
  }

  //Obtener DATOS
  ObtenerSexo(cCURP: string): string {
    if (this.ValidarCURP(cCURP)) {
      const caracterEnPosicion11 = cCURP.charAt(10).toUpperCase();

      if (caracterEnPosicion11 === 'H') {
        return 'Hombre';
      } else if (caracterEnPosicion11 === 'M') {
        return 'Mujer';
      } else {
        return 'Sexo no especificado';
      }
    } else {
      return 'CURP Inválida';
    }
  }
  ObtenerFechaNacimiento2000(cCURP: string): string | 'CURP Inválida' {
    if (this.ValidarCURP(cCURP)) {
      const anio = parseInt(cCURP.substr(4, 2)) + 2000;
      const mes = parseInt(cCURP.substr(6, 2));
      const dia = parseInt(cCURP.substr(8, 2));

      // Crear un objeto Date con la fecha de nacimiento
      const fechaNacimiento = new Date(anio, mes - 1, dia);

      // Formatear la fecha en "dd/mm/yyyy"
      const dd = String(fechaNacimiento.getDate()).padStart(2, '0');
      const mm = String(fechaNacimiento.getMonth() + 1).padStart(2, '0'); // Sumar 1 al mes, ya que en JavaScript va de 0 a 11
      const yyyy = fechaNacimiento.getFullYear();

      return `${dd}/${mm}/${yyyy}`;
    } else {
      return 'CURP Inválida';
    }
  }
  ObtenerFechaFormateada(fechaOriginal: Date) {
    if (fechaOriginal == null) {
      return '';
    }
    else {

      var fecha = new Date(fechaOriginal);
      var dia = fecha.getDate();
      var mes = fecha.getMonth() + 1; // Sumamos 1 porque los meses en JavaScript van de 0 a 11
      var anio = fecha.getFullYear();
      var fechaFormateada = `${dia.toString().padStart(2, '0')}/${mes
        .toString()
        .padStart(2, '0')}/${anio}`;

      return fechaFormateada;
    }
  }


  obtenerFechaActual(): string {
    return new Date().toISOString().split('T')[0].replace(/-/g, '');
  }

  ObtenerFechaFormateadaDDHHMMSS(fechaOriginal: Date) {
    var fecha = new Date(fechaOriginal);
    var dia = fecha.getDate().toString().padStart(2, '0');
    var mes = (fecha.getMonth() + 1).toString().padStart(2, '0'); // Sumamos 1 porque los meses en JavaScript van de 0 a 11
    var anio = fecha.getFullYear();
    var horas = fecha.getHours().toString().padStart(2, '0');
    var minutos = fecha.getMinutes().toString().padStart(2, '0');
    var segundos = fecha.getSeconds().toString().padStart(2, '0');
    var fechaFormateada = `${dia}/${mes}/${anio} ${horas}:${minutos}:${segundos}`;

    return fechaFormateada;
  }

  ObtenerListadoHoras6_Desc(): string[] {
    return Array.from({ length: 6 }, (_, h) =>
      (5 - h).toString().padStart(2, '0')
    );
  }
  ObtenerListadoHoras_Desc(): string[] {
    return Array.from({ length: 24 }, (_, h) =>
      (23 - h).toString().padStart(2, '0')
    );
  }
  ObtenerListadoMinutos_Desc(): string[] {
    return Array.from({ length: 60 }, (_, m) =>
      (59 - m).toString().padStart(2, '0')
    );
  }
  ObtenerListadoSegundos_Desc(): string[] {
    return Array.from({ length: 60 }, (_, s) =>
      (59 - s).toString().padStart(2, '0')
    );
  }
  ObtenerCaracteresRestantes(texto: string, ilimite: number): number {
    if (texto == null || texto == undefined || texto == '') {
      texto = '';
    }

    return ilimite - texto.length;
  }

  //FuncionesGenerales
  mostrarAlerta(mensaje: string, tipo: string) {
    this._snackBar.open(mensaje, tipo, {
      horizontalPosition: 'center',
      verticalPosition: 'bottom',
      duration: 5000,
    });
  }

  /**
   * Avisa cuando la API responde status:false y devuelve true en ese caso.
   * Sin esto las pantallas pintan la tabla vacia y un error del servidor se lee
   * igual que "no hay datos", que es lo que hacia perder horas buscando en el
   * front un problema que estaba en el back.
   */
  hayErrorApi(res: any, contexto: string): boolean {
    if (res && res.status) { return false; }
    const detalle = (res?.msg || '').split('\n')[0].trim();
    this.mostrarAlerta(
      detalle ? `${contexto}: ${detalle}` : `${contexto}: el servidor no devolvió datos.`,
      'Error del servidor'
    );
    return true;
  }
  iDiferenciaFechasDias(dFecha1: Date, dFecha2: Date) {
    let mFecha1 = moment(dFecha1);
    let mFecha2 = moment(dFecha2);
    let iDiferencia = mFecha1.diff(dFecha2, 'day');

    return iDiferencia;
  }
  descargarArchivo(url: string, nombreArchivo?: string): void {
    if (nombreArchivo !== null && nombreArchivo !== undefined) {
      fetch(url)
        .then((response) => response.blob())
        .then((blob) => {
          const url = window.URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = nombreArchivo;
          link.click();
          window.URL.revokeObjectURL(url);
        })
        .catch((error) => {
          console.error('Error al descargar el archivo:', error);
        });
    }
  }
  async obtenerListaGenerica<T>(
    obtenerListaFn: () => Observable<any>,
    listaDestino: T[]
  ): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      obtenerListaFn().subscribe({
        next: (data) => {
          if (data.status) {
            listaDestino = data.value as T[];
            resolve();
          } else {
            reject();
          }
        },
        error: (_e) => {
          reject();
        },
      });
    });
  }

  //Notificaciones
  private notificationSubject = new Subject<void>();
  // Método para emitir una notificación
  notify() {
    this.notificationSubject.next();
  }
  // Método para suscribirse a las notificaciones
  getNotificationObservable() {
    return this.notificationSubject.asObservable();
  }

  suscribeChangeCaracteresRestantes(
    nombreDelControlDeFormulario: string,
    nombreDeVariable: string,
    formulario: FormGroup
  ) {
    formulario
      .get(nombreDelControlDeFormulario)
      .valueChanges.subscribe((value) => {
        this[nombreDeVariable] = this.ObtenerCaracteresRestantes(value, 650);
      });
  }

  EsCurpMenor(cCURP: string): boolean {
// Basic CURP validation
    if (!cCURP || cCURP.length !== 18) {
      throw new Error('CURP inválida: debe tener 18 caracteres');
    }

    // Extract birth date from CURP (positions 5-10: YYMMDD)
    const birthDateStr = cCURP.substring(4, 10);
    const currentYearYY = new Date().getFullYear() % 100;
    const yearPrefix = parseInt(birthDateStr.substring(0, 2)) <= currentYearYY ? '20' : '19';

    try {
      // Parse birth date (DD/MM/YY format)
      const birthDay = parseInt(birthDateStr.substring(4, 6));
      const birthMonth = parseInt(birthDateStr.substring(2, 4)) - 1; // Months are 0-indexed
      const birthYear = parseInt(yearPrefix + birthDateStr.substring(0, 2));

      const birthDate = new Date(birthYear, birthMonth, birthDay);
      const today = new Date();

      // Validate date parsing
      if (isNaN(birthDate.getTime())) {
        throw new Error('Fecha de nacimiento inválida en el CURP');
      }

      // Calculate age
      let age = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();

      // Adjust age if birthday hasn't occurred yet this year
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age--;
      }

      return age < 18;
    } catch (error) {
      throw new Error(`Error al validar edad: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  noAsteriskValidator(control: AbstractControl) {
    if (control.value && control.value.includes('*')) {
      return { hasAsterisk: true };
    }
    return null;
  }


  public obtenerPermisoDePagina(routeName: string): any | null {

    const permisos: any[] = this.obtenerSesionListaPermisosRolStorage();
    const rutaLimpia = routeName.replace(/^\/pages\//, '');
    return permisos.find(permiso => permiso.cRuta === rutaLimpia) || null;
  }

  integerRangeValidator(min: number, max: number): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      if (control.value === null || control.value === undefined || control.value === '') {
        return null; // No valida si el campo está vacío (usa Validators.required si es necesario)
      }

      const value = Number(control.value);

      // Condición 1: Verifica que el valor sea un número entero
      if (!Number.isInteger(value)) {
        return { integerOnly: true };
      }

      // Condición 2: Verifica que el valor esté dentro del rango
      if (value < min || value > max) {
        return {
          integerRange: {
            min: min,
            max: max,
            actual: value
          }
        };
      }

      return null; // La validación es exitosa
    };
  }

  integerValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      if (!control.value) {
        return null; // Si está vacío, otros validadores manejarán required
      }

      const value = control.value;
      // Verifica si es un número y si es entero
      if (isNaN(value) || !Number.isInteger(Number(value)) ) {
        return { 'notInteger': true };
      }

      return null;
    };
  }

  decimalValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      // Si el campo está vacío, no se valida (se puede añadir Validators.required)
      if (control.value === null || control.value === undefined || control.value === '') {
        return null;
      }

      // Expresión regular para validar hasta 2 decimales (p. ej., 123.45 o 123)
      // También maneja separadores con punto y coma
      const decimalRegex = /^(\d+(\.\d{1,2})?|\d+(,\d{1,2})?)$/;

      // Obtener el valor como cadena y reemplazar coma por punto
      const stringValue = String(control.value).replace(',', '.');

      // Validar el formato decimal con la expresión regular
      if (!decimalRegex.test(stringValue)) {
        return { invalidFormat: true };
      }

      return null; // La validación es exitosa
    };
  }
  
  decimalRangeValidator(min: number, max: number): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      // Si el campo está vacío, no se valida (se puede añadir Validators.required)
      if (control.value === null || control.value === undefined || control.value === '') {
        return null;
      }

      // Expresión regular para validar hasta 2 decimales (p. ej., 123.45 o 123)
      // También maneja separadores con punto y coma
      const decimalRegex = /^(\d+(\.\d{1,2})?|\d+(,\d{1,2})?)$/;

      // Obtener el valor como cadena y reemplazar coma por punto
      const stringValue = String(control.value).replace(',', '.');

      // Validar el formato decimal con la expresión regular
      if (!decimalRegex.test(stringValue)) {
        return { invalidFormat: true };
      }

      const value = parseFloat(stringValue);

      // Validar que el valor numérico esté dentro del rango
      if (isNaN(value) || value < min || value > max) {
        return {
          rangeDecimal: {
            min: min,
            max: max,
            actual: value
          }
        };
      }

      return null; // La validación es exitosa
    };
  }
}
