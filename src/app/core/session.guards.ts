import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';

import { SessionService } from './session.service';

/** A page of this app, never another site: `//evil.example` and `https://…` go home instead. */
export const safeNext = (next: string | null | undefined) => (next && /^\/(?![/\\])/.test(next) ? next : '/');

/** For showing the right page only. What a person may read or change is Row Level Security's decision. */
export const guestOnly: CanActivateFn = async ({ queryParamMap }) => {
  const session = inject(SessionService);
  const router = inject(Router);
  await session.ready();
  const user = session.user();
  return !user || user.isGuest || router.parseUrl(safeNext(queryParamMap.get('next')));
};
