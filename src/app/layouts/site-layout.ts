import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { GoalsService } from '@/core/goals.service';
import { AccountMenu } from '@/shared/account-menu';
import { GoalForm } from '@/shared/goal-form';
import { Logo } from '@/shared/logo';
import { MadeBy } from '@/shared/made-by';
import { DialogService } from '@/ui';

@Component({
  selector: 'app-site-layout',
  imports: [AccountMenu, Logo, MadeBy, RouterLink, RouterOutlet, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <a
        href="#main"
        class="sr-only z-60 rounded-md bg-fg px-3 py-2 text-fg-inverse focus:not-sr-only focus:fixed focus:start-3 focus:top-3"
        (click)="$event.preventDefault(); main.focus()"
      >
        {{ t('app.skip') }}
      </a>
      <header class="top">
        <div>
          <a routerLink="/" class="rounded-md focus-ring"><app-logo /></a>
          <app-account-menu />
          <button type="button" class="btn" (click)="handleNew()">
            <span class="glyph is-plus" aria-hidden="true"></span>{{ t('form.new') }}
          </button>
        </div>
      </header>
      <main #main id="main" tabindex="-1" class="page"><router-outlet /></main>
      <footer class="foot"><app-made-by /></footer>
    </ng-container>
  `,
})
export class SiteLayout {
  private readonly dialogs = inject(DialogService);
  private readonly goals = inject(GoalsService);
  private readonly router = inject(Router);

  protected handleNew(): void {
    this.dialogs.open<string>(GoalForm).closed.subscribe((id) => {
      if (!id) return;
      this.goals.reload();
      void this.router.navigate(['/goal', id]);
    });
  }
}
