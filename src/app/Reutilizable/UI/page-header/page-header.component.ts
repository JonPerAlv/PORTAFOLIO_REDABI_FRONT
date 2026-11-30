import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-page-header',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="page-header">
      <div class="header-content">
        <div class="header-icon" *ngIf="icon">
          <i class="material-icons">{{ icon }}</i>
        </div>
        <div class="header-text">
          <h2 class="header-title">{{ title }}</h2>
          <p class="header-subtitle" *ngIf="subtitle">{{ subtitle }}</p>
        </div>
      </div>
      <div class="header-actions" *ngIf="showActions">
        <ng-content></ng-content>
      </div>
    </div>
  `,
  styles: [`
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: var(--spacing-lg);
      flex-wrap: wrap;
      gap: var(--spacing-md);
    }

    .header-content {
      display: flex;
      align-items: center;
      gap: var(--spacing-md);
    }

    .header-icon {
      width: 56px;
      height: 56px;
      border-radius: var(--radius-lg);
      background: linear-gradient(135deg, var(--color-primary-600) 0%, var(--color-primary-800) 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: var(--shadow-md);
    }

    .header-icon i {
      font-size: 28px;
      color: white;
    }

    .header-text {
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
    }

    .header-title {
      margin: 0;
      font-size: var(--text-2xl);
      font-weight: var(--font-semibold);
      color: var(--color-primary-900);
      display: flex;
      align-items: center;
      gap: var(--space-3);
    }

    .header-subtitle {
      margin: 0;
      font-size: var(--text-sm);
      color: var(--color-gray-600);
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: var(--spacing-sm);
      flex-wrap: wrap;
    }

    @media (max-width: 768px) {
      .page-header {
        flex-direction: column;
        align-items: stretch;
      }

      .header-actions {
        justify-content: flex-start;
      }

      .header-icon {
        width: 48px;
        height: 48px;
      }

      .header-icon i {
        font-size: 24px;
      }

      .header-title {
        font-size: var(--text-xl);
      }
    }
  `]
})
export class PageHeaderComponent {
  @Input() title: string = '';
  @Input() subtitle: string = '';
  @Input() icon: string = '';
  @Input() showActions: boolean = true;
}
