/** Money is whole cents everywhere: halves of a cent are how sums stop adding up. */
export type Deposit = {
  id: string;
  cents: number;
  note: string;
  at: string;
  by: string | null;
  isMine: boolean;
  isAuto: boolean;
};
export type Rhythm = 'week' | 'month';
export type Goal = {
  id: string;
  name: string;
  target: number;
  /** A day, by the calendar on the wall: "2026-06-01". */
  deadline: string | null;
  createdAt: string;
  isMine: boolean;
  code: string | null;
  people: string[];
  /** What goes in by itself, and when next. */
  plan: { cents: number; every: Rhythm; next: string } | null;
  /** The newest first. */
  deposits: Deposit[];
};
export type NewGoal = Pick<Goal, 'name' | 'target' | 'deadline'>;

export const MOST = 100_000_000_00;
/** "1,250.5" to cents, or null if it is no amount. Arabic digits too. */
export const centsFrom = (typed: string): number | null => {
  const plain = typed
    .replaceAll(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x06_60))
    .replaceAll('٫', '.')
    .replaceAll(/[\s,$٬]/g, '');
  if (!/^\d+(?:\.\d{0,2})?$/.test(plain)) return null;
  const [whole = '0', part = ''] = plain.split('.');
  const cents = Number(whole) * 100 + Number(part.padEnd(2, '0'));
  return cents <= MOST ? cents : null;
};
export const inDollars = (cents: number) => (cents / 100).toFixed(2);

export const savedIn = ({ deposits }: Pick<Goal, 'deposits'>) => deposits.reduce((sum, { cents }) => sum + cents, 0);
export const isComplete = (goal: Goal) => savedIn(goal) >= goal.target;
/** 99.6% is not all of it yet, and a first dollar is not nothing. */
export const percentOf = (goal: Goal) => {
  const share = (savedIn(goal) / goal.target) * 100;
  if (share >= 100) return 100;
  return share > 0 ? Math.min(99, Math.max(1, Math.round(share))) : 0;
};

export const dayOf = (at: Date | string) => {
  const date = new Date(at);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
};
/** The last twelve months, this one the last, with what went in less what came out. */
export const byMonth = (goals: Goal[], now: Date) => {
  const sums = new Map<string, number>();
  for (const { cents, at } of goals.flatMap(({ deposits }) => deposits)) {
    const month = dayOf(at).slice(0, 7);
    sums.set(month, (sums.get(month) ?? 0) + cents);
  }
  return Array.from({ length: 12 }, (_, index) => {
    const month = dayOf(new Date(now.getFullYear(), now.getMonth() - 11 + index, 1)).slice(0, 7);
    return { month, cents: sums.get(month) ?? 0 };
  });
};

export const SHOWN = ['all', 'progress', 'completed', 'new'] as const;
export type Shown = (typeof SHOWN)[number];
export const SORTS = ['recent', 'deadline', 'most', 'least', 'amount', 'name'] as const;
export type Sort = (typeof SORTS)[number];
export const arranged = (goals: Goal[], shown: Shown, sort: Sort) => {
  const kept = goals.filter((goal) => {
    if (shown === 'all') return true;
    if (shown === 'completed') return isComplete(goal);
    return !isComplete(goal) && (shown === 'new') === (savedIn(goal) === 0);
  });
  const share = (goal: Goal) => savedIn(goal) / goal.target;
  const orders: Record<Sort, (a: Goal, b: Goal) => number> = {
    recent: (a, b) => b.createdAt.localeCompare(a.createdAt),
    // One without a deadline can wait the longest.
    deadline: (a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999'),
    most: (a, b) => share(b) - share(a),
    least: (a, b) => share(a) - share(b),
    amount: (a, b) => savedIn(b) - savedIn(a),
    name: (a, b) => a.name.localeCompare(b.name),
  };
  return kept.toSorted(orders[sort]);
};

const DAY = 86_400_000;
const MONTH = 30.44;
const daysTo = (day: string, now: Date) => Math.round((new Date(`${day}T12:00`).getTime() - now.getTime()) / DAY);
export type Outlook = {
  /** What a month would have to bring to make the deadline. */
  needed: number | null;
  /** What a month has brought lately. */
  pace: number;
  /** When it would be done, at a pace. */
  finish: string | null;
  isLate: boolean;
};
/** The last three months say how somebody saves, or as many of them as there have been. */
export const paceOf = (goal: Goal, now: Date) => {
  const first = goal.deposits.at(-1)?.at ?? goal.createdAt;
  const months = Math.min(3, Math.max(1, (now.getTime() - new Date(first).getTime()) / DAY / MONTH));
  const since = now.getTime() - months * MONTH * DAY;
  const lately = goal.deposits
    .filter(({ at }) => new Date(at).getTime() >= since)
    .reduce((sum, { cents }) => sum + cents, 0);
  return Math.max(0, Math.round(lately / months));
};
export const outlookOf = (goal: Goal, now: Date, pace = paceOf(goal, now)): Outlook => {
  const left = goal.target - savedIn(goal);
  const days = goal.deadline ? daysTo(goal.deadline, now) : null;
  const finish = pace > 0 ? dayOf(new Date(now.getTime() + (left / pace) * MONTH * DAY)) : null;
  return {
    needed: days === null ? null : days > 0 ? Math.ceil(left / Math.max(1, days / MONTH)) : left,
    pace,
    finish,
    isLate: goal.deadline !== null && (finish === null || finish > goal.deadline),
  };
};
