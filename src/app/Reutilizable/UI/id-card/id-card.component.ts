import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

export type IdCardEntityType = 'tecnico' | 'productor';

@Component({
  selector: 'app-id-card',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="id-card">
      <div class="id-card__header">
        <div class="id-card__photo">
          <i class="material-icons">{{ entityType === 'tecnico' ? 'engineering' : 'person' }}</i>
        </div>
        <div class="id-card__badge" *ngIf="status" [class]="'id-card__badge--' + status">
          <i class="material-icons">{{ getStatusIcon() }}</i>
          <span>{{ statusLabel }}</span>
        </div>
      </div>
      
      <div class="id-card__body">
        <h3 class="id-card__name">{{ name || 'Sin nombre' }}</h3>
        
        <div class="id-card__details">
          <div class="id-card__detail" *ngIf="curp">
            <span class="id-card__label">CURP</span>
            <span class="id-card__value">{{ curp }}</span>
          </div>
          
          <div class="id-card__detail" *ngIf="secondaryInfo">
            <span class="id-card__label">{{ secondaryLabel }}</span>
            <span class="id-card__value">{{ secondaryInfo }}</span>
          </div>
          
          <div class="id-card__detail" *ngIf="tertiaryInfo">
            <span class="id-card__label">{{ tertiaryLabel }}</span>
            <span class="id-card__value">{{ tertiaryInfo }}</span>
          </div>
        </div>
      </div>
      
      <div class="id-card__footer" *ngIf="showFooter">
        <ng-content></ng-content>
      </div>
    </div>
  `,
  styles: [`
    .id-card {
      background: linear-gradient(145deg, var(--color-white) 0%, var(--color-gray-50) 100%);
      border-radius: var(--radius-xl);
      box-shadow: var(--shadow-lg);
      overflow: hidden;
      border: 1px solid var(--color-gray-200);
      max-width: 380px;
      margin: 0 auto;
    }

    .id-card__header {
      background: linear-gradient(135deg, var(--color-primary-700) 0%, var(--color-primary-900) 100%);
      padding: var(--spacing-lg);
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      position: relative;
    }

    .id-card__header::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: 
        repeating-linear-gradient(
          45deg,
          transparent,
          transparent 10px,
          rgba(255,255,255,0.03) 10px,
          rgba(255,255,255,0.03) 20px
        );
      pointer-events: none;
    }

    .id-card__photo {
      width: 80px;
      height: 80px;
      border-radius: var(--radius-lg);
      background: rgba(255, 255, 255, 0.95);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: var(--shadow-md);
      border: 3px solid white;
      position: relative;
      z-index: 1;
    }

    .id-card__photo i {
      font-size: 40px;
      color: var(--color-primary-700);
    }

    .id-card__badge {
      display: flex;
      align-items: center;
      gap: var(--space-1);
      padding: var(--space-1) var(--space-3);
      border-radius: var(--radius-full);
      font-size: var(--text-xs);
      font-weight: var(--font-semibold);
      text-transform: uppercase;
      letter-spacing: 0.5px;
      position: relative;
      z-index: 1;
    }

    .id-card__badge i {
      font-size: 14px;
    }

    .id-card__badge--active {
      background: var(--color-success);
      color: white;
    }

    .id-card__badge--inactive {
      background: var(--color-warning);
      color: white;
    }

    .id-card__badge--verificado {
      background: var(--color-info);
      color: white;
    }

    .id-card__badge--default {
      background: rgba(255, 255, 255, 0.2);
      color: white;
    }

    .id-card__body {
      padding: var(--spacing-lg);
    }

    .id-card__name {
      margin: 0 0 var(--spacing-md) 0;
      font-size: var(--text-xl);
      font-weight: var(--font-bold);
      color: var(--color-gray-900);
      line-height: 1.3;
    }

    .id-card__details {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }

    .id-card__detail {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .id-card__label {
      font-size: var(--text-xs);
      font-weight: var(--font-medium);
      color: var(--color-gray-500);
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .id-card__value {
      font-size: var(--text-sm);
      font-weight: var(--font-semibold);
      color: var(--color-gray-800);
      font-family: var(--font-family-mono);
    }

    .id-card__footer {
      padding: var(--spacing-md) var(--spacing-lg);
      background: var(--color-gray-100);
      border-top: 1px solid var(--color-gray-200);
    }

    @media (max-width: 480px) {
      .id-card {
        max-width: 100%;
      }

      .id-card__header {
        padding: var(--spacing-md);
      }

      .id-card__photo {
        width: 64px;
        height: 64px;
      }

      .id-card__photo i {
        font-size: 32px;
      }

      .id-card__body {
        padding: var(--spacing-md);
      }

      .id-card__name {
        font-size: var(--text-lg);
      }
    }
  `]
})
export class IdCardComponent {
  @Input() name: string = '';
  @Input() curp: string = '';
  @Input() entityType: IdCardEntityType = 'tecnico';
  @Input() status: 'active' | 'inactive' | 'verificado' | '' = '';
  @Input() statusLabel: string = '';
  @Input() secondaryInfo: string = '';
  @Input() secondaryLabel: string = '';
  @Input() tertiaryInfo: string = '';
  @Input() tertiaryLabel: string = '';
  @Input() showFooter: boolean = true;

  getStatusIcon(): string {
    switch (this.status) {
      case 'active': return 'check_circle';
      case 'inactive': return 'pause_circle';
      case 'verificado': return 'verified';
      default: return 'info';
    }
  }
}
