import "server-only";

import { createClient, PostgrestError, SupabaseClient } from "@supabase/supabase-js";

import {
  Database,
  SupabaseClientError,
  getRequiredEnv,
  throwIfSupabaseError,
} from "@/lib/supabase/types";

let serverClient: SupabaseClient<Database> | null = null;

export function createServerSupabaseClient(): SupabaseClient<Database> {
  if (typeof window !== "undefined") {
    throw new SupabaseClientError(
      "createServerSupabaseClient",
      "Service-role Supabase client is server-only and cannot run in the browser.",
    );
  }

  if (serverClient) {
    return serverClient;
  }

  const supabaseUrl = getRequiredEnv("NEXT_PUBLIC_SUPABASE_URL");
  const serviceRoleKey = getRequiredEnv("SUPABASE_SERVICE_ROLE_KEY");
  const projectRef = getRequiredEnv("SUPABASE_PROJECT_REF");

  serverClient = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: {
        "x-supabase-project-ref": projectRef,
      },
    },
  });

  return serverClient;
}

export function assertServerMutation(error: PostgrestError | null, context: string): void {
  throwIfSupabaseError(error, context);
}
