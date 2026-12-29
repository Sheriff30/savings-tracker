import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { injectChange } from '@/core/change';
import { GoalsApi } from '@/core/goals.api';
import { centsFrom, type Goal, inDollars, outlookOf, paceOf, type Rhythm, savedIn } from '@/core/savings';
import { MoneyService } from '@/shared/money.service';

/** Whether it will be done in time, what would do it, and money that goes in by itself. */
@Component({
  selector: 'app-plan-card',
  imports: [TranslocoDirective],
  template: `
    <section *transloco="let t" class="card plan" aria-labelledby="plan-title">
      <h2 id="plan-title">{{ t('plan.title') }}</h2>
      @if (lately(); as lately) {
        @if (lately.finish) {
          <p>{{ t('plan.pace', { amount: money.short(lately.pace), day: money.day(lately.finish, 'long') }) }}</p>
        } @else {
          <p>{{ t('plan.noPace') }}</p>
        }
        @if (lately.needed !== null) {
          <p [class.is-late]="lately.isLate" [class.is-early]="!lately.isLate">
            {{
              lately.isLate
                ? t('plan.late', { amount: money.short(lately.needed), day: money.day(goal().deadline ?? '', 'due') })
                : t('plan.early', { day: money.day(goal().deadline ?? '', 'due') })
            }}
          </p>
        }
      }
      <label class="what-if">
        <span>{{ t('plan.whatIf', { amount: money.short(tried()) }) }}</span>
        <input
          #slider
          type="range"
          min="500"
          [max]="most()"
          step="500"
          [value]="tried()"
          (input)="tried.set(+slider.value)"
        />
        <output>{{ t('plan.then', { day: money.day(ifTried().finish ?? '', 'long') }) }}</output>
      </label>
      @if (goal().isMine) {
        @if (goal().plan; as plan) {
          <p class="plan-on">
            <span>{{ t('plan.' + plan.every, { amount: money.full(plan.cents), day: money.day(plan.next) }) }}</span>
            <button type="button" class="link" (click)="handlePlan(null)">{{ t('plan.stop') }}</button>
          </p>
        } @else {
          <form class="plan-form" (submit)="$event.preventDefault(); handleStart()">
            <label for="plan-amount">{{ t('plan.auto') }}</label>
            <span class="plan-money" dir="ltr"
              >$<input
                #amount
                id="plan-amount"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                [value]="typed()"
                [attr.aria-invalid]="isWrong() || null"
                (input)="typed.set(amount.value)"
            /></span>
            <select
              #rhythm
              [attr.aria-label]="t('plan.often')"
              (change)="every.set(rhythm.value === 'week' ? 'week' : 'month')"
            >
              <option value="month">{{ t('plan.everyMonth') }}</option>
              <option value="week">{{ t('plan.everyWeek') }}</option>
            </select>
            <button type="submit" class="btn is-quiet">{{ t('plan.start') }}</button>
            @if (isWrong()) {
              <p role="alert">{{ t('errors.amount') }}</p>
            }
          </form>
        }
      }
    </section>
  `,
})
export class PlanCard {
  private readonly api = inject(GoalsApi);
  private readonly change = injectChange();
  protected readonly money = inject(MoneyService);
  readonly goal = input.required<Goal>();
  readonly changed = output();
  private readonly now = new Date();

  protected readonly lately = computed(() => outlookOf(this.goal(), this.now));
  /** Far enough to be done in a month. */
  protected readonly most = computed(() =>
    Math.max(1000, Math.ceil((this.goal().target - savedIn(this.goal())) / 500) * 500),
  );
  protected readonly tried = linkedSignal(() => {
    const start = this.lately().needed ?? (paceOf(this.goal(), this.now) || this.most() / 6);
    return Math.min(this.most(), Math.max(500, Math.ceil(start / 500) * 500));
  });
  protected readonly ifTried = computed(() => outlookOf(this.goal(), this.now, this.tried()));

  protected readonly typed = linkedSignal(() => inDollars(this.tried()).replace(/\.00$/, ''));
  protected readonly every = signal<Rhythm>('month');
  protected readonly isWrong = signal(false);

  protected handleStart(): void {
    const cents = centsFrom(this.typed());
    this.isWrong.set(!cents);
    if (cents) void this.handlePlan({ cents, every: this.every() });
  }

  protected async handlePlan(plan: { cents: number; every: Rhythm } | null): Promise<void> {
    if (await this.change.run(() => this.api.plan(this.goal().id, plan))) this.changed.emit();
  }
}
