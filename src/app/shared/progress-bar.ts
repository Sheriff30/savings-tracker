import { Component, input } from '@angular/core';

@Component({
  selector: 'app-progress',
  template: `<span [style.inline-size.%]="percent()"></span>`,
  host: {
    class: 'progress',
    role: 'progressbar',
    '[attr.aria-label]': 'label()',
    '[attr.aria-valuenow]': 'percent()',
    'aria-valuemin': '0',
    'aria-valuemax': '100',
  },
})
export class ProgressBar {
  readonly percent = input.required<number>();
  readonly label = input.required<string>();
}
