import { computed, inject, linkedSignal, resource, Service, signal, untracked } from '@angular/core';

import { GoalsApi } from './goals.api';
import { LanguageService } from './language.service';
import type { Goal } from './savings';

/** The goals, for every page: going from one to its details asks for nothing new. */
@Service()
export class GoalsService {
  private readonly api = inject(GoalsApi);
  private readonly languages = inject(LanguageService);
  private readonly isWanted = signal(false);
  private readonly found = resource({
    params: () => this.isWanted() || undefined,
    loader: () => this.api.all(untracked(this.languages.language)),
  });
  /** The last ones that arrived stay while newer ones are on their way. */
  readonly goals = linkedSignal<Goal[] | undefined, Goal[] | undefined>({
    source: () => (this.found.hasValue() ? this.found.value() : undefined),
    computation: (next, previous) => next ?? previous?.value,
  });
  readonly hasFailed = computed(() => this.found.status() === 'error' && !this.goals());

  /** For a page that shows them. Whoever opens an invitation is asked their name first, and finds that goal alone. */
  open(): void {
    this.isWanted.set(true);
  }

  reload(): void {
    if (this.isWanted()) this.found.reload();
    else this.open();
  }
}
