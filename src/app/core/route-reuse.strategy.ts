import { ActivatedRouteSnapshot, DetachedRouteHandle, RouteReuseStrategy } from '@angular/router';

/**
 * AppRouteReuseStrategy
 * - Cachea componentes marcados con data: { reuse: true }
 * - Clave por path + query params (para diferenciar filtros en URL)
 * - LRU simple con tope configurable
 */
export class AppRouteReuseStrategy implements RouteReuseStrategy {
  private handlers = new Map<string, DetachedRouteHandle>();
  private order: string[] = [];
  private readonly max = 8; // ajusta el tope de pantallas cacheadas
  /**
   * Limpia la cache en memoria del RouteReuseStrategy.
   * Llamar en logout para evitar mostrar componentes con datos de sesión previa.
   */
  public clear(): void {
    this.handlers.clear();
    this.order = [];
  }

  shouldDetach(route: ActivatedRouteSnapshot): boolean {
    return !!route.routeConfig && route.routeConfig.data?.['reuse'] === true;
  }

  store(route: ActivatedRouteSnapshot, handle: DetachedRouteHandle | null): void {
    const key = this.getKey(route);
    if (!key || !handle) return;

    // Si ya existe, refrescamos su posición LRU
    if (this.handlers.has(key)) {
      this.handlers.delete(key);
      this.order = this.order.filter(k => k !== key);
    }

    this.handlers.set(key, handle);
    this.order.push(key);

    // Recortar a tamaño máximo (LRU)
    while (this.order.length > this.max) {
      const oldest = this.order.shift();
      if (oldest) this.handlers.delete(oldest);
    }
  }

  shouldAttach(route: ActivatedRouteSnapshot): boolean {
    const key = this.getKey(route);
    return !!key && this.handlers.has(key);
  }

  retrieve(route: ActivatedRouteSnapshot): DetachedRouteHandle | null {
    const key = this.getKey(route);
    return key ? (this.handlers.get(key) ?? null) : null;
  }

  shouldReuseRoute(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean {
    return future.routeConfig === curr.routeConfig;
  }

  private getKey(route: ActivatedRouteSnapshot): string | null {
    if (!route.routeConfig) return null;
    const path = route.routeConfig.path ?? '';
    const qpKeys = route.queryParamMap.keys;
    if (!qpKeys || qpKeys.length === 0) return path;
    const qp = qpKeys.sort().map(k => `${k}=${route.queryParamMap.get(k)}`).join('&');
    return qp ? `${path}?${qp}` : path;
  }
}
