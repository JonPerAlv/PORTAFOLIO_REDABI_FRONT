/**
 * Espejo en TypeScript de los DTOs del lector de credencial INE (Redabi.Curp).
 *
 * Los enums viajan como TEXTO. La API no registra JsonStringEnumConverter global, asi que
 * el modulo lo fuerza con [JsonConverter] en sus propios tipos: por eso aqui se tipan como
 * uniones de cadenas y se comparan con ===. Ver el apartado del lector de INE en API.md.
 *
 * Nota de estilo: igual que en curp-lectura.models.ts, aqui NO se usan los prefijos
 * hungaros del resto de REDABI. El modulo es autocontenido y sus DTOs son propios; el
 * mapeo a las entidades de dominio se hace al integrar.
 */

export type OrigenDato =
  | 'Ninguno'
  | 'Qr'
  | 'TextoNativo'
  | 'Ocr'
  | 'CorreccionManual'
  | 'DeducidoDeCurp';

export type EstadoLectura = 'Valido' | 'ErrorClaro' | 'RequiereRevision';

export type ResultadoVerificacion = 'Pasa' | 'Falla' | 'NoEvaluable';

export type CodigoVerificacionIne =
  | 'EstructuraMrz'
  | 'DigitoDocumento'
  | 'DigitoNacimiento'
  | 'DigitoVencimiento'
  | 'DigitoCompuesto'
  | 'NumeroCoincideQr'
  | 'VigenciaVigente'
  | 'PaisEmisor';

export interface CampoIne {
  valor: string | null;
  /** 0.0 - 1.0 */
  confianza: number;
  origen: OrigenDato;
  /** Lo que se leyo antes de normalizar. Util cuando el valor salio null. */
  textoCrudo: string | null;
  tieneValor: boolean;
}

export interface CamposIne {
  /** Los 13 digitos que identifican la credencial. Es el dato que se pide. */
  numero: CampoIne;
  /** Codigo de identificacion de la credencial, 9 digitos. */
  cic: CampoIne;
  nombres: CampoIne;
  apellidoPaterno: CampoIne;
  apellidoMaterno: CampoIne;
  /** ISO yyyy-MM-dd. Puede venir DEDUCIDA: ver esVencimientoDeducido(). */
  fechaVencimiento: CampoIne;
  /** ISO yyyy-MM-dd */
  fechaNacimiento: CampoIne;
  /** 'H' o 'M', tal como lo imprime el INE. */
  sexo: CampoIne;
  /** ISO yyyy-MM-dd. Solo la da el QR. */
  fechaEmision: CampoIne;
  folio: CampoIne;
  /** Prefijo de 11 caracteres de la CURP, para localizar al productor. Null sin MRZ. */
  claveVinculacion: CampoIne;
  /** CURP completa de 18 caracteres extraída del anverso o deducida. */
  curp?: CampoIne;
}

export interface VerificacionIne {
  codigo: CodigoVerificacionIne;
  resultado: ResultadoVerificacion;
  detalle: string | null;
}

export interface CorreccionChecksum {
  corregidoAutomaticamente: boolean;
  original: string | null;
  candidatos: string[];
}

/** Desglose posicional de la MRZ, tal como se leyo. Null cuando solo hubo QR. */
export interface MrzTd1Desglose {
  linea1: string;
  linea2: string;
  linea3: string;
  numeroIdentificacion: string | null;
  fechaVencimiento: string | null;
  fechaNacimiento: string | null;
  todoValido: boolean;
}

export interface CredencialLeida {
  estado: EstadoLectura;
  confianzaGlobal: number;
  campos: CamposIne;
  verificaciones: VerificacionIne[];
  mrz: MrzTd1Desglose | null;
  correccion: CorreccionChecksum | null;
  /** Pagina del PDF, 1-indexada, donde se encontro esta credencial. */
  pagina: number;
  advertencias: string[];
}

/**
 * Resultado de analizar un archivo.
 *
 * `credenciales` es una LISTA porque el mismo PDF puede traer las dos caras o dos
 * credenciales. La lista VACIA es un resultado legitimo, no un error: significa que no se
 * detecto ninguna credencial legible.
 */
export interface IneLecturaResultado {
  credenciales: CredencialLeida[];
  /** JPEG en base64, sin el prefijo data:. Null si esta desactivado en appsettings. */
  imagenPagina1Base64: string | null;
  /** TimeSpan de .NET serializado como "00:00:09.1234567". */
  duracion: string;
  textoFuente: string | null;
  advertencias: string[];
}

/** Mismo envoltorio que REDABI.Utility/Response.cs. */
export interface RespuestaApi<T> {
  status: boolean;
  msg: string | null;
  value: T | null;
}

export interface ConfiguracionModuloIne {
  confianzaCampoAlta: number;
  confianzaCampoMedia: number;
  tamanoMaximoBytes: number;
  paginasMaximas: number;
  duracionEstimadaSegundos: number;
}

// ---------------------------------------------------------------------------------
// Tipos y ayudas para la vista

export type BandaConfianza = 'alta' | 'media' | 'baja' | 'sin-dato';

export const ETIQUETA_VERIFICACION_INE: Record<CodigoVerificacionIne, string> = {
  EstructuraMrz: '1. Se localizo la zona de lectura mecanica',
  DigitoDocumento: '2. Dígito verificador del CIC',
  DigitoNacimiento: '3. Dígito verificador de la fecha de nacimiento',
  DigitoVencimiento: '4. Dígito verificador de la fecha de vencimiento',
  DigitoCompuesto: '5. Dígito compuesto (protege el número de 13 dígitos)',
  NumeroCoincideQr: '6. El número de la MRZ coincide con el del QR',
  VigenciaVigente: '7. La credencial no está vencida',
  PaisEmisor: '8. Tipo de documento y país emisor',
};

export const ETIQUETA_ORIGEN: Record<OrigenDato, string> = {
  Ninguno: 'Sin dato',
  Qr: 'Código QR',
  TextoNativo: 'Texto del PDF',
  Ocr: 'OCR',
  CorreccionManual: 'Corregido a mano',
  DeducidoDeCurp: 'Deducido de la CURP',
};

/**
 * La fecha de vencimiento, cuando no se pudo leer la MRZ, llega DEDUCIDA de la fecha de
 * emision del QR: 31 de diciembre del año de emision mas diez.
 *
 * SE RECONOCE POR EL ORIGEN. Una fecha de vencimiento leida de verdad solo puede venir de
 * la MRZ, o sea con origen 'Ocr' o 'TextoNativo'; el QR no lleva la fecha de vencimiento.
 * Asi que origen 'Qr' en este campo significa "deducida", y punto.
 *
 * Se comprueba el origen y no la confianza (0.50) porque la confianza es un umbral de
 * appsettings y puede recalibrarse; el origen es estructural.
 *
 * NO ES UNA REGLA EXACTA: contrastada sobre 24 credenciales reales, cuadro en 22. Las dos
 * excepciones son reposiciones, que conservan el vencimiento de la credencial original.
 * Por eso hay que presentarla como estimacion y pedir confirmacion, nunca como dato leido.
 */
export function esVencimientoDeducido(campo: CampoIne): boolean {
  return campo.tieneValor && campo.origen === 'Qr';
}

/** Nombre completo tal como se muestra. Cadena vacia cuando no se leyo la MRZ. */
export function nombreCompleto(campos: CamposIne): string {
  return [campos.apellidoPaterno.valor, campos.apellidoMaterno.valor, campos.nombres.valor]
    .filter((parte) => !!parte && parte.trim().length > 0)
    .join(' ');
}

export const AVISO_LECTURA_PARCIAL =
  'El número siempre se obtiene del código QR, que es exacto. El nombre y la fecha de ' +
  'vencimiento salen de la zona de lectura mecánica, que no siempre se puede leer: en ' +
  'aproximadamente uno de cada cuatro documentos llegan vacíos o estimados.';

/** Resultado de contrastar la clave de vinculacion contra la CURP de un productor. */
export type CoincidenciaProductor = 'coincide' | 'coincide-parcial' | 'no-coincide' | 'sin-clave';

/**
 * Contrasta la clave de vinculacion leida de la credencial contra la CURP del productor al
 * que se le quiere colgar el documento.
 *
 * LAS ONCE POSICIONES NO VALEN LO MISMO, y por eso hay un resultado intermedio:
 *
 *   posiciones 1-3   iniciales de los apellidos   fragiles
 *   posiciones 4-11  inicial del nombre, fecha de nacimiento y sexo   solidas
 *
 * Lo fragil es el reparto de apellidos: la MRZ separa paterno de materno con un solo '<',
 * igual que separa las palabras dentro de un apellido compuesto, asi que "DE LA O RUIZ" es
 * indistinguible de "DE" + "LA O RUIZ". Las posiciones 4-11 no dependen de ese reparto y la
 * fecha ademas viaja protegida por un digito verificador ICAO.
 *
 * De ahi que un desajuste solo en las tres primeras letras sea "probablemente la misma
 * persona, con los apellidos mal repartidos", mientras que un desajuste en la fecha o el
 * sexo signifique que la credencial es de OTRA persona.
 */
export function compararConCurp(
  claveVinculacion: string | null,
  curpProductor: string | null
): CoincidenciaProductor {
  const clave = (claveVinculacion ?? '').trim().toUpperCase();
  const curp = (curpProductor ?? '').trim().toUpperCase();

  if (clave.length < 11 || curp.length < 11) return 'sin-clave';

  if (clave.slice(0, 11) === curp.slice(0, 11)) return 'coincide';

  // Posiciones 4 a 11: inicial del primer nombre, AAMMDD y sexo.
  return clave.slice(3, 11) === curp.slice(3, 11) ? 'coincide-parcial' : 'no-coincide';
}
