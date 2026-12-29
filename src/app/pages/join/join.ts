import { Component, inject, input, resource, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { injectChange } from '@/core/change';
import { GoalsApi } from '@/core/goals.api';
import { GoalsService } from '@/core/goals.service';
import { SessionService } from '@/core/session.service';
import { LoadFailed } from '@/shared/load-failed';
import { MoneyService } from '@/shared/money.service';
import { AppSpinner } from '@/ui';

@Component({
  selector: 'app-join',
  imports: [AppSpinner, LoadFailed, RouterLink, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      @if (found.status() === 'error') {
        <app-load-failed (again)="found.reload()" />
      } @else if (found.isLoading()) {
        <div class="waiting"><app-spinner class="size-8" /></div>
      } @else if (found.value(); as goal) {
        <section class="card join" aria-labelledby="join-title">
          <p>{{ t('join.asks', { name: goal.from }) }}</p>
          <h1 id="join-title" dir="auto">{{ goal.name }}</h1>
          <p>{{ t('join.sofar', { saved: money.short(goal.saved), target: money.short(goal.target) }) }}</p>
          @if (goal.isIn) {
            <a class="btn" [routerLink]="['/goal', goal.id]">{{ t('join.open') }}</a>
          } @else {
            <form (submit)="$event.preventDefault(); handleJoin()">
              <label for="join-name">{{ t('join.name') }}</label>
              <input
                #box
                id="join-name"
                type="text"
                dir="auto"
                maxlength="30"
                autocomplete="given-name"
                [value]="name()"
                [attr.aria-invalid]="isWrong() || null"
                (input)="name.set(box.value)"
              />
              @if (isWrong()) {
                <p role="alert">{{ t('together.nameFirst') }}</p>
              }
              <button type="submit" class="btn" [disabled]="change.isBusy()">{{ t('join.in') }}</button>
            </form>
          }
        </section>
      } @else {
        <div class="nothing">
          <h1>{{ t('join.missing') }}</h1>
          <a routerLink="/" class="btn">{{ t('goal.all') }}</a>
        </div>
      }
    </ng-container>
  `,
})
export class Join {
  private readonly api = inject(GoalsApi);
  private readonly store = inject(GoalsService);
  private readonly router = inject(Router);
  protected readonly change = injectChange();
  protected readonly money = inject(MoneyService);
  readonly code = input.required<string>();

  protected readonly found = resource({
    params: () => this.code(),
    loader: ({ params }) => this.api.invitation(params),
  });
  protected readonly name = signal(inject(SessionService).user()?.name ?? '');
  protected readonly isWrong = signal(false);

  protected async handleJoin(): Promise<void> {
    this.isWrong.set(!this.name().trim());
    if (this.isWrong()) return;
    let id = '';
    const isIn = await this.change.run(async () => {
      id = await this.api.join(this.code(), this.name().trim());
    });
    if (!isIn) return;
    this.store.reload();
    await this.router.navigate(['/goal', id]);
  }
}
