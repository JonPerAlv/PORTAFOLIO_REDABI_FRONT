import { Directive, HostListener, Input, OnDestroy, OnInit } from '@angular/core';
import { MatTooltip } from '@angular/material/tooltip';
import { NavigationStart, Router } from '@angular/router';
import { Subscription } from 'rxjs';

/**
 * Directiva para evitar tooltips "atorados".
 * Oculta el tooltip en:
 *  - click
 *  - mouseleave
 *  - mousedown
 *  - blur
 *  - scroll (document y window)
 *  - cambio de ruta (NavigationStart)
 *  - touchstart (móviles)
 *  - keydown (escape y navegación)
 */
@Directive({
    selector: '[appTooltipAutoHide]',
    standalone: false
})
export class TooltipAutoHideDirective implements OnDestroy, OnInit {
  @Input('matTooltip') tooltipMessage: string | undefined;

  private routerSub: Subscription;
  private hideTimeout: any;

  constructor(private matTooltip: MatTooltip, private router: Router) {
    // Escuchar navegación para ocultar tooltip
    this.routerSub = this.router.events.subscribe(ev => {
      if (ev instanceof NavigationStart) {
        this.hideTooltip();
      }
    });
  }

  ngOnInit() {
    // Configurar tooltip para que se oculte automáticamente
    if (this.matTooltip) {
      this.matTooltip.hideDelay = 0;
    }
  }

  private hideTooltip() {
    if (this.hideTimeout) {
      clearTimeout(this.hideTimeout);
    }
    this.matTooltip.hide(0);
    // Forzar limpieza después de un momento para asegurar que desaparezca
    this.hideTimeout = setTimeout(() => {
      this.matTooltip.hide(0);
    }, 50);
  }

  @HostListener('click')
  onClick() {
    this.hideTooltip();
  }

  @HostListener('mousedown')
  onMouseDown() {
    this.hideTooltip();
  }

  @HostListener('mouseleave')
  onMouseLeave() {
    this.hideTooltip();
  }

  @HostListener('blur')
  onBlur() {
    this.hideTooltip();
  }

  @HostListener('touchstart')
  onTouchStart() {
    this.hideTooltip();
  }

  @HostListener('document:scroll')
  onScroll() {
    this.hideTooltip();
  }

  @HostListener('window:scroll')
  onWindowScroll() {
    this.hideTooltip();
  }

  @HostListener('document:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent) {
    // Cerrar tooltip al presionar Escape o teclas de navegación
    if (['Escape', 'Tab', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      this.hideTooltip();
    }
  }

  ngOnDestroy() {
    if (this.routerSub) {
      this.routerSub.unsubscribe();
    }
    if (this.hideTimeout) {
      clearTimeout(this.hideTimeout);
    }
    // Asegurar que el tooltip se oculte al destruir la directiva
    this.matTooltip.hide(0);
  }
}
