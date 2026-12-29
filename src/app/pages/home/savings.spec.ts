import { screen, waitFor, within } from '@testing-library/angular';
import axe from 'axe-core';

import { GoalsApi } from '@/core/goals.api';
import type { Goal } from '@/core/savings';
import { renderApp } from '@testing/render-app';

const goal = (id: string, name: string, target: number, saved: number[], more: Partial<Goal> = {}): Goal => ({
  id,
  name,
  target,
  deadline: '2099-06-01',
  createdAt: `2026-01-0${id}T10:00:00Z`,
  isMine: true,
  code: null,
  people: [],
  plan: null,
  deposits: saved.map((cents, index) => ({
    id: `${id}-${index}`,
    cents,
    note: '',
    at: new Date(Date.now() - index * 86_400_000).toISOString(),
    by: null,
    isMine: true,
    isAuto: false,
  })),
  ...more,
});
const open = async (
  path = '/',
  goals = [
    goal('1', 'Laptop', 250_000, [100_000, 90_000]),
    goal('2', 'Keyboard', 35_000, [35_000]),
    goal('3', 'Chair', 120_000, []),
  ],
) => {
  const done = async () => undefined;
  const api = {
    all: vi.fn(async () => goals),
    add: vi.fn(async () => '9'),
    change: vi.fn(done),
    remove: vi.fn(done),
    deposit: vi.fn(done),
    undo: vi.fn(done),
    plan: vi.fn(done),
    share: vi.fn(async () => 'k3x9'),
    join: vi.fn(async () => '1'),
    leave: vi.fn(done),
    invitation: vi.fn(async (code: string) =>
      code === 'k3x9' ? { id: '1', name: 'Laptop', from: 'Omar', target: 250_000, saved: 190_000, isIn: false } : null,
    ),
  };
  const view = await renderApp(path, { providers: [{ provide: GoalsApi, useValue: api }] });
  return { ...view, api };
};
const names = () =>
  screen.getAllByRole('heading', { level: 3 }).map((title) => title.textContent.replace('Complete', '').trim());

describe('the dashboard', () => {
  it('adds everything up', async () => {
    await open();
    expect(await screen.findByText('$2,250.00')).toBeTruthy();
    expect(screen.getByText('Active goals').nextElementSibling?.textContent).toBe('2');
    expect(screen.getByRole('link', { name: /Laptop\s*76%/ }).getAttribute('href')).toBe('/goal/1');
  });
  it('filters and sorts, and keeps both in the address', async () => {
    const { person, router } = await open();
    await person.click(await screen.findByRole('button', { name: 'Filters' }));
    await person.click(await screen.findByRole('menuitemradio', { name: 'In progress' }));
    await waitFor(() => expect(names()).toEqual(['Laptop']));
    await person.click(screen.getByRole('button', { name: /Filters/ }));
    await person.click(await screen.findByRole('menuitemradio', { name: 'All goals' }));
    await person.click(screen.getByRole('button', { name: 'Sort by' }));
    await person.click(await screen.findByRole('menuitemradio', { name: 'Alphabetical (A–Z)' }));
    await waitFor(() => expect(names()).toEqual(['Chair', 'Keyboard', 'Laptop']));
    expect(router.url).toBe('/?sort=name');
  });
  it('asks for a first goal, and says what is missing in it', async () => {
    const { person, api } = await open('/', []);
    await person.click(await screen.findByRole('button', { name: 'Create your first goal' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'New goal' }));
    await person.type(dialog.getByLabelText(/^Goal name/), 'Bike');
    await person.type(dialog.getByLabelText(/^Target amount/), '0{Enter}');
    expect(await dialog.findByText('Amount must be greater than $0')).toBeTruthy();
    await person.type(dialog.getByLabelText(/^Target amount/), '1,500.50{Enter}');
    await waitFor(() => expect(api.add).toHaveBeenCalledWith({ name: 'Bike', target: 150_050, deadline: null }));
  });
});

describe('a goal', () => {
  it('takes a deposit', async () => {
    const { person, api } = await open('/goal/1');
    expect(await screen.findByText('$600.00 remaining')).toBeTruthy();
    await person.click(screen.getByRole('button', { name: 'Add funds' }));
    expect(api.deposit).not.toHaveBeenCalled();
    await person.type(screen.getByLabelText(/^Amount/), '25');
    await person.type(screen.getByLabelText(/^Note/), 'Tips{Enter}');
    await waitFor(() => expect(api.deposit).toHaveBeenCalledWith('1', 2500, 'Tips'));
    expect(api.all).toHaveBeenCalledTimes(2);
  });
  it('gives money back, but no more than there is', async () => {
    const { person, api } = await open('/goal/1');
    await person.click(await screen.findByRole('button', { name: 'Take money out' }));
    await person.type(screen.getByLabelText(/^Amount/), '5000{Enter}');
    expect(await screen.findByText('There isn’t that much in it.')).toBeTruthy();
    await person.clear(screen.getByLabelText(/^Amount/));
    await person.type(screen.getByLabelText(/^Amount/), '100{Enter}');
    await waitFor(() => expect(api.deposit).toHaveBeenCalledWith('1', -10_000, ''));
  });
  it('starts a plan', async () => {
    const { person, api } = await open('/goal/1');
    const amount = await screen.findByLabelText('Put in by itself');
    await person.clear(amount);
    await person.type(amount, '50');
    await person.selectOptions(screen.getByLabelText('How often'), 'week');
    await person.click(screen.getByRole('button', { name: 'Start' }));
    expect(api.plan).toHaveBeenCalledWith('1', { cents: 5000, every: 'week' });
  });
  it('celebrates a finished one', async () => {
    await open('/goal/2');
    expect(await screen.findByRole('heading', { name: 'Goal Complete' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add funds' })).toBeNull();
  });
  it('asks before it is deleted', async () => {
    const { person, api, router } = await open('/goal/3');
    await person.click(await screen.findByRole('button', { name: 'Delete goal' }));
    await person.click(
      within(await screen.findByRole('dialog', { name: 'Delete Chair?' })).getByRole('button', { name: 'Delete goal' }),
    );
    await waitFor(() => expect(router.url).toBe('/'));
    expect(api.remove).toHaveBeenCalledWith('3');
    expect(names()).not.toContain('Chair');
  });
  it('is not to be edited by a guest in it', async () => {
    await open('/goal/1', [goal('1', 'Trip', 1000, [500], { isMine: false, people: ['Omar', 'Karim'] })]);
    expect(await screen.findByRole('button', { name: 'Leave this goal' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit goal' })).toBeNull();
  });
});

describe('an invitation', () => {
  it('says whose it is, and lets in whoever says their name', async () => {
    const { person, api, router } = await open('/join/k3x9');
    expect(await screen.findByText('Omar is saving for this, and asks you to chip in.')).toBeTruthy();
    await person.click(screen.getByRole('button', { name: 'Save together' }));
    expect(screen.getByRole('alert').textContent).toContain('name');
    await person.type(screen.getByLabelText('Your name'), 'Karim{Enter}');
    await waitFor(() => expect(router.url).toBe('/goal/1'));
    expect(api.join).toHaveBeenCalledWith('k3x9', 'Karim');
  });
  it('says so when it is gone', async () => {
    await open('/join/nope');
    expect(await screen.findByRole('heading', { name: 'This link leads to no goal' })).toBeTruthy();
  });
});

it.each(['/', '/goal/1', '/goal/2'])('has no accessibility problems a machine can find at %s', async (path) => {
  const { container } = await open(path);
  await screen.findAllByRole('heading', { level: 2 });
  const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
  expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([]);
});
