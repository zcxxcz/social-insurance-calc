import { PostgrestError } from "@supabase/supabase-js";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      cities: {
        Row: {
          id: number;
          city_name: string;
          year: string;
          base_min: number;
          base_max: number;
          rate: number;
        };
        Insert: {
          id: number;
          city_name: string;
          year: string;
          base_min: number;
          base_max: number;
          rate: number;
        };
        Update: {
          id?: number;
          city_name?: string;
          year?: string;
          base_min?: number;
          base_max?: number;
          rate?: number;
        };
        Relationships: [];
      };
      salaries: {
        Row: {
          id: number;
          employee_id: string;
          employee_name: string;
          month: string;
          salary_amount: number;
        };
        Insert: {
          id: number;
          employee_id: string;
          employee_name: string;
          month: string;
          salary_amount: number;
        };
        Update: {
          id?: number;
          employee_id?: string;
          employee_name?: string;
          month?: string;
          salary_amount?: number;
        };
        Relationships: [];
      };
      results: {
        Row: {
          id: number;
          employee_name: string;
          avg_salary: number;
          contribution_base: number;
          company_fee: number;
        };
        Insert: {
          id: number;
          employee_name: string;
          avg_salary: number;
          contribution_base: number;
          company_fee: number;
        };
        Update: {
          id?: number;
          employee_name?: string;
          avg_salary?: number;
          contribution_base?: number;
          company_fee?: number;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export class SupabaseClientError extends Error {
  public readonly context: string;

  constructor(context: string, message: string) {
    super(message);
    this.name = "SupabaseClientError";
    this.context = context;
  }
}

export function getRequiredEnv(name: string): string {
  const value = process.env[name];

  if (!value || value.trim().length === 0) {
    throw new SupabaseClientError(name, `Missing required environment variable: ${name}`);
  }

  return value;
}

export function throwIfSupabaseError(error: PostgrestError | null, context: string): void {
  if (!error) {
    return;
  }

  throw new SupabaseClientError(context, `${context}: ${error.message}`);
}
