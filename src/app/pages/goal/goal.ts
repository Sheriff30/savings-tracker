import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';

import { injectChange } from '@/core/change';
import { GoalsApi } from '@/core/goals.api';
import { GoalsService } from '@/core/goals.service';
import { type Deposit, isComplete, percentOf, savedIn } from '@/core/savings';
import { ToastService } from '@/core/toast.service';
import { GoalForm } from '@/shared/goal-form';
import { LoadFailed } from '@/shared/load-failed';
import { MoneyService } from '@/shared/money.service';
import { ProgressBar } from '@/shared/progress-bar';
import { AppSpinner, DialogService } from '@/ui';

import { DepositForm } from './deposit-form';
import { PlanCard } from './plan-card';
import { TogetherCard } from './together-card';

@Component({
  selector: 'app-goal',
  imports: [AppSpinner, DepositForm, LoadFailed, PlanCard, ProgressBar, RouterLink, TogetherCard, TranslocoDirective],
  templateUrl: './goal.html',
})
export class GoalPage {
  private readonly api = inject(GoalsApi);
  private readonly router = inject(Router);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  private readonly change = injectChange();
  protected readonly store = inject(GoalsService);
  protected readonly money = inject(MoneyService);
  readonly id = input.required<string>();

  protected readonly goal = computed(() => this.store.goals()?.find(({ id }) => id === this.id()));
  protected readonly facts = computed(() => {
    const goal = this.goal();
    if (!goal) return null;
    const saved = savedIn(goal);
    const last = goal.deposits[0]?.at ?? '';
    return {
      saved,
      percent: percentOf(goal),
      left: Math.max(0, goal.target - saved),
      isComplete: isComplete(goal),
      isInTime: goal.deadline !== null && last.slice(0, 10) <= goal.deadline,
    };
  });

  constructor() {
    this.store.open();
  }

  /** When, and who, where there are several. */
  protected about({ at, by }: Deposit): string {
    const day = this.money.day(at);
    return by && (this.goal()?.people.length ?? 0) > 1
      ? this.transloco.translate('history.by', { day, name: by })
      : day;
  }

  protected handleEdit(): void {
    this.dialogs.open<string>(GoalForm, this.goal()).closed.subscribe((id) => {
      if (id) this.store.reload();
    });
  }

  protected handleDelete(): void {
    const goal = this.goal();
    if (!goal) return;
    this.dialogs.confirm({
      title: this.transloco.translate('goal.deleteTitle', { name: goal.name }),
      text: this.transloco.translate('goal.deleteText'),
      action: this.transloco.translate('goal.delete'),
      onConfirm: async () => {
        if (!(await this.change.run(() => this.api.remove(goal.id)))) return;
        await this.router.navigateByUrl('/');
        this.store.goals.update((goals) => goals?.filter(({ id }) => id !== goal.id));
        this.store.reload();
      },
    });
  }

  protected handleUndo(deposit: Deposit): void {
    this.dialogs.confirm({
      title: this.transloco.translate('history.undoTitle'),
      text: this.transloco.translate('history.undoText', { amount: this.money.signed(deposit.cents) }),
      action: this.transloco.translate('common.delete'),
      onConfirm: async () => {
        const isDone = await this.change.run(
          () => this.api.undo(deposit.id),
          (error) => ((error as { message?: string }).message === 'below nothing' ? 'deposit.tooMuch' : undefined),
        );
        if (isDone) this.store.reload();
      },
    });
  }

  protected handleSaved(): void {
    this.store.reload();
    this.toasts.show(this.transloco.translate('deposit.done'));
  }
}
