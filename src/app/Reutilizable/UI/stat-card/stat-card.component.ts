import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

export type StatVariant = 'primary' | 'success' | 'warning' | 'danger' | 'info';

@Component({
  selector: 'app-stat-card',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="stat-card" [class]="'stat-card--' + variant">
      <div class="stat-content">
        <div class="stat-info">
          <span class="stat-label">{{ label }}</span>
          <div class="stat-value-row">
            <span class="stat-value">{{ value }}</span>
            <span class="stat-suffix" *ngIf="suffix">{{ suffix }}</span>
          </div>
          <span class="stat-detail" *ngIf="detail">{{ detail }}</span>
        </div>
        <div class="stat-icon-wrapper" *ngIf="icon">
          <div class="stat-icon">
            <i class="material-icons">{{ icon }}</i>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .stat-card {
      background: var(--color-white);
      border-radius: var(--radius-lg);
      padding: var(--spacing-lg);
      box-shadow: var(--shadow-sm);
      transition: transform var(--transition-base), box-shadow var(--transition-base);
      border-left: 4px solid var(--color-primary-600);
      height: 100%;
    }

    .stat-card:hover {
      transform: translateY(-4px);
      box-shadow: var(--shadow-md);
    }

    .stat-card--primary {
      border-left-color: var(--color-primary-600);
    }

    .stat-card--primary .stat-icon {
      background: linear-gradient(135deg, var(--color-primary-500) 0%, var(--color-primary-700) 100%);
    }

    .stat-card--success {
      border-left-color: var(--color-success);
    }

    .stat-card--success .stat-icon {
      background: linear-gradient(135deg, var(--color-success) 0%, var(--color-success-dark) 100%);
    }

    .stat-card--warning {
      border-left-color: var(--color-warning);
    }

    .stat-card--warning .stat-icon {
      background: linear-gradient(135deg, var(--color-warning) 0%, var(--color-warning-dark) 100%);
    }

    .stat-card--danger {
      border-left-color: var(--color-danger);
    }

    .stat-card--danger .stat-icon {
      background: linear-gradient(135deg, var(--color-danger) 0%, var(--color-danger-dark) 100%);
    }

    .stat-card--info {
      border-left-color: var(--color-info);
    }

    .stat-card--info .stat-icon {
      background: linear-gradient(135deg, var(--color-info) 0%, var(--color-info-dark) 100%);
    }

    .stat-content {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: var(--spacing-md);
    }

    .stat-info {
      flex: 1;
      min-width: 0;
    }

    .stat-label {
      display: block;
      font-size: var(--text-sm);
      color: var(--color-gray-600);
      margin-bottom: var(--space-1);
      font-weight: var(--font-medium);
    }

    .stat-value-row {
      display: flex;
      align-items: baseline;
      gap: var(--space-1);
    }

    .stat-value {
      font-size: var(--text-3xl);
      font-weight: var(--font-bold);
      color: var(--color-gray-900);
      line-height: 1;
    }

    .stat-suffix {
      font-size: var(--text-lg);
      color: var(--color-gray-600);
      font-weight: var(--font-medium);
    }

    .stat-detail {
      display: block;
      font-size: var(--text-xs);
      color: var(--color-gray-500);
      margin-top: var(--space-1);
    }

    .stat-icon-wrapper {
      flex-shrink: 0;
    }

    .stat-icon {
      width: 56px;
      height: 56px;
      border-radius: var(--radius-lg);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: var(--shadow-sm);
    }

    .stat-icon i {
      font-size: 28px;
      color: white;
    }

    @media (max-width: 640px) {
      .stat-card {
        padding: var(--spacing-md);
      }

      .stat-value {
        font-size: var(--text-2xl);
      }

      .stat-icon {
        width: 44px;
        height: 44px;
      }

      .stat-icon i {
        font-size: 22px;
      }
    }
  `]
})
export class StatCardComponent {
  @Input() label: string = '';
  @Input() value: string | number = 0;
  @Input() suffix?: string;
  @Input() detail?: string;
  @Input() icon: string = 'analytics';
  @Input() variant: StatVariant = 'primary';
}
