import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-loading-spinner',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="loading-container" [class]="'loading-container--' + size">
      <div class="spinner-wrapper">
        <div class="spinner"></div>
      </div>
      <p class="loading-text" *ngIf="message">{{ message }}</p>
    </div>
  `,
  styles: [`
    .loading-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: var(--spacing-xl);
      gap: var(--spacing-md);
    }

    .loading-container--small {
      padding: var(--spacing-md);
    }

    .loading-container--small .loading-text {
      font-size: var(--text-sm);
    }

    .loading-container--large {
      padding: var(--spacing-12);
      min-height: 200px;
    }

    .spinner-wrapper {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .spinner {
      border-radius: 50%;
      border: 4px solid var(--color-gray-200);
      border-top-color: var(--color-primary-600);
      animation: spin 0.8s linear infinite;
    }

    .loading-container--small .spinner {
      width: 24px;
      height: 24px;
      border-width: 3px;
    }

    .loading-container--medium .spinner {
      width: 40px;
      height: 40px;
      border-width: 4px;
    }

    .loading-container--large .spinner {
      width: 56px;
      height: 56px;
      border-width: 5px;
    }

    .loading-text {
      margin: 0;
      color: var(--color-gray-600);
      font-size: var(--text-base);
      font-weight: var(--font-medium);
    }

    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
  `]
})
export class LoadingSpinnerComponent {
  @Input() message: string = '';
  @Input() size: 'small' | 'medium' | 'large' = 'medium';
}
