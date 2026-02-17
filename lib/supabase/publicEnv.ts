import { SupabaseClientError } from "@/lib/supabase/types";

type PublicEnvName = "NEXT_PUBLIC_SUPABASE_URL" | "NEXT_PUBLIC_SUPABASE_ANON_KEY";

function readPublicEnv(name: PublicEnvName): string | undefined {
  if (name === "NEXT_PUBLIC_SUPABASE_URL") {
    return process.env.NEXT_PUBLIC_SUPABASE_URL;
  }

  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
}

export function getRequiredPublicEnv(name: PublicEnvName): string {
  const value = readPublicEnv(name);

  if (!value || value.trim().length === 0) {
    throw new SupabaseClientError(name, `Missing required environment variable: ${name}`);
  }

  return value;
}
