import { computed, inject, Service } from '@angular/core';

import { LanguageService } from '@/core/language.service';

const DOLLARS = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const ROUND = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

/** Money and days, as the design writes them. */
@Service()
export class MoneyService {
  private readonly languages = inject(LanguageService);
  private readonly dates = computed(() => {
    const locale = this.languages.language() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US';
    return {
      day: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }),
      due: new Intl.DateTimeFormat(locale === 'en-US' ? 'en-GB' : locale, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      month: new Intl.DateTimeFormat(locale, { month: 'short' }),
      long: new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }),
    };
  });

  /** $1,900.00 */
  full(cents: number): string {
    return DOLLARS.format(cents / 100);
  }

  /** $1,900, unless there are cents to speak of. */
  short(cents: number): string {
    return cents % 100 ? DOLLARS.format(cents / 100) : ROUND.format(cents / 100);
  }

  signed(cents: number): string {
    return `${cents > 0 ? '+' : '−'}${DOLLARS.format(Math.abs(cents) / 100)}`;
  }

  day(value: string, style: 'day' | 'due' | 'month' | 'long' = 'day'): string {
    // A day without a time is that day here, not in Greenwich.
    return this.dates()[style].format(new Date(value.length === 10 ? `${value}T12:00` : value));
  }
}
