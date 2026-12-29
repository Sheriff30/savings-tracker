import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';

import { injectChange } from '@/core/change';
import { GoalsApi } from '@/core/goals.api';
import { GoalsService } from '@/core/goals.service';
import type { Goal } from '@/core/savings';
import { SessionService } from '@/core/session.service';
import { ToastService } from '@/core/toast.service';
import { MoneyService } from '@/shared/money.service';

/** One goal for several people: a trip, a present. Each puts in what they can, and everybody sees it. */
@Component({
  selector: 'app-together-card',
  imports: [TranslocoDirective],
  template: `
    <section *transloco="let t" class="card together" aria-labelledby="together-title">
      <h2 id="together-title">{{ t('together.title') }}</h2>
      @if (goal().people.length) {
        <ul>
          @for (person of people(); track $index) {
            <li>
              <span aria-hidden="true">{{ person.letter }}</span><strong
                ><bdi>{{ person.name }}</bdi></strong
              ><span dir="ltr">{{ money.short(person.cents) }}</span>
            </li>
          }
        </ul>
        @if (goal().isMine) {
          <button type="button" class="btn is-quiet" (click)="handleCopy()">{{ t('together.copy') }}</button>
        } @else {
          <button type="button" class="link" (click)="handleLeave()">{{ t('together.leave') }}</button>
        }
      } @else {
        <p>{{ t('together.text') }}</p>
        <form (submit)="$event.preventDefault(); handleShare()">
          <input
            #box
            type="text"
            dir="auto"
            maxlength="30"
            autocomplete="given-name"
            [value]="name()"
            [placeholder]="t('together.name')"
            [attr.aria-label]="t('together.name')"
            [attr.aria-invalid]="isWrong() || null"
            (input)="name.set(box.value)"
          />
          <button type="submit" class="btn is-quiet">{{ t('together.share') }}</button>
          @if (isWrong()) {
            <p role="alert">{{ t('together.nameFirst') }}</p>
          }
        </form>
      }
    </section>
  `,
})
export class TogetherCard {
  private readonly api = inject(GoalsApi);
  private readonly store = inject(GoalsService);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  private readonly change = injectChange();
  protected readonly money = inject(MoneyService);
  readonly goal = input.required<Goal>();
  readonly changed = output();

  protected readonly name = signal(inject(SessionService).user()?.name ?? '');
  protected readonly isWrong = signal(false);
  protected readonly people = computed(() =>
    this.goal().people.map((name) => ({
      name,
      letter: [...name][0],
      cents: this.goal()
        .deposits.filter(({ by }) => by === name)
        .reduce((sum, { cents }) => sum + cents, 0),
    })),
  );

  protected async handleShare(): Promise<void> {
    this.isWrong.set(!this.name().trim());
    if (this.isWrong()) return;
    let code = '';
    const isDone = await this.change.run(async () => {
      code = await this.api.share(this.goal().id, this.name().trim());
    });
    if (!isDone) return;
    await this.copy(code);
    this.changed.emit();
  }

  protected handleCopy(): void {
    void this.copy(this.goal().code ?? '');
  }

  protected async handleLeave(): Promise<void> {
    if (!(await this.change.run(() => this.api.leave(this.goal().id)))) return;
    await this.router.navigateByUrl('/');
    this.store.reload();
  }

  private async copy(code: string): Promise<void> {
    const link = `${location.origin}/join/${code}`;
    try {
      await navigator.clipboard.writeText(link);
      this.toasts.show(this.transloco.translate('together.copied'));
    } catch {
      this.toasts.show(link);
    }
  }
}
