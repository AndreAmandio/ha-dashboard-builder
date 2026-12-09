import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-confirm',
  template: `
    <div class="overlay" (click)="cancelled.emit()">
      <div class="dialog confirm" role="dialog" aria-modal="true" [attr.aria-label]="heading()" (click)="$event.stopPropagation()">
        <h3>{{ heading() }}</h3>
        <p>{{ message() }}</p>
        <div class="actions">
          <button type="button" class="btn confirm-no" (click)="cancelled.emit()">Cancelar</button>
          <button type="button" class="btn confirm-yes" [class.btn-danger]="danger()" [class.btn-primary]="!danger()" (click)="confirmed.emit()">{{ confirmLabel() }}</button>
        </div>
      </div>
    </div>`,
})
export class ConfirmDialog {
  heading = input.required<string>();
  message = input('');
  confirmLabel = input('Confirmar');
  danger = input(false);
  confirmed = output<void>();
  cancelled = output<void>();
}
