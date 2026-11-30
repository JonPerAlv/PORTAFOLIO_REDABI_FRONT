/**
 * Espejo en TypeScript de los DTOs de Redabi.Curp.
 *
 * Los enums viajan como texto porque el controlador registra JsonStringEnumConverter:
 * asi un cambio de orden en el enum de C# no rompe la interfaz en silencio.
 *
 * Nota de estilo: aqui NO se usan los prefijos hungaros del resto de REDABI
 * (cNombre, iCveProductor...). El modulo es autocontenido y sus DTOs son propios;
 * el mapeo a las entidades de dominio se hace al integrar. Ver el README.
 */

export type OrigenDato =
  | 'Ninguno'
  | 'Qr'
  | 'TextoNativo'
  | 'Ocr'
  | 'CorreccionManual'
  /** Deducido de la CURP, no leido del documento. Ver NOTA_DEDUCIDO. */
  | 'DeducidoDeCurp';

export type EstadoLectura = 'Valido' | 'ErrorClaro' | 'RequiereRevision';

export type ResultadoVerificacion = 'Pasa' | 'Falla' | 'NoEvaluable';

export type CodigoVerificacion =
  | 'Forma'
  | 'Checksum'
  | 'EntidadExiste'
  | 'FechaCoherente'
  | 'SexoCoherente'
  | 'EntidadCoherente'
  | 'FechaRazonable'
  | 'HomoclaveSiglo'
  | 'NombreCoherente';

export interface CampoExtraido {
  valor: string | null;
  /** 0.0 - 1.0 */
  confianza: number;
  origen: OrigenDato;
  /** Lo que se leyo antes de normalizar. Util cuando el valor salio null. */
  textoCrudo: string | null;
  corregidoManualmente: boolean;
}

export interface CamposCurp {
  curp: CampoExtraido;
  nombres: CampoExtraido;
  apellidoPaterno: CampoExtraido;
  apellidoMaterno: CampoExtraido;
  /** ISO yyyy-MM-dd */
  fechaNacimiento: CampoExtraido;
  /** 'H' o 'M' */
  sexo: CampoExtraido;
  /** Clave de 2 letras */
  entidadNacimiento: CampoExtraido;
  folio: CampoExtraido;
  fechaEmision: CampoExtraido;
}

export interface Verificacion {
  codigo: CodigoVerificacion;
  resultado: ResultadoVerificacion;
  detalle: string | null;
}

export interface CorreccionChecksum {
  corregidoAutomaticamente: boolean;
  ambiguo: boolean;
  original: string | null;
  candidatos: string[];
  busquedaTruncada: boolean;
}

export interface CurpDesglose {
  curp: string;
  iniciales: string;
  fechaAaMmDd: string;
  sexo: string;
  entidad: string;
  consonantes: string;
  homoclave: string;
  digitoVerificador: string;
  fechaNacimiento: string | null;
  sigloBase: number;
}

/**
 * Frase buscada en el documento, por ejemplo la marca de certificación de RENAPO.
 *
 * NO es una de las 9 verificaciones: aquellas comprueban que el documento es coherente
 * consigo mismo, y esto es un dato que se lee del documento.
 *
 * Se devuelven todas las configuradas, detectadas o no: que una constancia NO lleve la
 * marca es información, no ausencia de información.
 */
export interface FraseDetectada {
  clave: string;
  frase: string;
  detectada: boolean;
  /** Fracción de las palabras significativas encontradas (0.0 - 1.0). */
  similitud: number;
  textoEncontrado: string | null;
  origen: OrigenDato;
}

export interface CurpLecturaResultado {
  estado: EstadoLectura;
  confianzaGlobal: number;
  campos: CamposCurp;
  verificaciones: Verificacion[];
  frases: FraseDetectada[];
  correccion: CorreccionChecksum | null;
  desglose: CurpDesglose | null;
  /** JPEG en base64, sin el prefijo data:. Null si esta desactivado en appsettings. */
  imagenPagina1Base64: string | null;
  advertencias: string[];
  /** TimeSpan de .NET serializado como "00:00:03.1234567". */
  duracion: string;
  textoFuente: string | null;
}

/** Mismo envoltorio que REDABI.Utility/Response.cs. */
export interface RespuestaApi<T> {
  status: boolean;
  msg: string | null;
  value: T | null;
  /** Codigo estable del fallo: NoEsPdf, DemasiadoGrande, Timeout... */
  codigo?: string | null;
}

export interface ConfiguracionModulo {
  confianzaCampoAlta: number;
  confianzaCampoMedia: number;
  tamanoMaximoBytes: number;
  paginasMaximas: number;
  duracionEstimadaSegundos: number;
}

// ---------------------------------------------------------------------------------
// Tipos de apoyo para la vista

export type BandaConfianza = 'alta' | 'media' | 'baja' | 'sin-dato';

/** Las 9 claves de CamposCurp, para poder recorrerlas sin repetirlas a mano. */
export const CLAVES_CAMPO: readonly (keyof CamposCurp)[] = [
  'curp',
  'nombres',
  'apellidoPaterno',
  'apellidoMaterno',
  'fechaNacimiento',
  'sexo',
  'entidadNacimiento',
  'folio',
  'fechaEmision',
] as const;

export const ETIQUETA_CAMPO: Record<keyof CamposCurp, string> = {
  curp: 'CURP',
  nombres: 'Nombre(s)',
  apellidoPaterno: 'Primer apellido',
  apellidoMaterno: 'Segundo apellido',
  fechaNacimiento: 'Fecha de nacimiento',
  sexo: 'Sexo',
  entidadNacimiento: 'Entidad de nacimiento',
  folio: 'Folio',
  fechaEmision: 'Fecha de emisión',
};

export const ETIQUETA_VERIFICACION: Record<CodigoVerificacion, string> = {
  Forma: '1. Forma de 18 caracteres',
  Checksum: '2. Dígito verificador',
  EntidadExiste: '3. La entidad existe',
  FechaCoherente: '4. Fecha coherente con la impresa',
  SexoCoherente: '5. Sexo coherente con el impreso',
  EntidadCoherente: '6. Entidad coherente con la impresa',
  FechaRazonable: '7. Fecha razonable',
  HomoclaveSiglo: '8. Homoclave coherente con el siglo',
  NombreCoherente: '9. Nombre coherente con la clave',
};

/** Qué significa cada frase para el revisor. Clave -> explicación. */
export const EXPLICACION_FRASE: Record<string, string> = {
  CurpCertificada:
    "RENAPO contrastó la CURP contra el acta del Registro Civil. Es una garantía superior " +
    "a la del dígito verificador, que solo comprueba que la clave esté bien formada.",
};

/**
 * Campos que el modulo puede DEDUCIR en vez de leer.
 *
 * Hay constancias que imprimen el nombre completo en una sola linea, sin separar los
 * apellidos. En esas, el reparto se deduce de las cuatro primeras letras de la CURP.
 * Es un dato fiable, pero no es lo mismo que haberlo leido del documento, y el revisor
 * tiene que poder distinguirlo: por eso llega con menos confianza y con este aviso.
 */
export const NOTA_DEDUCIDO =
  'Deducido a partir de la CURP: el documento no separaba los apellidos.';

export const ETIQUETA_ORIGEN: Record<OrigenDato, string> = {
  Ninguno: 'Sin dato',
  Qr: 'Código QR',
  TextoNativo: 'Texto del PDF',
  Ocr: 'OCR',
  CorreccionManual: 'Corregido a mano',
  DeducidoDeCurp: 'Deducido de la CURP',
};
