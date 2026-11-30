import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { environment } from 'src/environments/environment';
import { ProductorService } from 'src/app/Services/productor.service';
import { ProductorPadron } from './emparejador';

/** Mismo envoltorio de siempre: el error de negocio viaja en `status`, no en el codigo HTTP. */
interface RespuestaApi<T> {
  status: boolean;
  msg: string | null;
  value: T | null;
}

/**
 * Lo que el reparto necesita de la API. Ni un endpoint nuevo: los tres ya existian.
 *
 * Usa `environment.endpoint` y no ConfigService por consistencia con los dos servicios
 * hermanos de esta misma pantalla, `curp-lector.service.ts` e `ine-lector.service.ts`.
 * Mezclar las dos formas de resolver la URL base dentro de la misma seccion es peor que
 * seguir la que ya esta.
 */
@Injectable({ providedIn: 'root' })
export class IneRepartoService {
  /** Id de "Identificación Oficial" en REDABI_CatTipoDocumento. Respaldo si el catalogo falla. */
  private static readonly TIPO_IDENTIFICACION = 1;

  constructor(private http: HttpClient, private productorService: ProductorService) {}

  /**
   * Los productores ya dados de alta en la comunidad. Es el conjunto cerrado a repartir.
   *
   * Va por ProductorService y no por una URL propia a proposito: la ruta es `Productor/`
   * en singular —el controlador es `ProductorController`— y escribirla otra vez aqui ya
   * costo un 404 que la pantalla mostraba como "no se pudo cargar el padron". Con el
   * servicio que ya existe, ese error no se puede repetir.
   */
  padron(iCveComunidad: number): Observable<ProductorPadron[]> {
    return this.productorService.lista(undefined, iCveComunidad).pipe(
      map((r: any) => {
        if (!r.status || !r.value) return [];
        return (r.value as any[])
          .filter((p) => p && p.cCURP)
          .map((p) => ({
            iCveProductor: Number(p.iCveProductor),
            cCURP: String(p.cCURP).trim(),
            cNombre: String(p.cNombre ?? '').trim(),
            cPrimerApellido: String(p.cPrimerApellido ?? '').trim(),
            cSegundoApellido: p.cSegundoApellido ? String(p.cSegundoApellido).trim() : null,
          }));
      })
    );
  }

  /**
   * Si el expediente del productor ya trae una identificacion oficial vigente.
   *
   * El SP ya filtra bActivo = 1, asi que lo que vuelve son documentos vivos. Un fallo de
   * red devuelve false y NO bloquea: dejar el lote entero en revision porque una consulta
   * accesoria no respondio seria peor que el problema que evita.
   */
  tieneIdentificacion(iCveProductor: number): Observable<boolean> {
    const url = `${environment.endpoint}Documentos/ListarDocumentosProductor/${iCveProductor}`;

    return this.http.get<RespuestaApi<any[]>>(url).pipe(
      map((r) =>
        !!r.status &&
        !!r.value &&
        r.value.some(
          (d) => Number(d.iCveTipoDocumento) === IneRepartoService.TIPO_IDENTIFICACION
        )
      ),
      catchError(() => of(false))
    );
  }

  /**
   * Id del tipo "Identificación Oficial". Se resuelve contra el catalogo en vez de fijar el
   * 1 en el codigo, igual que hace curp-lector con el tipo CURP: la descripcion se puede
   * reescribir, pero el id es la llave y no cambia.
   */
  idTipoIdentificacion(): Observable<number> {
    const url = `${environment.endpoint}Documentos/ListarTiposDocumento`;

    return this.http.get<RespuestaApi<any[]>>(url).pipe(
      map((r) => {
        const tipos = r.status && r.value ? r.value : [];
        const tipo = tipos.find(
          (t) =>
            (t.cAbreviatura && String(t.cAbreviatura).toUpperCase().includes('IDENTIFICACION')) ||
            (t.cDescTipoDocumento &&
              String(t.cDescTipoDocumento).toUpperCase().includes('IDENTIFICACIÓN OFICIAL'))
        );
        return tipo && tipo.iCveTipoDocumento
          ? Number(tipo.iCveTipoDocumento)
          : IneRepartoService.TIPO_IDENTIFICACION;
      }),
      catchError(() => of(IneRepartoService.TIPO_IDENTIFICACION))
    );
  }

  /**
   * Archiva el PDF en el expediente del productor. El backend lo renombra a
   * {curp}_03_Identificacion.pdf y lo cuelga de la carpeta de Drive que le toca.
   */
  subirIdentificacion(
    archivo: File,
    iCveProductor: number,
    curp: string,
    iCveUsuarioRegistro: number,
    iCveTipoDocumento: number
  ): Observable<RespuestaApi<any>> {
    const cuerpo = new FormData();
    cuerpo.append('file', archivo, archivo.name);
    cuerpo.append('iCveProductor', String(iCveProductor));
    cuerpo.append('curp', curp);
    cuerpo.append('iCveTipoDocumento', String(iCveTipoDocumento));
    cuerpo.append('iCveUsuarioRegistro', String(iCveUsuarioRegistro));

    return this.http.post<RespuestaApi<any>>(
      `${environment.endpoint}Documentos/SubirDocumento`,
      cuerpo
    );
  }
}
