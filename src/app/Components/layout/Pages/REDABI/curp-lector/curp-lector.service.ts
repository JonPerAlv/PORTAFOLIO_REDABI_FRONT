import { Injectable } from '@angular/core';
import { HttpClient, HttpEvent, HttpEventType } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { environment } from 'src/environments/environment';
import {
  CamposCurp,
  ConfiguracionModulo,
  CurpLecturaResultado,
  RespuestaApi,
  Verificacion,
} from './curp-lectura.models';

export interface ProgresoAnalisis {
  fase: 'subiendo' | 'procesando' | 'listo';
  porcentaje: number;
  estimado: boolean;
  resultado?: CurpLecturaResultado;
}

@Injectable({ providedIn: 'root' })
export class CurpLectorService {
  private readonly urlApi = environment.endpoint + 'CurpLectura/';

  constructor(private http: HttpClient) {}

  /** Umbrales del backend, para no duplicarlos en TypeScript y que se desincronicen. */
  configuracion(): Observable<ConfiguracionModulo> {
    return this.http
      .get<RespuestaApi<ConfiguracionModulo>>(`${this.urlApi}Configuracion`)
      .pipe(map((r) => this.desenvolver(r)));
  }

  /**
   * Sube el PDF y emite el progreso hasta el resultado.
   *
   * El backend siempre responde 200 con {status,msg,value}: el error de negocio viaja
   * en `status`, no en el codigo HTTP. Eso es la convencion de REDABI, no un descuido.
   */
  analizar(archivo: File): Observable<ProgresoAnalisis> {
    const cuerpo = new FormData();
    cuerpo.append('archivo', archivo, archivo.name);

    return this.http
      .post<RespuestaApi<CurpLecturaResultado>>(`${this.urlApi}Analizar`, cuerpo, {
        reportProgress: true,
        observe: 'events',
      })
      .pipe(map((evento) => this.aProgreso(evento)));
  }

  /**
   * Recalcula las 9 verificaciones tras una correccion manual, sin reprocesar el PDF.
   * Evita duplicar la logica de validacion en el frontend.
   */
  revalidar(campos: CamposCurp): Observable<Verificacion[]> {
    return this.http
      .post<RespuestaApi<Verificacion[]>>(`${this.urlApi}Revalidar`, campos)
      .pipe(map((r) => this.desenvolver(r)));
  }

  /**
   * Obtiene los tipos de documentos configurados para identificar la clave de CURP.
   */
  obtenerTiposDocumento(): Observable<any[]> {
    const urlTipos = environment.endpoint + 'Documentos/ListarTiposDocumento';
    return this.http.get<any>(urlTipos).pipe(
      map((resp) => (resp && resp.status ? resp.value || [] : []))
    );
  }

  /**
   * Sube la constancia de CURP en PDF como documento del productor recien creado.
   */
  subirDocumentoProductor(
    archivo: File,
    iCveProductor: number,
    curp: string,
    iCveUsuarioRegistro: number,
    iCveTipoDocumento: number = 2
  ): Observable<any> {
    const cuerpo = new FormData();
    cuerpo.append('file', archivo, archivo.name);
    cuerpo.append('iCveProductor', iCveProductor.toString());
    cuerpo.append('curp', curp);
    cuerpo.append('iCveTipoDocumento', iCveTipoDocumento.toString());
    cuerpo.append('iCveUsuarioRegistro', iCveUsuarioRegistro.toString());

    const urlDocumentos = environment.endpoint + 'Documentos/SubirDocumento';
    return this.http.post<any>(urlDocumentos, cuerpo);
  }

  // -------------------------------------------------------------------------------
  private aProgreso(evento: HttpEvent<RespuestaApi<CurpLecturaResultado>>): ProgresoAnalisis {
    switch (evento.type) {
      case HttpEventType.UploadProgress: {
        // Porcentaje real de subida. Se mapea a la primera mitad de la barra.
        const total = evento.total ?? 0;
        const subido = total > 0 ? Math.round((evento.loaded / total) * 100) : 0;
        return { fase: 'subiendo', porcentaje: Math.round(subido / 2), estimado: false };
      }

      case HttpEventType.Response: {
        const cuerpo = evento.body;
        if (!cuerpo) throw new Error('El servidor no devolvió contenido.');

        return { fase: 'listo', porcentaje: 100, estimado: false, resultado: this.desenvolver(cuerpo) };
      }

      default:
        // Subida terminada, servidor trabajando. A partir de aqui la vista avanza la
        // barra por tiempo estimado: el servidor no informa de su progreso.
        return { fase: 'procesando', porcentaje: 50, estimado: true };
    }
  }

  /** Convierte el envoltorio {status,msg,value} en valor o excepcion. */
  private desenvolver<T>(respuesta: RespuestaApi<T>): T {
    if (!respuesta.status || respuesta.value === null || respuesta.value === undefined) {
      const error = new Error(respuesta.msg ?? 'La operación no se pudo completar.');
      (error as Error & { codigo?: string }).codigo = respuesta.codigo ?? undefined;
      throw error;
    }
    return respuesta.value;
  }
}
