import { arranged, byMonth, centsFrom, type Goal, outlookOf, paceOf, percentOf, savedIn } from './savings';

const NOW = new Date(2026, 2, 15, 12);
const goal = (name: string, target: number, deposits: [string, number][] = [], more: Partial<Goal> = {}): Goal => ({
  id: name,
  name,
  target,
  deadline: null,
  createdAt: '2025-12-01T00:00:00Z',
  isMine: true,
  code: null,
  people: [],
  plan: null,
  deposits: deposits.map(([at, cents], index) => ({
    id: String(index),
    cents,
    note: '',
    at: `${at}T10:00:00`,
    by: null,
    isMine: true,
    isAuto: false,
  })),
  ...more,
});

describe('amounts', () => {
  it('are read to the cent, never through a fraction', () => {
    expect(['1,250.5', '0.1', '$20', '١٠٠', '19.99', '', '-5', '1.234', 'ten'].map(centsFrom)).toEqual([
      125_050,
      10,
      2000,
      10_000,
      1999,
      null,
      null,
      null,
      null,
    ]);
  });
});

describe('how far a goal has come', () => {
  it('never says all of it too soon, nor nothing too late', () => {
    const share = (cents: number) => percentOf(goal('a', 100_000, [['2026-01-01', cents]]));
    expect([share(76_030), share(99_700), share(100_000), share(150_000), share(1), percentOf(goal('b', 100))]).toEqual(
      [76, 99, 100, 100, 1, 0],
    );
  });
  it('takes out what was taken out', () =>
    expect(
      savedIn(
        goal('a', 100, [
          ['2026-01-02', -30],
          ['2026-01-01', 80],
        ]),
      ),
    ).toBe(50));
});

it('adds up twelve months, over every goal', () => {
  const months = byMonth(
    [
      goal('a', 1, [
        ['2026-03-01', 5],
        ['2025-04-30', 7],
        ['2025-03-30', 9],
      ]),
      goal('b', 1, [['2026-03-31', 1]]),
    ],
    NOW,
  );
  expect(months).toHaveLength(12);
  expect([months[0], months.at(-1)]).toEqual([
    { month: '2025-04', cents: 7 },
    { month: '2026-03', cents: 6 },
  ]);
});

describe('the list', () => {
  const goals = [
    goal('Bike', 100, [['2026-01-01', 50]], { deadline: '2026-05-01' }),
    goal('Chair', 100, [], { createdAt: '2026-01-01T00:00:00Z' }),
    goal('Atlas', 100, [['2026-01-01', 100]], { deadline: '2026-04-01' }),
  ];
  const names = (...how: [Parameters<typeof arranged>[1], Parameters<typeof arranged>[2]]) =>
    arranged(goals, ...how).map(({ name }) => name);
  it('shows a kind of them', () =>
    expect([names('progress', 'name'), names('completed', 'name'), names('new', 'name')]).toEqual([
      ['Bike'],
      ['Atlas'],
      ['Chair'],
    ]));
  it('comes in any order', () => {
    expect(names('all', 'recent')[0]).toBe('Chair');
    expect(names('all', 'deadline')).toEqual(['Atlas', 'Bike', 'Chair']);
    expect(names('all', 'least')).toEqual(['Chair', 'Bike', 'Atlas']);
  });
});

describe('the outlook', () => {
  const saver = goal(
    'a',
    120_000,
    [
      ['2026-03-01', 10_000],
      ['2026-02-01', 10_000],
      ['2026-01-01', 10_000],
    ],
    { deadline: '2026-06-14' },
  );
  it('knows the pace, and when it would be done', () => {
    expect(Math.round(paceOf(saver, NOW) / 1000)).toBe(12);
    const { finish, isLate, needed } = outlookOf(saver, NOW, 45_000);
    expect(finish).toBe('2026-05-15');
    expect(isLate).toBe(false);
    expect(needed).toBeGreaterThan(29_000);
    expect(outlookOf(saver, NOW, 10_000).isLate).toBe(true);
  });
  it('has no day for somebody who has stopped', () => {
    const stopped = goal('b', 100, [['2025-10-01', 50]]);
    expect(outlookOf(stopped, NOW)).toEqual({ needed: null, pace: 0, finish: null, isLate: false });
  });
});
