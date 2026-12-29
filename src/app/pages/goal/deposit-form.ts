import { Component, computed, inject, input, output, signal } from '@angular/core';
import { form, FormField, FormRoot, maxLength, required, validate } from '@angular/forms/signals';
import { TranslocoDirective } from '@jsverse/transloco';

import { GoalsApi } from '@/core/goals.api';
import { centsFrom, type Goal, savedIn } from '@/core/savings';
import { type Problem, submission } from '@/core/submission';
import { AppButton, AppField, AppFormError, AppInput } from '@/ui';

/** Puts money in, or takes it out: life happens before the deadline does. */
@Component({
  selector: 'app-deposit-form',
  imports: [AppButton, AppField, AppFormError, AppInput, FormField, FormRoot, TranslocoDirective],
  template: `
    <section *transloco="let t" class="card" aria-labelledby="deposit-title">
      <header class="card-head">
        <h2 id="deposit-title">{{ t(isOut() ? 'deposit.outTitle' : 'deposit.title') }}</h2>
        @if (saved() > 0) {
          <button type="button" class="link" (click)="isOut.set(!isOut())">
            {{ t(isOut() ? 'deposit.in' : 'deposit.out') }}
          </button>
        }
      </header>
      <form [formRoot]="form" class="form">
        <app-form-error [kind]="problem()" class="empty:hidden" />
        <app-field [label]="t('deposit.amount')" [control]="form.amount" class="is-money">
          <input
            appInput
            type="text"
            inputmode="decimal"
            dir="ltr"
            autocomplete="off"
            placeholder="0.00"
            [formField]="form.amount"
          />
        </app-field>
        <app-field [label]="t('deposit.note')" [control]="form.note">
          <input
            appInput
            type="text"
            dir="auto"
            autocomplete="off"
            [placeholder]="t(isOut() ? 'deposit.outHint' : 'deposit.hint')"
            [formField]="form.note"
          />
        </app-field>
        <button appButton type="submit" [isBusy]="form().submitting()">
          {{ t(isOut() ? 'deposit.take' : 'deposit.add') }}
        </button>
      </form>
    </section>
  `,
})
export class DepositForm {
  private readonly api = inject(GoalsApi);
  readonly goal = input.required<Goal>();
  readonly added = output();
  protected readonly saved = computed(() => savedIn(this.goal()));
  protected readonly isOut = signal(false);

  private readonly draft = signal({ amount: '', note: '' });
  protected readonly problem = signal<string | undefined>(undefined);
  protected readonly form = form(
    this.draft,
    (path) => {
      required(path.amount);
      validate(path.amount, ({ value }) => {
        if (!value()) return;
        const cents = centsFrom(value());
        if (!cents) return { kind: 'amount' };
        return this.isOut() && cents > this.saved() ? { kind: 'tooMuch' } : undefined;
      });
      maxLength(path.note, 80);
    },
    { submission: submission(this.problem, () => this.handleSubmit()) },
  );

  private async handleSubmit(): Promise<Problem> {
    const { amount, note } = this.draft();
    try {
      await this.api.deposit(this.goal().id, (centsFrom(amount) ?? 0) * (this.isOut() ? -1 : 1), note.trim());
      this.form().reset({ amount: '', note: '' });
      this.isOut.set(false);
      this.added.emit();
      return;
    } catch {
      return { kind: 'connection' };
    }
  }
}
