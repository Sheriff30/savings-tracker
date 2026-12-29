import { inject, InjectionToken } from '@angular/core';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database.types';
import { environment } from '@env';

/** The Supabase project is shared by several apps, each in a schema of its own. */
const SCHEMA = 'savings';

/** Loaded when it is first needed: a visitor reading the public pages never downloads it. */
export const SUPABASE = new InjectionToken('Supabase', {
  factory: () => {
    let client: Promise<SupabaseClient<Database, typeof SCHEMA>> | undefined;
    return () =>
      (client ??= import('@supabase/supabase-js').then(({ createClient }) =>
        createClient<Database, typeof SCHEMA>(environment.supabaseUrl, environment.supabasePublishableKey, {
          db: { schema: SCHEMA },
        }),
      ));
  },
});

/**
 * The database, as somebody. A visitor becomes a guest on the spot, and keeps everything if they sign up later. Several
 * questions at once share one way in, so they never make several guests.
 */
export const SOMEBODY = new InjectionToken('Supabase, as somebody', {
  factory: () => {
    const supabase = inject(SUPABASE);
    let entering: Promise<void> | undefined;
    const enter = async () => {
      const { auth } = await supabase();
      const { data } = await auth.getSession();
      if (data.session) return;
      const { error } = await auth.signInAnonymously();
      if (error) throw error;
    };
    return async () => {
      await (entering ??= enter().finally(() => {
        entering = undefined;
      }));
      return supabase();
    };
  },
});
