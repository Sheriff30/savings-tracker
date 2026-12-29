import { screen } from '@testing-library/angular';

import { LINA, renderApp } from '@testing/render-app';

import { safeNext } from './session.guards';

describe('the sign-in page', () => {
  it('is for a guest too, who has no account yet', async () => {
    const { router } = await renderApp('/auth/login', { user: { ...LINA, isGuest: true } });
    expect(router.url).toBe('/auth/login');
  });

  it('never follows a next that leaves the app', () => {
    for (const next of [
      '//evil.example',
      '/\\evil.example',
      'https://evil.example',
      'javascript:alert(1)',
      '',
      undefined,
    ])
      expect(safeNext(next)).toBe('/');
    expect(safeNext('/a?page=2')).toBe('/a?page=2');
  });
});

describe('an address that leads nowhere', () => {
  it('has a page of its own', async () => {
    await renderApp('/nowhere/at/all');
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeTruthy();
  });
});
