import { Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';

declare let gtag: Function;

/**
 * Servicio centralizado para Google Analytics 4.
 * Usa gtag() directamente (inyectado vía script en index.html).
 *
 * Métricas soportadas:
 *  - Page views automáticos (llamado desde AppComponent)
 *  - Eventos de login
 *  - Eventos de acciones en componentes (guardar, subir, descargar, etc.)
 *  - Errores de API (endpoint, status, payload, respuesta de error)
 */
@Injectable({
  providedIn: 'root'
})
export class AnalyticsService {

  private readonly gaId: string = environment.googleAnalyticsId;

  // ────────────────────────────────────────────────────────────
  // PAGE VIEWS
  // ────────────────────────────────────────────────────────────

  /** Registra un page view. Llamar en NavigationEnd del Router. */
  trackPageView(url: string): void {
    this.send('config', this.gaId, { page_path: url });
  }

  // ────────────────────────────────────────────────────────────
  // EVENTOS GENÉRICOS
  // ────────────────────────────────────────────────────────────

  /** Dispara un evento GA4 genérico con parámetros opcionales. */
  trackEvent(eventName: string, params?: Record<string, any>): void {
    this.send('event', eventName, params);
  }

  // ────────────────────────────────────────────────────────────
  // AUTH
  // ────────────────────────────────────────────────────────────

  trackLogin(success: boolean, usuario?: string): void {
    this.trackEvent('login', {
      method: 'email',
      success,
      usuario: usuario || 'desconocido'
    });
  }

  // ────────────────────────────────────────────────────────────
  // COMUNIDAD MILPERA
  // ────────────────────────────────────────────────────────────

  trackComunidadGuardada(iCveComunidad: number, cNombreComunidad: string): void {
    this.trackEvent('comunidad_guardada', { iCveComunidad, cNombreComunidad });
  }

  // ────────────────────────────────────────────────────────────
  // PRODUCTORES
  // ────────────────────────────────────────────────────────────

  trackProductorGuardado(iCveProductor: number): void {
    this.trackEvent('productor_guardado', { iCveProductor });
  }

  // ────────────────────────────────────────────────────────────
  // DOCUMENTOS
  // ────────────────────────────────────────────────────────────

  trackDocumentoSubido(tipo: string, contexto: 'productor' | 'comunidad', id: number): void {
    this.trackEvent('documento_subido', { tipo_documento: tipo, contexto, id });
  }

  trackDescargaZip(contexto: 'productor' | 'comunidad', id: number): void {
    this.trackEvent('descarga_zip', { contexto, id });
  }

  trackPdfPrevisualizacion(tipoDocumento: string): void {
    this.trackEvent('pdf_previsualizacion', { tipo_documento: tipoDocumento });
  }

  // ────────────────────────────────────────────────────────────
  // PARCELAS
  // ────────────────────────────────────────────────────────────

  trackParcelaGuardada(contexto: 'productor' | 'comunidad', id: number): void {
    this.trackEvent('parcela_guardada', { contexto, id });
  }

  // ────────────────────────────────────────────────────────────
  // ERRORES DE API
  // Registra endpoint, status, datos enviados y respuesta de error
  // ────────────────────────────────────────────────────────────

  /**
   * Registra un error de llamada al API.
   * @param endpoint  URL o nombre del endpoint (ej. "Documentos/SubirDocumento")
   * @param statusCode  Código HTTP de la respuesta (ej. 400, 500)
   * @param requestData  Datos enviados al backend (se serializan a JSON)
   * @param errorResponse  Respuesta o mensaje de error recibido del backend
   */
  trackApiError(
    endpoint: string,
    statusCode: number | string,
    requestData?: any,
    errorResponse?: any
  ): void {
    // Serializar datos con seguridad (omitir si son muy grandes)
    let reqStr: string | undefined;
    let errStr: string | undefined;
    try {
      reqStr = requestData !== undefined
        ? JSON.stringify(requestData).substring(0, 500)
        : undefined;
      errStr = errorResponse !== undefined
        ? JSON.stringify(errorResponse).substring(0, 500)
        : undefined;
    } catch {
      reqStr = String(requestData ?? '');
      errStr = String(errorResponse ?? '');
    }

    this.trackEvent('api_error', {
      endpoint,
      status_code: statusCode,
      request_data: reqStr,
      error_response: errStr
    });
  }

  // ────────────────────────────────────────────────────────────
  // INTERNAL
  // ────────────────────────────────────────────────────────────

  private send(command: string, ...args: any[]): void {
    try {
      if (typeof gtag !== 'undefined') {
        gtag(command, ...args);
      }
    } catch (e) {
      // gtag no disponible en dev sin el script cargado
      console.warn('[Analytics]', command, args);
    }
  }
}
