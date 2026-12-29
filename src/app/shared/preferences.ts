import { Component, computed, inject } from '@angular/core';

import { LanguageService } from '@/core/language.service';
import { AppButton } from '@/ui';

/** The other language, one press away. */
@Component({
  selector: 'app-preferences',
  imports: [AppButton],
  template: `
    <button appButton type="button" variant="ghost" [lang]="other()" (click)="languages.set(other())">
      {{ other() === 'ar' ? 'العربية' : 'English' }}
    </button>
  `,
})
export class Preferences {
  protected readonly languages = inject(LanguageService);
  protected readonly other = computed(() => (this.languages.language() === 'ar' ? 'en' : 'ar'));
}
