import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { Logo } from '@/shared/logo';
import { MadeBy } from '@/shared/made-by';
import { Preferences } from '@/shared/preferences';

@Component({
  selector: 'app-auth-layout',
  imports: [Logo, MadeBy, Preferences, RouterLink, RouterOutlet, TranslocoDirective],
  template: `
    <div class="auth" *transloco="let t">
      <aside aria-hidden="true">
        <p>{{ t('motto') }}</p>
        <app-made-by />
      </aside>
      <div>
        <header>
          <a routerLink="/" class="rounded-md focus-ring"><app-logo /></a>
          <app-preferences />
        </header>
        <main><router-outlet /></main>
      </div>
    </div>
  `,
})
export class AuthLayout {}
