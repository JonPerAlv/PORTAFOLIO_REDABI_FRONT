import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

export type ActionCardVariant = 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'outline-primary' | 'outline-secondary';

@Component({
  selector: 'app-action-card',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <button 
      class="action-card"
      [class]="'action-card--' + variant"
      [routerLink]="routerLink"
      [queryParams]="queryParams"
      [disabled]="disabled"
      (click)="handleClick($event)">
      <div class="action-icon">
        <i class="material-icons">{{ icon }}</i>
      </div>
      <div class="action-content">
        <span class="action-title">{{ title }}</span>
        <span class="action-description" *ngIf="description">{{ description }}</span>
      </div>
    </button>
  `,
  styles: [`
    .action-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--space-2);
      padding: var(--spacing-lg);
      height: 120px;
      border: 2px solid transparent;
      border-radius: var(--radius-lg);
      background: var(--color-white);
      cursor: pointer;
      transition: all var(--transition-base);
      text-decoration: none;
      width: 100%;
    }

    .action-card:hover:not(:disabled) {
      transform: translateY(-3px);
      box-shadow: var(--shadow-md);
    }

    .action-card:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .action-card--primary {
      background: linear-gradient(135deg, var(--color-primary-50) 0%, var(--color-primary-100) 100%);
      border-color: var(--color-primary-200);
    }

    .action-card--primary:hover:not(:disabled) {
      background: linear-gradient(135deg, var(--color-primary-600) 0%, var(--color-primary-800) 100%);
      border-color: var(--color-primary-700);
    }

    .action-card--primary:hover:not(:disabled) .action-icon,
    .action-card--primary:hover:not(:disabled) .action-title,
    .action-card--primary:hover:not(:disabled) .action-description {
      color: white;
    }

    .action-card--secondary {
      background: linear-gradient(135deg, var(--color-gray-50) 0%, var(--color-gray-100) 100%);
      border-color: var(--color-gray-200);
    }

    .action-card--secondary:hover:not(:disabled) {
      background: linear-gradient(135deg, var(--color-gray-600) 0%, var(--color-gray-800) 100%);
      border-color: var(--color-gray-700);
    }

    .action-card--secondary:hover:not(:disabled) .action-icon,
    .action-card--secondary:hover:not(:disabled) .action-title,
    .action-card--secondary:hover:not(:disabled) .action-description {
      color: white;
    }

    .action-card--success {
      background: linear-gradient(135deg, var(--color-success-light) 0%, #BBF7D0 100%);
      border-color: var(--color-success);
    }

    .action-card--success:hover:not(:disabled) {
      background: linear-gradient(135deg, var(--color-success) 0%, var(--color-success-dark) 100%);
    }

    .action-card--success:hover:not(:disabled) .action-icon,
    .action-card--success:hover:not(:disabled) .action-title,
    .action-card--success:hover:not(:disabled) .action-description {
      color: white;
    }

    .action-card--outline-primary {
      background: white;
      border-color: var(--color-primary-600);
    }

    .action-card--outline-primary:hover:not(:disabled) {
      background: var(--color-primary-600);
      color: white;
    }

    .action-card--outline-primary:hover:not(:disabled) .action-icon,
    .action-card--outline-primary:hover:not(:disabled) .action-title,
    .action-card--outline-primary:hover:not(:disabled) .action-description {
      color: white;
    }

    .action-icon {
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--color-primary-700);
      transition: color var(--transition-base);
    }

    .action-card--primary .action-icon {
      color: var(--color-primary-700);
    }

    .action-card--secondary .action-icon {
      color: var(--color-gray-700);
    }

    .action-card--success .action-icon {
      color: var(--color-success-dark);
    }

    .action-icon i {
      font-size: 32px;
    }

    .action-content {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 2px;
    }

    .action-title {
      font-weight: var(--font-semibold);
      font-size: var(--text-sm);
      color: var(--color-gray-800);
    }

    .action-description {
      font-size: var(--text-xs);
      color: var(--color-gray-600);
      opacity: 0.9;
    }

    @media (max-width: 640px) {
      .action-card {
        height: 100px;
        padding: var(--spacing-md);
      }

      .action-icon i {
        font-size: 24px;
      }

      .action-title {
        font-size: var(--text-xs);
      }

      .action-description {
        display: none;
      }
    }
  `]
})
export class ActionCardComponent {
  @Input() title: string = '';
  @Input() description?: string;
  @Input() icon: string = 'arrow_forward';
  @Input() variant: ActionCardVariant = 'primary';
  @Input() routerLink?: string;
  @Input() queryParams?: Record<string, any>;
  @Input() disabled: boolean = false;

  @Output() actionClick = new EventEmitter<void>();

  handleClick(event: Event): void {
    if (!this.routerLink && !this.disabled) {
      event.preventDefault();
      this.actionClick.emit();
    }
  }
}
