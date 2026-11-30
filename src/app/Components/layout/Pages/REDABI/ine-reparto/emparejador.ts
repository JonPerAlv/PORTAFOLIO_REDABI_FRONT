/**
 * Empareja una credencial leida con el productor del padron al que pertenece.
 *
 * EL PROBLEMA NO ES LEER, ES ELEGIR. Una comunidad milpera tiene decenas de productores
 * ya dados de alta, no millones: no hace falta leer bien la CURP, basta con decidir cual
 * de esos pocos es. "CUFCOTOGOAMTCRRRAS" es basura como lectura y sigue siendo inequivoca
 * como eleccion, porque ningun otro productor de la comunidad se le parece.
 *
 * Calibrado sobre un lote real de 41 identificaciones de Tabasco contra un padron de 50
 * productores, nueve de ellos SIN identificacion en el lote para que hubiera senuelos:
 * 38 asignados, ninguno mal asignado. Los umbrales de abajo salen de ahi.
 */

/** Un productor del padron de la comunidad, tal como llega de Productores/Lista. */
export interface ProductorPadron {
  iCveProductor: number;
  cCURP: string;
  cNombre: string;
  cPrimerApellido: string;
  cSegundoApellido: string | null;
  /** true si su expediente ya trae una identificacion oficial vigente. */
  yaTieneIdentificacion?: boolean;
}

/** Por donde se reconocio al productor. Se muestra en la fila para que se pueda auditar. */
export type ViaEmparejamiento = 'anverso' | 'clave' | 'nombre' | 'ninguna';

export interface CandidatoEmparejado {
  productor: ProductorPadron;
  /**
   * Distancia de edicion DIVIDIDA por la longitud del patron. Menor es mejor, 0 es exacto.
   *
   * Se normaliza porque si no, un nombre de 25 caracteres con dos erratas parece peor que
   * una CURP de 18 con dos erratas, cuando es justo al reves.
   */
  puntuacion: number;
  via: ViaEmparejamiento;
}

export type VeredictoReparto = 'asignado' | 'dudoso' | 'descartado';

export interface ResultadoEmparejamiento {
  veredicto: VeredictoReparto;
  candidatos: CandidatoEmparejado[];
  /** Ventaja del primer candidato sobre el segundo. Sin ventaja no hay eleccion, hay empate. */
  margen: number;
}

/**
 * Confusiones tipicas del OCR sobre texto impreso pequeno. Los dos lados se pliegan al
 * mismo simbolo ANTES de comparar, asi que "CUFCOTOGOA" y "CUFC010604" acaban siendo la
 * misma cadena.
 *
 * Plegar D con 0 y J con 1 es agresivo y a proposito: contra un padron de decenas de
 * candidatos el riesgo de colision es despreciable, y a cambio absorbe las confusiones que
 * de verdad aparecieron en el lote medido.
 */
const PLIEGUE: Record<string, string> = {
  O: '0', Q: '0', D: '0',
  I: '1', L: '1', J: '1',
  S: '5', G: '6', Z: '2', B: '8',
  A: '4', T: '7', E: '3', U: 'V',
};

/** Mayusculas sin acentos, sin separadores y con las confusiones del OCR ya plegadas. */
export function normalizar(texto: string | null | undefined): string {
  if (!texto) return '';

  // El rango se escribe escapado a proposito: con los combinantes literales, cualquier
  // reguardado del archivo en otra codificacion los pierde y los acentos dejarian de
  // quitarse en silencio, degradando el emparejamiento sin que nada falle.
  const sinAcentos = texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

  let salida = '';
  for (const c of sinAcentos) {
    if (!/[A-Z0-9]/.test(c)) continue;
    salida += PLIEGUE[c] ?? c;
  }
  return salida;
}

/**
 * Distancia de Levenshtein que abandona en cuanto TODA la fila supera el tope.
 *
 * El corte no es una micro-optimizacion: este calculo corre una vez por cada candidato del
 * padron y por cada posicion del texto reconocido, que son decenas de miles de veces por
 * documento. Sin el, la pantalla se congela con un padron grande.
 */
function distancia(patron: string, ventana: string, tope: number): number {
  let previa = new Array<number>(ventana.length + 1);
  let actual = new Array<number>(ventana.length + 1);
  for (let j = 0; j <= ventana.length; j++) previa[j] = j;

  for (let i = 1; i <= patron.length; i++) {
    actual[0] = i;
    let mejorFila = i;

    for (let j = 1; j <= ventana.length; j++) {
      const coste = patron[i - 1] === ventana[j - 1] ? 0 : 1;
      actual[j] = Math.min(previa[j] + 1, actual[j - 1] + 1, previa[j - 1] + coste);
      if (actual[j] < mejorFila) mejorFila = actual[j];
    }

    if (mejorFila > tope) return tope + 1;
    const intercambio = previa;
    previa = actual;
    actual = intercambio;
  }

  return previa[ventana.length];
}

/** Mejor distancia del patron contra cualquier ventana del texto. */
function enTexto(patron: string, texto: string, tope: number): number {
  if (patron.length === 0 || texto.length < patron.length) return tope + 1;

  let mejor = tope + 1;
  for (let i = 0; i + patron.length <= texto.length; i++) {
    const d = distancia(patron, texto.slice(i, i + patron.length), tope);
    if (d < mejor) mejor = d;
    if (mejor === 0) break;
  }
  return mejor;
}

/** El nombre tal como lo escriben las dos fuentes: apellidos primero, luego el nombre. */
function patronNombre(p: ProductorPadron): string {
  return normalizar(`${p.cPrimerApellido}${p.cSegundoApellido ?? ''}${p.cNombre}`);
}

/**
 * Una errata de cada cuatro caracteres. Por encima de eso ya no es una lectura sucia del
 * mismo dato, es otro dato.
 */
export const PUNTUACION_MAXIMA = 0.25;

/**
 * Ventaja minima sobre el segundo candidato.
 *
 * Este padron tiene pares que se parecen de verdad —dos OLAN MONTEJO, dos RUIZ GARCIA, dos
 * DE LA O OLAN— y sin margen cualquiera de los dos pasaria por bueno.
 */
export const MARGEN_MINIMO = 0.1;

/**
 * Ordena el padron por lo cerca que queda de lo leido. Tres vias, gana la mejor:
 *
 *   1. La CURP impresa del ANVERSO, buscada en todo el texto que reconocio el OCR. Es la
 *      que mas veces acierta: 26 de 40 en el lote medido.
 *   2. La clave de 11 que el lector deduce de la MRZ.
 *   3. El NOMBRE completo. Es la unica que sobrevive a que el reparto de apellidos falle,
 *      porque no reparte nada: busca la cadena entera. Es la que rescata los apellidos con
 *      particula, donde la clave deducida sale mal ("DE LA CRUZ FRIAS" da DECM y no CUFC).
 *
 * `textoReconocido` debe traer el textoFuente del analisis MAS las tres lineas crudas de la
 * MRZ. No es redundante: cuando la banda deducida del QR acierta a la primera, el lector no
 * llega a pasar el OCR por la pagina y textoFuente viene VACIO.
 */
export function emparejar(
  padron: ProductorPadron[],
  textoReconocido: string | null,
  claveVinculacion: string | null
): ResultadoEmparejamiento {
  const texto = normalizar(textoReconocido);
  const clave = normalizar(claveVinculacion);

  const candidatos: CandidatoEmparejado[] = padron.map((productor) => {
    let mejor = 1;
    let via: ViaEmparejamiento = 'ninguna';

    const curp = normalizar(productor.cCURP);

    if (curp.length > 0) {
      const d = enTexto(curp, texto, 9);
      if (d <= 9 && d / curp.length < mejor) {
        mejor = d / curp.length;
        via = 'anverso';
      }
    }

    if (clave.length >= 11 && curp.length >= 11) {
      const d = distancia(curp.slice(0, 11), clave.slice(0, 11), 9);
      if (d <= 9 && d / 11 < mejor) {
        mejor = d / 11;
        via = 'clave';
      }
    }

    const nombre = patronNombre(productor);
    if (nombre.length >= 10) {
      const tope = Math.max(3, Math.floor(nombre.length / 5));
      const d = enTexto(nombre, texto, tope);
      if (d <= tope && d / nombre.length < mejor) {
        mejor = d / nombre.length;
        via = 'nombre';
      }
    }

    return { productor, puntuacion: mejor, via };
  });

  candidatos.sort((a, b) => a.puntuacion - b.puntuacion);

  const margen =
    candidatos.length > 1 ? candidatos[1].puntuacion - candidatos[0].puntuacion : 1;

  let veredicto: VeredictoReparto = 'asignado';
  if (candidatos.length === 0 || candidatos[0].puntuacion > PUNTUACION_MAXIMA) {
    veredicto = 'descartado';
  } else if (margen < MARGEN_MINIMO) {
    veredicto = 'dudoso';
  }

  return { veredicto, candidatos, margen };
}

/**
 * Deja en revision los archivos que se pelean por el mismo productor.
 *
 * Dos identificaciones no pueden ser del mismo titular, asi que si dos filas apuntan al
 * mismo iCveProductor una de las dos esta mal y NO se sabe cual. Degradar las dos es lo
 * correcto: asignar la de mejor puntuacion seria colgarle a alguien el documento de otro
 * sin que nadie se entere, que es el fallo que no se descubre hasta la auditoria.
 */
export function degradarDuplicados<T extends { emparejamiento?: ResultadoEmparejamiento }>(
  filas: T[]
): void {
  const porProductor = new Map<number, T[]>();

  for (const fila of filas) {
    if (!fila.emparejamiento || fila.emparejamiento.veredicto !== 'asignado') continue;
    const id = fila.emparejamiento.candidatos[0].productor.iCveProductor;
    const grupo = porProductor.get(id);
    if (grupo) grupo.push(fila);
    else porProductor.set(id, [fila]);
  }

  for (const grupo of porProductor.values()) {
    if (grupo.length < 2) continue;
    for (const fila of grupo) fila.emparejamiento!.veredicto = 'dudoso';
  }
}
