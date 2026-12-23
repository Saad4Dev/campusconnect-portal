import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";
const url = "https://xsnhwtasvujjqwzytcso.supabase.co";
const keys = JSON.parse(readFileSync(".env.keys.local")).keys;
const admin = createClient(
    url,
    keys.find((k) => k.name === "service_role").api_key,
    { auth: { persistSession: false } },
  ),
  client = createClient(
    url,
    keys.find((k) => k.type === "publishable").api_key,
    { auth: { persistSession: false } },
  );
const email = `campus-auth-${crypto.randomUUID()}@example.com`,
  password = "CampusConfirm!" + crypto.randomUUID();
let id;
try {
  const signup = await admin.auth.admin.generateLink({
    type: "signup",
    email,
    password,
    options: { data: { full_name: "Campus Auth QA", role: "ADMIN" } },
  });
  assert.ifError(signup.error);
  id = signup.data.user.id;
  const before = await client.auth.signInWithPassword({ email, password });
  assert.ok(before.error);
  const verified = await client.auth.verifyOtp({
    token_hash: signup.data.properties.hashed_token,
    type: "signup",
  });
  assert.ifError(verified.error);
  assert.ok(verified.data.session);
  const profile = await client.from("profiles").select("role").single();
  assert.ifError(profile.error);
  assert.equal(profile.data.role, "STUDENT");
  const recovery = await admin.auth.admin.generateLink({
    type: "recovery",
    email,
  });
  assert.ifError(recovery.error);
  const resetSession = await client.auth.verifyOtp({
    token_hash: recovery.data.properties.hashed_token,
    type: "recovery",
  });
  assert.ifError(resetSession.error);
  const newPassword = "UpdatedCampus!" + crypto.randomUUID();
  const update = await client.auth.updateUser({ password: newPassword });
  assert.ifError(update.error);
  await client.auth.signOut();
  assert.ifError(
    (await client.auth.signInWithPassword({ email, password: newPassword }))
      .error,
  );
  console.log(
    "PASS: unverified account rejected; signup token confirmation; metadata role escalation rejected; recovery token; password reset; login with changed password. Email delivery itself requires an inbox check.",
  );
} finally {
  if (id) await admin.auth.admin.deleteUser(id);
}
