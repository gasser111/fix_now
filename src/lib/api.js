import { supabase } from "./supabase";
export async function api(path, options = {}) {
  if (!supabase) throw new Error("Supabase is not configured. Add the environment variables first.");
  const { data: { session } } = await supabase.auth.getSession();
  const response = await fetch(path.startsWith("/api") ? path : `/api/${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}), ...(options.headers || {}) },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Something went wrong.");
  return result;
}