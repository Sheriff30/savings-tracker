import { Component } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

@Component({
  selector: 'app-logo',
  imports: [TranslocoDirective],
  template: `
    <img src="images/logo-small.svg" alt="" width="40" height="40" />
    <span *transloco="let t">{{ t('app.name') }}</span>
  `,
  host: { class: 'logo' },
})
export class Logo {}
