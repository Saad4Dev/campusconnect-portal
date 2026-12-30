import { z } from "zod";
import { createClient, AuthApiError, type AuthError, type Session, type User } from "@supabase/supabase-js";
import { client, checked, HttpError, profileResponse } from "./core.js";
import type { VercelRequest, VercelResponse } from "./http.js";

export const emailInput = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const newPassword = z.string().min(12, "Use at least 12 characters.").max(128);
const acceptedEmail = { message: "Your request was accepted. Check your inbox for next steps. If you already have an account, you can sign in or reset your password." };
export function appURL() {
  return new URL(process.env.CAMPUS_APP_URL || process.env.APP_URL || "https://campusconnect-portal-mu.vercel.app").origin;
}
export function authFailure(error: AuthError, emailRequest = false): never {
  switch (error.code) {
    case "invalid_credentials": throw new HttpError(401, "The email or password is incorrect.", "invalid_credentials");
    case "email_not_confirmed": throw new HttpError(403, "Confirm your email address before signing in.", "email_not_confirmed");
    case "otp_expired": case "otp_disabled": throw new HttpError(410, "This link has expired or has already been used. Request a new link below.", "link_expired");
    case "over_email_send_rate_limit": case "over_request_rate_limit": case "over_sms_send_rate_limit":
      throw new HttpError(429, "Please wait a minute before trying again. If the limit continues, try again later.", "rate_limited");
    case "weak_password": throw new HttpError(422, "Choose a stronger password with at least 12 characters.", "weak_password");
    case "same_password": throw new HttpError(422, "Choose a password you have not used for this account.", "same_password");
    case "user_already_exists": case "email_exists": throw new HttpError(409, "This address may already have an account. Try signing in or resetting your password.", "account_exists");
  }
  if (error.status === 429) throw new HttpError(429, "Too many requests. Please try again later.", "rate_limited");
  if (!error.status || error.status >= 500) throw new HttpError(503, emailRequest ? "We could not request your email. Please try again shortly or contact your campus administrator." : "Account services are temporarily unavailable. Please try again shortly.", "auth_unavailable");
  throw new HttpError(error.status === 401 ? 401 : 400, "We could not complete this request. Use a fresh email link or try again.", "auth_request_failed");
}
export function serviceClient() {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) throw new HttpError(503, "Invitations are temporarily unavailable. Please contact your campus administrator.");
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}
export async function sessionResponse(session: Session, user: User) {
  const db = client(session.access_token);
  const profile = checked(await db.from("profiles").select("*,departments(name)").eq("auth_id", user.id).single());
  return { token: session.access_token, refreshToken: session.refresh_token, user: profileResponse(profile, user.email || "") };
}
export async function handlePublicAuth(req: VercelRequest, res: VercelResponse, path: string, body: unknown) {
  const method = req.method || "GET";
  if (method !== "POST" || !["auth/login", "auth/register", "auth/recover", "auth/resend", "auth/verify", "auth/session", "auth/refresh", "auth/logout"].includes(path)) return false;
  const db = client();
  if (path === "auth/login") {
    const input = z.object({ email: emailInput, password: z.string().min(1).max(128) }).parse(body);
    const { data, error } = await db.auth.signInWithPassword(input);
    if (error) authFailure(error);
    if (!data.session || !data.user) throw new HttpError(401, "The email or password is incorrect.");
    res.json(await sessionResponse(data.session, data.user)); return true;
  }
  if (path === "auth/register") {
    const input = z.object({ email: emailInput, password: newPassword, fullName: z.string().trim().min(2).max(120) }).parse(body);
    const { error } = await db.auth.signUp({ email: input.email, password: input.password, options: { data: { full_name: input.fullName }, emailRedirectTo: appURL() + "/auth/callback" } });
    if (error && !["user_already_exists", "email_exists"].includes(error.code || "")) authFailure(error, true);
    res.status(202).json({ ...acceptedEmail, verificationRequired: true }); return true;
  }
  if (path === "auth/resend" || path === "auth/recover") {
    const { email } = z.object({ email: emailInput }).parse(body);
    const result = path === "auth/resend"
      ? await db.auth.resend({ type: "signup", email, options: { emailRedirectTo: appURL() + "/auth/callback" } })
      : await db.auth.resetPasswordForEmail(email, { redirectTo: appURL() + "/auth/callback" });
    if (result.error) authFailure(result.error, true);
    res.status(202).json({ message: "Your request was accepted. If this address has an eligible account, check your inbox and spam folder for the next steps.", retryAfter: 60 }); return true;
  }
  if (path === "auth/verify") {
    const input = z.object({ tokenHash: z.string().min(10).max(512), type: z.enum(["signup", "recovery", "invite", "email", "email_change"]) }).parse(body);
    const { data, error } = await db.auth.verifyOtp({ token_hash: input.tokenHash, type: input.type });
    if (error) authFailure(error);
    if (!data.session || !data.user) throw new HttpError(410, "This link is no longer valid. Request a new one.", "link_expired");
    res.json({ ...await sessionResponse(data.session, data.user), flow: input.type }); return true;
  }
  if (path === "auth/session") {
    const input = z.object({ accessToken: z.string().min(20).max(8192), refreshToken: z.string().min(10).max(8192) }).parse(body);
    const identity = await db.auth.getUser(input.accessToken);
    if (identity.error && (!identity.error.status || identity.error.status >= 500)) authFailure(identity.error);
    if (identity.error || !identity.data.user) throw new HttpError(410, "This link has expired. Request a new one.", "link_expired");
    const { data, error } = await db.auth.refreshSession({ refresh_token: input.refreshToken });
    if (error) authFailure(error);
    if (!data.session || !data.user || data.user.id !== identity.data.user.id) throw new HttpError(401, "This email session is not valid. Request a new link.");
    res.json(await sessionResponse(data.session, data.user)); return true;
  }
  if (path === "auth/refresh") {
    const { refreshToken } = z.object({ refreshToken: z.string().min(10).max(8192) }).parse(body);
    const { data, error } = await db.auth.refreshSession({ refresh_token: refreshToken });
    if (error && (!error.status || error.status >= 500)) throw new HttpError(503, "Account services are temporarily unavailable. Please try again shortly.", "auth_unavailable");
    if (error || !data.session) throw new HttpError(401, "Your session has expired. Please sign in again.", "session_expired");
    res.json({ token: data.session.access_token, refreshToken: data.session.refresh_token }); return true;
  }
  if (path === "auth/logout") {
    let access = req.headers.authorization?.replace(/^Bearer /, "");
    if (access) {
      let response = await fetch(process.env.SUPABASE_URL + "/auth/v1/logout?scope=local", { method: "POST", headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY!, Authorization: "Bearer " + access } });
      const input = z.object({ refreshToken: z.string().min(10).max(8192).optional() }).parse(body);
      if (response.status === 401 && input.refreshToken) {
        const refreshed = await db.auth.refreshSession({ refresh_token: input.refreshToken });
        access = refreshed.data.session?.access_token;
        if (access) response = await fetch(process.env.SUPABASE_URL + "/auth/v1/logout?scope=local", { method: "POST", headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY!, Authorization: "Bearer " + access } });
      }
      if (!response.ok && response.status !== 401) throw new HttpError(502, "Your device has signed out. The remote session could not be closed; please retry when connected.");
    }
    res.status(204).end(); return true;
  }
  return false;
}

export async function updatePassword(accessToken: string, password: string) {
  // Auth.updateUser requires an SDK session; this API receives a validated bearer token.
  const response = await fetch(process.env.SUPABASE_URL + "/auth/v1/user", {
    method: "PUT", headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY!, Authorization: "Bearer " + accessToken, "Content-Type": "application/json" }, body: JSON.stringify({ password }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    authFailure(new AuthApiError(error.msg || error.message || "Password update failed", response.status, error.code || error.error_code));
  }
}
