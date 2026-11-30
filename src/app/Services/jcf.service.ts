import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import { ResponseApi } from '../Interfaces/response-api';

/**
 * El piloto de JCF solo opera en estas entidades. Ofrecer las 32
 * en los filtros lleva a elegir un estado sin datos y leer los ceros como falla.
 */
const ESTADOS_PILOTO: string[] = [
  'OAXACA', 'CHIAPAS', 'GUERRERO', 'CAMPECHE',
  'TABASCO', 'ESTADO DE MÉXICO', 'ESTADO DE MEXICO',
  'YUCATÁN', 'YUCATAN', 'QUINTANA ROO'
];

const httpOption = {
  headers: new HttpHeaders({
    'Content-Type': 'application/json',
  }),
};

@Injectable({
  providedIn: 'root'
})
export class JcfService {

  private urlApi: string = environment.endpoint + 'Jcf/';

  constructor(private http: HttpClient) {}

  listarCargasAnteriores(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}ListarCargasAnteriores`,
      httpOption
    );
  }

  obtenerCatalogoEstados(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}CatalogoEstados`,
      httpOption
    ).pipe(
      map((res) => {
        if (!res.status || !res.value) { return res; }
        const lista = (res.value as any[]).filter((e) => {
          const nombre = (e.cNombreEstado || '').trim().toUpperCase();
          return ESTADOS_PILOTO.some((p) => nombre.includes(p) || p.includes(nombre));
        });
        return { ...res, value: lista };
      })
    );
  }

  procesarCarga(request: FormData): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}ProcesarCarga`,
      request
    );
  }

  listarExcepciones(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}ListarExcepciones`,
      httpOption
    );
  }

  resolverExcepcion(id: number, aprobada: boolean): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(
      `${this.urlApi}ResolverExcepcion?id=${id}&aprobada=${aprobada}`,
      {},
      httpOption
    );
  }

  obtenerTableroNacional(iCveEstado?: number, iCveMunicipio?: number): Observable<ResponseApi> {
    const params: string[] = [];
    if (iCveEstado)    params.push(`iCveEstado=${iCveEstado}`);
    if (iCveMunicipio) params.push(`iCveMunicipio=${iCveMunicipio}`);
    const query = params.length ? `?${params.join('&')}` : '';
    return this.http.get<ResponseApi>(
      `${this.urlApi}TableroNacional${query}`,
      httpOption
    );
  }

  obtenerTableroEnlace(entidadId: number = 1): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}TableroEnlace?entidadId=${entidadId}`,
      httpOption
    );
  }

  obtenerPadronTutores(tecnicoId?: number): Observable<ResponseApi> {
    const query = tecnicoId ? `?tecnicoId=${tecnicoId}` : '';
    return this.http.get<ResponseApi>(
      `${this.urlApi}PadronTutores${query}`,
      httpOption
    );
  }

  obtenerPadronPlanes(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}PadronPlanes`,
      httpOption
    );
  }

  crearTutor(tutor: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}CrearTutor`,
      tutor,
      httpOption
    );
  }

  crearPlan(plan: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}CrearPlan`,
      plan,
      httpOption
    );
  }

  obtenerPadronTecnico(tecnicoId?: number): Observable<ResponseApi> {
    const query = tecnicoId ? `?tecnicoId=${tecnicoId}` : '';
    return this.http.get<ResponseApi>(
      `${this.urlApi}PadronTecnico${query}`,
      httpOption
    );
  }

  // Solo la encargada tiene el rol para pedir esto; el back responde 403 a cualquier
  // otro. Separado de PadronTecnico para que nadie mas pague el calculo geografico.
  obtenerDistanciaResidencia(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}DistanciaResidencia`,
      httpOption
    );
  }

  /**
   * Multipart y sin httpOption: puede llevar el PDF de evidencia, y con Content-Type
   * fijo en JSON el navegador no pone el boundary del formulario.
   */
  solicitarBaja(request: FormData): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}SolicitarBaja`,
      request
    );
  }

  /** El PDF se abre con el mismo endpoint que sirve los documentos del expediente. */
  urlEvidenciaBaja(solicitud: any): string {
    const nombre: string = encodeURIComponent(solicitud?.cNombreArchivoEvidencia || 'evidencia.pdf');
    return `${environment.endpoint}Documentos/DescargarDocumento/${solicitud?.cFileIdEvidencia}/${nombre}`;
  }

  /** Las 23 causales del catálogo. Antes vivían hardcodeadas en el modal. */
  catalogoMotivoBaja(soloActivos: boolean = true): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}CatalogoMotivoBaja?soloActivos=${soloActivos}`,
      httpOption
    );
  }

  /** Solo la encargada (rol JCF_EncargadaApB); a cualquier otro el back responde 403. */
  crearMotivoBaja(motivo: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}CrearMotivoBaja`,
      motivo,
      httpOption
    );
  }

  /** Quitar un motivo es mandarlo con bActivo = false: nunca se borra. */
  editarMotivoBaja(id: number, motivo: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(
      `${this.urlApi}EditarMotivoBaja/${id}`,
      motivo,
      httpOption
    );
  }

  /**
   * Cola de solicitudes. Sin filtros devuelve el país entero, que es lo que ve la
   * encargada; el enlace estatal manda su estadoId y el técnico su tecnicoId.
   */
  listarSolicitudesBaja(tecnicoId?: number, estadoId?: number, estatus?: string): Observable<ResponseApi> {
    const partes: string[] = [];
    if (tecnicoId) { partes.push(`tecnicoId=${tecnicoId}`); }
    if (estadoId)  { partes.push(`estadoId=${estadoId}`); }
    if (estatus)   { partes.push(`estatus=${encodeURIComponent(estatus)}`); }
    const query = partes.length ? `?${partes.join('&')}` : '';
    return this.http.get<ResponseApi>(
      `${this.urlApi}ListarSolicitudesBaja${query}`,
      httpOption
    );
  }

  /**
   * Verifica, devuelve o tramita una solicitud. Va en el cuerpo: la nota es texto
   * libre y en la query un & la cortaba a la mitad.
   */
  dictaminarBaja(dictamen: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(
      `${this.urlApi}DictaminarBaja`,
      dictamen,
      httpOption
    );
  }

  /** Bajas ya confirmadas por la reconciliación, solicitadas y externas. */
  padronBajas(estadoId?: number, tecnicoId?: number, desde?: string, hasta?: string): Observable<ResponseApi> {
    const partes: string[] = [];
    if (estadoId)  { partes.push(`estadoId=${estadoId}`); }
    if (tecnicoId) { partes.push(`tecnicoId=${tecnicoId}`); }
    if (desde)     { partes.push(`desde=${desde}`); }
    if (hasta)     { partes.push(`hasta=${hasta}`); }
    const query = partes.length ? `?${partes.join('&')}` : '';
    return this.http.get<ResponseApi>(
      `${this.urlApi}PadronBajas${query}`,
      httpOption
    );
  }

  /** Pendientes del técnico: devoluciones, altas sin dictaminar y bajas confirmadas. */
  novedadesTecnico(tecnicoId: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}NovedadesTecnico?tecnicoId=${tecnicoId}`,
      httpOption
    );
  }

  /**
   * Ejecuta el SP sp_reconciliar_corte_padron para el corte actual.
   * Detecta bajas, aplica memoria de correcciones, y puebla el buzón de excepciones.
   *
   * Sin iCveEstado corre nacional, que es lo que hace falta cuando el borrador trae
   * jóvenes y tutores pero no planes: esos dos archivos no traen entidad.
   */
  reconciliarCortePadron(usuarioId: number, iCveEstado?: number, confirmarCierre: boolean = false, fechaCorte?: string): Observable<ResponseApi> {
    const entidad = iCveEstado && iCveEstado > 0 ? `&iCveEstado=${iCveEstado}` : '';
    // La fecha del padrón que se cierra, en ISO. Sólo se guarda al confirmar el corte;
    // el backend la ignora si no la entiende.
    const corte = fechaCorte ? `&fechaCorte=${fechaCorte}` : '';
    return this.http.post<ResponseApi>(
      `${this.urlApi}ReconciliarCortePadron?usuarioId=${usuarioId}${entidad}&confirmarCierre=${confirmarCierre}${corte}`,
      {},
      httpOption
    );
  }

  /**
   * Registra una corrección manual con vigencia de 30 días y actualiza el maestro.
   */
  registrarCorreccionManual(curp: string, tutorId?: number, planId?: number, tecnicoId?: number, motivo?: string): Observable<ResponseApi> {
    let params = `curp=${encodeURIComponent(curp)}`;
    if (tutorId)    params += `&tutorId=${tutorId}`;
    if (planId)     params += `&planId=${planId}`;
    if (tecnicoId)  params += `&tecnicoId=${tecnicoId}`;
    if (motivo)     params += `&motivo=${encodeURIComponent(motivo)}`;
    return this.http.post<ResponseApi>(
      `${this.urlApi}RegistrarCorreccionManual?${params}`,
      {},
      httpOption
    );
  }

  /**
   * Técnico acepta o rechaza una asignación de aprendiz.
   * Si rechaza, debe proveer motivoRechazo.
   *
   * PUT, no POST: el endpoint cambió de verbo en el backend y con POST responde 405,
   * así que "Es mío" y "No es mío" fallaban en silencio.
   */
  dictaminarAsignacionTecnico(aprendizId: number, aceptado: boolean, motivoRechazo?: string): Observable<ResponseApi> {
    let params = `aprendizId=${aprendizId}&aceptado=${aceptado}`;
    if (motivoRechazo) params += `&motivoRechazo=${encodeURIComponent(motivoRechazo)}`;
    return this.http.put<ResponseApi>(
      `${this.urlApi}DictaminarAsignacionTecnico?${params}`,
      {},
      httpOption
    );
  }

  crearAprendizManual(dto: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}CrearAprendizManual`,
      dto,
      httpOption
    );
  }

  procesarBajasMasivas(dto: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}ProcesarBajasMasivas`,
      dto,
      httpOption
    );
  }

  revocarCorreccionManual(curp: string): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}RevocarCorreccionManual?curp=${encodeURIComponent(curp)}`,
      {},
      httpOption
    );
  }

  actualizarTutor(tutor: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(
      `${this.urlApi}ActualizarTutor`,
      tutor,
      httpOption
    );
  }

  eliminarTutor(id: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(
      `${this.urlApi}EliminarTutor/${id}`,
      httpOption
    );
  }

  actualizarPlan(plan: any): Observable<ResponseApi> {
    return this.http.put<ResponseApi>(
      `${this.urlApi}ActualizarPlan`,
      plan,
      httpOption
    );
  }

  eliminarPlan(id: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(
      `${this.urlApi}EliminarPlan/${id}`,
      httpOption
    );
  }

  eliminarAprendiz(id: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(
      `${this.urlApi}EliminarAprendiz/${id}`,
      httpOption
    );
  }

  obtenerSnapshotsOficiales(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}SnapshotsOficiales`,
      httpOption
    );
  }

  obtenerDetalleSnapshot(id: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}DetalleSnapshot/${id}`,
      httpOption
    );
  }

  limpiarBorradorStaging(): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}LimpiarBorradorStaging`,
      {},
      httpOption
    );
  }

  eliminarSnapshot(id: number): Observable<ResponseApi> {
    return this.http.delete<ResponseApi>(
      `${this.urlApi}EliminarSnapshot/${id}`,
      httpOption
    );
  }

  restaurarSnapshot(id: number): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}RestaurarSnapshot?id=${id}`,
      {},
      httpOption
    );
  }

  /**
   * Expediente Anexo B del aprendiz. Siempre responde con el DTO aunque todavía no
   * exista el expediente: los capturables llegan en null y los derivados (identidad,
   * contacto, sede de la comunidad asignada, sexo) vienen llenos desde el backend.
   */
  obtenerAnexoB(aprendizId: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}AnexoB/${aprendizId}`,
      httpOption
    );
  }

  /** Guarda el expediente y devuelve en `value` el porcentaje de avance recalculado. */
  guardarAnexoB(dto: any): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.urlApi}GuardarAnexoB`,
      dto,
      httpOption
    );
  }

  /** Asigna la comunidad donde el joven presta su servicio, o la quita con null. */
  asignarComunidad(aprendizId: number, iCveComunidad: number | null): Observable<ResponseApi> {
    const comunidad = iCveComunidad === null ? '' : `&iCveComunidad=${iCveComunidad}`;
    return this.http.put<ResponseApi>(
      `${this.urlApi}AsignarComunidad?aprendizId=${aprendizId}${comunidad}`,
      {},
      httpOption
    );
  }

  obtenerComunidadesDelTecnico(tecnicoId: number): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}ComunidadesDelTecnico?tecnicoId=${tecnicoId}`,
      httpOption
    );
  }

  /**
   * Catálogo de grado académico con `bRequiereUniversidad`. La marca decide si el Anexo B
   * pide carrera y universidad, y si esos campos entran al avance. Se lee de aquí y no de
   * una lista fija en el código para que el front y el backend apliquen la misma regla.
   */
  obtenerCatalogoGradoAcademico(): Observable<ResponseApi> {
    return this.http.get<ResponseApi>(
      `${this.urlApi}CatalogoGradoAcademico`,
      httpOption
    );
  }
}

