import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { type Goal, percentOf, savedIn } from '@/core/savings';
import { MoneyService } from '@/shared/money.service';
import { ProgressBar } from '@/shared/progress-bar';

/** One goal. How big it is, and how loud, is up to its place in the list. */
@Component({
  selector: 'app-goal-card',
  imports: [ProgressBar, RouterLink, TranslocoDirective],
  template: `
    <a
      *transloco="let t"
      class="card goal"
      [routerLink]="['/goal', goal().id]"
      [class.is-complete]="percent() === 100"
      [class.is-new]="percent() === 0"
    >
      <h3>
        <bdi>{{ goal().name }}</bdi>
        @if (percent() === 100) {
          <span class="tag">{{ t('card.complete') }}</span>
        }
      </h3>
      <p class="percent" dir="ltr">{{ percent() }}%</p>
      <app-progress [percent]="percent()" [label]="t('card.progress', { name: goal().name })" />
      <p class="goal-foot">
        <span
          ><bdi dir="ltr">{{ money.short(saved()) }}</bdi> {{ t('card.of') }}
          <bdi dir="ltr">{{ money.short(goal().target) }}</bdi></span
        >
        <span>{{
          goal().deadline ? t('card.due', { day: money.day(goal().deadline ?? '', 'due') }) : t('card.noDeadline')
        }}</span>
        @if (goal().people.length > 1) {
          <span>{{ t('card.people', { count: goal().people.length }) }}</span>
        }
      </p>
    </a>
  `,
})
export class GoalCard {
  readonly goal = input.required<Goal>();
  protected readonly money = inject(MoneyService);
  protected readonly percent = computed(() => percentOf(this.goal()));
  protected readonly saved = computed(() => savedIn(this.goal()));
}
