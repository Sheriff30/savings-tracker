import { CdkMenu, CdkMenuGroup, CdkMenuItemRadio, CdkMenuTrigger } from '@angular/cdk/menu';
import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { GoalsService } from '@/core/goals.service';
import { arranged, byMonth, isComplete, savedIn, SHOWN, type Shown, type Sort, SORTS } from '@/core/savings';
import { GoalForm } from '@/shared/goal-form';
import { LoadFailed } from '@/shared/load-failed';
import { MoneyService } from '@/shared/money.service';
import { AppSpinner, DialogService } from '@/ui';

import { GoalCard } from './goal-card';

@Component({
  selector: 'app-home',
  imports: [
    AppSpinner,
    CdkMenu,
    CdkMenuGroup,
    CdkMenuItemRadio,
    CdkMenuTrigger,
    GoalCard,
    LoadFailed,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './home.html',
})
export class Home {
  private readonly router = inject(Router);
  private readonly dialogs = inject(DialogService);
  protected readonly money = inject(MoneyService);
  protected readonly store = inject(GoalsService);
  // From the address, so that Back comes back to the same list.
  readonly show = input<Shown, unknown>('all', { transform: (value) => SHOWN.find((each) => each === value) ?? 'all' });
  readonly sort = input<Sort, unknown>('recent', {
    transform: (value) => SORTS.find((each) => each === value) ?? 'recent',
  });
  protected readonly shown = SHOWN;
  protected readonly sorts = SORTS;

  private readonly goals = computed(() => this.store.goals() ?? []);
  protected readonly sums = computed(() => {
    const done = this.goals().filter(isComplete).length;
    return {
      total: this.goals().reduce((sum, goal) => sum + savedIn(goal), 0),
      done,
      active: this.goals().length - done,
    };
  });
  protected readonly months = computed(() => {
    const months = byMonth(this.goals(), new Date());
    const most = Math.max(1, ...months.map(({ cents }) => cents));
    return months.map(({ month, cents }) => ({ day: `${month}-01`, cents, share: Math.max(0, cents) / most }));
  });
  protected readonly hasDeposits = computed(() => this.months().some(({ cents }) => cents));
  protected readonly list = computed(() => arranged(this.goals(), this.show(), this.sort()));

  constructor() {
    this.store.open();
  }

  protected handleShow(show: Shown): void {
    void this.router.navigate([], {
      queryParams: { show: show === 'all' ? null : show },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected handleSort(sort: Sort): void {
    void this.router.navigate([], {
      queryParams: { sort: sort === 'recent' ? null : sort },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected handleNew(): void {
    this.dialogs.open<string>(GoalForm).closed.subscribe((id) => {
      if (id) this.store.reload();
    });
  }
}
