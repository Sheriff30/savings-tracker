export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  savings: {
    Tables: {
      deposits: {
        Row: {
          id: string;
          goal_id: string;
          user_id: string;
          cents: number;
          note: string;
          at: string;
          is_auto: boolean;
        };
        Insert: {
          id?: string;
          goal_id: string;
          user_id?: string;
          cents: number;
          note?: string;
          at?: string;
          is_auto?: boolean;
        };
        Update: {
          id?: string;
          goal_id?: string;
          user_id?: string;
          cents?: number;
          note?: string;
          at?: string;
          is_auto?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'deposits_goal_id_fkey';
            columns: ['goal_id'];
            isOneToOne: false;
            referencedRelation: 'goals';
            referencedColumns: ['id'];
          },
        ];
      };
      goals: {
        Row: {
          id: string;
          owner: string;
          name: string;
          target: number;
          deadline: string | null;
          created_at: string;
          code: string | null;
          plan_cents: number | null;
          plan_every: 'week' | 'month' | null;
          plan_next: string | null;
        };
        Insert: {
          id?: string;
          owner?: string;
          name: string;
          target: number;
          deadline?: string | null;
          created_at?: string;
          code?: string | null;
          plan_cents?: number | null;
          plan_every?: 'week' | 'month' | null;
          plan_next?: string | null;
        };
        Update: {
          id?: string;
          owner?: string;
          name?: string;
          target?: number;
          deadline?: string | null;
          created_at?: string;
          code?: string | null;
          plan_cents?: number | null;
          plan_every?: 'week' | 'month' | null;
          plan_next?: string | null;
        };
        Relationships: [];
      };
      greeted: {
        Row: {
          user_id: string;
        };
        Insert: {
          user_id: string;
        };
        Update: {
          user_id?: string;
        };
        Relationships: [];
      };
      members: {
        Row: {
          goal_id: string;
          user_id: string;
          name: string;
          joined_at: string;
        };
        Insert: {
          goal_id: string;
          user_id: string;
          name: string;
          joined_at?: string;
        };
        Update: {
          goal_id?: string;
          user_id?: string;
          name?: string;
          joined_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'members_goal_id_fkey';
            columns: ['goal_id'];
            isOneToOne: false;
            referencedRelation: 'goals';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      invitation: {
        Args: { p_code: string };
        Returns: Json;
      };
      is_in: {
        Args: { p_goal: string };
        Returns: boolean;
      };
      is_owner: {
        Args: { p_goal: string };
        Returns: boolean;
      };
      join_goal: {
        Args: { p_code: string; p_name: string };
        Returns: string;
      };
      leave_goal: {
        Args: { p_goal: string };
        Returns: undefined;
      };
      set_plan: {
        Args: { p_goal: string; p_cents: number; p_every: string };
        Returns: undefined;
      };
      share: {
        Args: { p_goal: string; p_name: string };
        Returns: string;
      };
      start: {
        Args: { p_lang: string };
        Returns: undefined;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
