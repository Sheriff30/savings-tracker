import type { Routes } from '@angular/router';

import { guestOnly } from '@/core/session.guards';

/** A route's `title` is a translation key. */
export const routes: Routes = [
  {
    path: 'auth',
    loadComponent: () => import('./layouts/auth-layout').then((m) => m.AuthLayout),
    children: [
      {
        path: 'login',
        title: 'auth.login.title',
        canActivate: [guestOnly],
        loadComponent: () => import('./pages/auth/login').then((m) => m.Login),
      },
      {
        path: 'sign-up',
        title: 'auth.signUp.title',
        canActivate: [guestOnly],
        loadComponent: () => import('./pages/auth/sign-up').then((m) => m.SignUp),
      },
      {
        path: 'forgot-password',
        title: 'auth.forgot.title',
        loadComponent: () => import('./pages/auth/forgot-password').then((m) => m.ForgotPassword),
      },
      // The reset email's link signs the person in, so this page is not for guests only.
      {
        path: 'reset-password',
        title: 'auth.reset.title',
        loadComponent: () => import('./pages/auth/reset-password').then((m) => m.ResetPassword),
      },
    ],
  },
  {
    path: '',
    loadComponent: () => import('./layouts/site-layout').then((m) => m.SiteLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'home.title',
        loadComponent: () => import('./pages/home/home').then((m) => m.Home),
      },
      {
        path: 'goal/:id',
        title: 'goal.tab',
        loadComponent: () => import('./pages/goal/goal').then((m) => m.GoalPage),
      },
      {
        path: 'join/:code',
        title: 'join.tab',
        loadComponent: () => import('./pages/join/join').then((m) => m.Join),
      },
    ],
  },
  { path: '**', title: 'notFound.title', loadComponent: () => import('./pages/not-found').then((m) => m.NotFound) },
];
