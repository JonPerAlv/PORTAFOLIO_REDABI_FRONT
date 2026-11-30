import { Injectable } from '@angular/core';
import { HttpClient, HttpEvent, HttpEventType } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { environment } from 'src/environments/environment';
import {
  ConfiguracionModuloIne,
  IneLecturaResultado,
  RespuestaApi,
} from './ine-lectura.models';

export interface ProgresoAnalisisIne {
  fase: 'subiendo' | 'procesando' | 'listo';
  porcentaje: number;
  estimado: boolean;
  resultado?: IneLecturaResultado;
}

@Injectable({ providedIn: 'root' })
export class IneLectorService {
  private readonly urlApi = environment.endpoint + 'IneLectura/';

  constructor(private http: HttpClient) {}

  /** Umbrales del backend, para no duplicarlos en TypeScript y que se desincronicen. */
  configuracion(): Observable<ConfiguracionModuloIne> {
    return this.http
      .get<RespuestaApi<ConfiguracionModuloIne>>(`${this.urlApi}Configuracion`)
      .pipe(map((r) => this.desenvolver(r)));
  }

  /**
   * Sube el PDF del REVERSO de la credencial y emite el progreso hasta el resultado.
   *
   * El campo del formulario se llama 'file' y no 'archivo': asi lo declara
   * IneLecturaController.Analizar([FromForm] IFormFile file). Con otro nombre el binding
   * deja el parametro en null y la respuesta es "No se ha proporcionado ningún archivo",
   * que no se parece en nada a la causa real.
   *
   * El backend siempre responde 200 con {status,msg,value}: el error de negocio viaja en
   * `status`, no en el codigo HTTP. Es la convencion de REDABI, no un descuido.
   */
  analizar(archivo: File): Observable<ProgresoAnalisisIne> {
    const cuerpo = new FormData();
    cuerpo.append('file', archivo, archivo.name);

    return this.http
      .post<RespuestaApi<IneLecturaResultado>>(`${this.urlApi}Analizar`, cuerpo, {
        reportProgress: true,
        observe: 'events',
      })
      .pipe(map((evento) => this.aProgreso(evento)));
  }

  // -------------------------------------------------------------------------------
  private aProgreso(evento: HttpEvent<RespuestaApi<IneLecturaResultado>>): ProgresoAnalisisIne {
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

        return {
          fase: 'listo',
          porcentaje: 100,
          estimado: false,
          resultado: this.desenvolver(cuerpo),
        };
      }

      default:
        // Subida terminada, servidor trabajando. A partir de aqui la vista avanza la barra
        // por tiempo estimado: el servidor no informa de su progreso.
        return { fase: 'procesando', porcentaje: 50, estimado: true };
    }
  }

  /** Convierte el envoltorio {status,msg,value} en valor o excepcion. */
  private desenvolver<T>(respuesta: RespuestaApi<T>): T {
    if (!respuesta.status || respuesta.value === null || respuesta.value === undefined) {
      throw new Error(respuesta.msg ?? 'La operación no se pudo completar.');
    }
    return respuesta.value;
  }
}
