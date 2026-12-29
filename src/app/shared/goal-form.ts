import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, inject, signal } from '@angular/core';
import { form, FormField, FormRoot, maxLength, required, validate } from '@angular/forms/signals';
import { TranslocoDirective } from '@jsverse/transloco';

import { GoalsApi } from '@/core/goals.api';
import { centsFrom, type Goal, inDollars } from '@/core/savings';
import { type Problem, submission } from '@/core/submission';
import { AppButton, AppDialog, AppField, AppFormError, AppInput } from '@/ui';

/** Makes a goal, or changes the one it is given. Closes with its id. */
@Component({
  selector: 'app-goal-form',
  imports: [AppButton, AppDialog, AppField, AppFormError, AppInput, FormField, FormRoot, TranslocoDirective],
  template: `
    <app-dialog *transloco="let t" [title]="t(goal ? 'form.edit' : 'form.new')">
      <form [formRoot]="form" class="form">
        <app-form-error [kind]="problem()" class="empty:hidden" />
        <app-field [label]="t('form.name')" [control]="form.name">
          <input
            appInput
            type="text"
            dir="auto"
            autocomplete="off"
            [placeholder]="t('form.nameHint')"
            [formField]="form.name"
          />
        </app-field>
        <app-field [label]="t('form.target')" [control]="form.target" class="is-money">
          <input
            appInput
            type="text"
            inputmode="decimal"
            dir="ltr"
            autocomplete="off"
            placeholder="0.00"
            [formField]="form.target"
          />
        </app-field>
        <app-field [label]="t('form.deadline')" [control]="form.deadline" class="is-day">
          <input appInput type="date" [formField]="form.deadline" />
        </app-field>
        <div class="form-do">
          <button appButton type="button" variant="outline" (click)="dialog.close()">{{ t('common.cancel') }}</button>
          <button appButton type="submit" [isBusy]="form().submitting()">
            {{ t(goal ? 'form.save' : 'form.create') }}
          </button>
        </div>
      </form>
    </app-dialog>
  `,
})
export class GoalForm {
  private readonly api = inject(GoalsApi);
  protected readonly dialog = inject<DialogRef<string>>(DialogRef);
  protected readonly goal = inject<Goal | null>(DIALOG_DATA, { optional: true });

  private readonly draft = signal({
    name: this.goal?.name ?? '',
    target: this.goal ? inDollars(this.goal.target) : '',
    deadline: this.goal?.deadline ?? '',
  });
  protected readonly problem = signal<string | undefined>(undefined);
  protected readonly form = form(
    this.draft,
    (path) => {
      required(path.name);
      maxLength(path.name, 60);
      required(path.target);
      validate(path.target, ({ value }) => (value() && !centsFrom(value()) ? { kind: 'amount' } : undefined));
    },
    { submission: submission(this.problem, () => this.handleSubmit()) },
  );

  private async handleSubmit(): Promise<Problem> {
    const { name, target, deadline } = this.draft();
    const goal = { name: name.trim(), target: centsFrom(target) ?? 0, deadline: deadline || null };
    if (!goal.name) return { kind: 'required', field: this.form.name };
    try {
      if (this.goal) await this.api.change(this.goal.id, goal);
      this.dialog.close(this.goal?.id ?? (await this.api.add(goal)));
      return;
    } catch {
      return { kind: 'connection' };
    }
  }
}
