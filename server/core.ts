import { createClient } from "@supabase/supabase-js";
import type { VercelRequest } from "./http.js";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}
export function client(token?: string) {
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key)
    throw new HttpError(
      503,
      "Account services are temporarily unavailable. Guest preview is available.",
    );
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: token ? { headers: { Authorization: `Bearer ${token}` } } : {},
  });
}
export function checked<
  T extends { data: unknown; error: { message: string; code?: string } | null; status?: number },
>(result: T): NonNullable<T["data"]> {
  if (result.error && (result.status === 0 || (result.status || 0) >= 500 || ["PGRST000", "PGRST001", "PGRST002", "PGRST003", "08000", "08006", "57P01"].includes(result.error.code || "")))
    throw new HttpError(503, "Campus data is temporarily unavailable. Your account is safe; please try again shortly. Guest preview is still available.", "database_unavailable");
  if (result.error)
    throw new HttpError(
      result.error.message.startsWith("Rate limit")
        ? 429
        : result.error.code === "42501"
          ? 403
          : 400,
      result.error.code === "42501"
        ? "You do not have permission for this action."
        : result.error.message,
    );
  return result.data as NonNullable<T["data"]>;
}
export async function authenticate(req: VercelRequest) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ") || header.length > 8192)
    throw new HttpError(401, "Sign in to continue.");
  const db = client(header.slice(7));
  const { data, error } = await db.auth.getUser(header.slice(7));
  if (error && (!error.status || error.status >= 500))
    throw new HttpError(503, "Account services are temporarily unavailable. Please try again shortly.", "auth_unavailable");
  if (error || !data.user)
    throw new HttpError(401, "Your session expired. Sign in again.");
  const [profileResult, rateResult] = await Promise.all([
    db.from("profiles").select("*,departments(name)").eq("auth_id", data.user.id).single(),
    db.rpc("consume_request", { request_bucket: req.method === "GET" ? "read" : "write" }),
  ]);
  const profile = checked(profileResult);
  checked(rateResult);
  return { db, user: data.user, profile };
}
export type Context = Awaited<ReturnType<typeof authenticate>>;
export function profileResponse(profile: any, email: string) {
  return {
    id: profile.id,
    fullName: profile.full_name,
    email,
    role: profile.role,
    department: profile.departments?.name || "Not assigned",
    yearOfStudy: profile.year_of_study,
    division: profile.division,
    phoneNumber: profile.phone_number,
  };
}
