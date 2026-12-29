import { inject, Service } from '@angular/core';

import type { Goal, NewGoal, Rhythm } from './savings';
import { SOMEBODY } from './supabase';
import type { Language } from './translations';

export type Invitation = { id: string; name: string; from: string; target: number; saved: number; isIn: boolean };
const COLUMNS =
  'id, owner, name, target, deadline, created_at, code, plan_cents, plan_every, plan_next, members(user_id, name), deposits(id, user_id, cents, note, at, is_auto)';

@Service()
export class GoalsApi {
  private readonly somebody = inject(SOMEBODY);

  /** Every goal there is to see, one's own and those shared. What was due to go in by itself has gone in. */
  async all(language: Language): Promise<Goal[]> {
    const client = await this.somebody();
    const { error: refused } = await client.rpc('start', { p_lang: language });
    if (refused) throw refused;
    const [{ data: who }, { data, error }] = await Promise.all([
      client.auth.getSession(),
      client
        .from('goals')
        .select(COLUMNS)
        .order('created_at', { ascending: false })
        .order('at', { referencedTable: 'deposits', ascending: false }),
    ]);
    if (error) throw error;
    const me = who.session?.user.id;
    return data.map(({ owner, created_at, plan_cents, plan_every, plan_next, members, deposits, ...goal }) => {
      const names = new Map(members.map(({ user_id, name }) => [user_id, name]));
      return {
        ...goal,
        createdAt: created_at,
        isMine: owner === me,
        people: members.map(({ name }) => name),
        plan: plan_cents && plan_every && plan_next ? { cents: plan_cents, every: plan_every, next: plan_next } : null,
        deposits: deposits.map(({ user_id, is_auto, ...deposit }) => ({
          ...deposit,
          isAuto: is_auto,
          isMine: user_id === me,
          by: names.get(user_id) ?? null,
        })),
      };
    });
  }

  async add({ name, target, deadline }: NewGoal): Promise<string> {
    const { data, error } = await (
      await this.somebody()
    )
      .from('goals')
      .insert({ name, target, deadline })
      .select('id')
      .single();
    if (error) throw error;
    return data.id;
  }

  async change(id: string, { name, target, deadline }: NewGoal): Promise<void> {
    const { error } = await (await this.somebody()).from('goals').update({ name, target, deadline }).eq('id', id);
    if (error) throw error;
  }

  async remove(id: string): Promise<void> {
    const { error } = await (await this.somebody()).from('goals').delete().eq('id', id);
    if (error) throw error;
  }

  /** Less than nothing is money taken out. */
  async deposit(goal: string, cents: number, note: string): Promise<void> {
    const { error } = await (await this.somebody()).from('deposits').insert({ goal_id: goal, cents, note });
    if (error) throw error;
  }

  async undo(deposit: string): Promise<void> {
    const { error } = await (await this.somebody()).from('deposits').delete().eq('id', deposit);
    if (error) throw error;
  }

  /** Null stops it. */
  async plan(goal: string, plan: { cents: number; every: Rhythm } | null): Promise<void> {
    const { error } = await (
      await this.somebody()
    ).rpc('set_plan', { p_goal: goal, p_cents: plan?.cents ?? 0, p_every: plan?.every ?? 'month' });
    if (error) throw error;
  }

  async share(goal: string, name: string): Promise<string> {
    const { data, error } = await (await this.somebody()).rpc('share', { p_goal: goal, p_name: name });
    if (error) throw error;
    return data;
  }

  async invitation(code: string): Promise<Invitation | null> {
    const { data, error } = await (await this.somebody()).rpc('invitation', { p_code: code });
    if (error) throw error;
    return data as Invitation | null;
  }

  async join(code: string, name: string): Promise<string> {
    const { data, error } = await (await this.somebody()).rpc('join_goal', { p_code: code, p_name: name });
    if (error) throw error;
    return data;
  }

  async leave(goal: string): Promise<void> {
    const { error } = await (await this.somebody()).rpc('leave_goal', { p_goal: goal });
    if (error) throw error;
  }
}
