import { CdkMenuTrigger } from '@angular/cdk/menu';
import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { LucideLanguages, LucideLogIn, LucideLogOut, LucideUserPlus, LucideUserRound } from '@lucide/angular';

import { LanguageService } from '@/core/language.service';
import { SessionService } from '@/core/session.service';
import { ToastService } from '@/core/toast.service';
import { AppMenu, AppMenuItem } from '@/ui';

/** Who this is: a guest, with the way to an account, or a member. What a page adds to it goes inside. */
@Component({
  selector: 'app-account-menu',
  imports: [
    AppMenu,
    AppMenuItem,
    CdkMenuTrigger,
    LucideLanguages,
    LucideLogIn,
    LucideLogOut,
    LucideUserPlus,
    LucideUserRound,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <button
        type="button"
        class="account cursor-pointer focus-ring"
        [attr.aria-label]="member() ? t('account.open', { name: name() }) : t('account.guest')"
        [cdkMenuTriggerFor]="menu"
      >
        @if (member()) {
          <span aria-hidden="true" class="account-letter">{{ letter() }}</span>
        } @else {
          <svg lucideUserRound aria-hidden="true" class="size-5"></svg>
        }
      </button>
      <ng-template #menu>
        <div appMenu [attr.aria-label]="t('account.guest')">
          <div role="none" class="mb-1 max-w-64 border-b border-border-subtle px-2 pt-1 pb-2">
            <p class="truncate text-sm font-medium text-fg">
              <bdi>{{ member() ? name() : t('account.visitor') }}</bdi>
            </p>
            <p class="text-xs text-fg-muted">
              <bdi>{{ member()?.email ?? t('account.visitorHint') }}</bdi>
            </p>
          </div>
          @if (!member()) {
            <button appMenuItem type="button" (chosen)="go('sign-up')">
              <svg lucideUserPlus aria-hidden="true"></svg>
              {{ t('auth.signUp.title') }}
            </button>
            <button appMenuItem type="button" (chosen)="go('login')">
              <svg lucideLogIn aria-hidden="true" class="rtl:-scale-x-100"></svg>
              {{ t('auth.login.title') }}
            </button>
          }
          <button
            appMenuItem
            type="button"
            [attr.lang]="languages.language() === 'ar' ? 'en' : 'ar'"
            (chosen)="handleLanguage()"
          >
            <svg lucideLanguages aria-hidden="true"></svg>
            {{ t('app.other') }}
          </button>
          @if (member()) {
            <button appMenuItem type="button" (chosen)="handleSignOut()">
              <svg lucideLogOut aria-hidden="true" class="rtl:-scale-x-100"></svg>
              {{ t('account.signOut') }}
            </button>
          }
        </div>
      </ng-template>
    </ng-container>
  `,
})
export class AccountMenu {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  protected readonly languages = inject(LanguageService);
  protected readonly member = computed(() => {
    const user = this.session.user();
    return user && !user.isGuest ? user : null;
  });
  protected readonly name = computed(() => this.member()?.name || this.member()?.email || '');
  protected readonly letter = computed(() => [...this.name()][0]);

  constructor() {
    void this.session.ready();
  }

  protected go(page: 'login' | 'sign-up'): void {
    void this.router.navigate(['/auth', page], { queryParams: { next: this.router.url } });
  }

  protected handleLanguage(): void {
    void this.languages.set(this.languages.language() === 'ar' ? 'en' : 'ar');
  }

  protected async handleSignOut(): Promise<void> {
    await this.session.signOut().catch(() => undefined);
    this.toasts.show(this.transloco.translate('account.signedOut'));
  }
}
