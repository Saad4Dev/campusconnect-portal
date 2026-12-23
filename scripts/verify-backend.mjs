import { readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";
const project = "https://xsnhwtasvujjqwzytcso.supabase.co";
const keys = JSON.parse(readFileSync(".env.keys.local", "utf8")).keys;
const admin = createClient(
  project,
  keys.find((k) => k.name === "service_role").api_key,
  { auth: { persistSession: false } },
);
const publicKey = keys.find((k) => k.type === "publishable").api_key;
const accounts = [];
const password = "CampusTest!" + crypto.randomUUID();
for (const role of ["ADMIN", "FACULTY", "STUDENT", "STUDENT"]) {
  const email = `campus-${role.toLowerCase()}-${crypto.randomUUID()}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: "Campus QA " + role, role: "ADMIN" },
  });
  assert.ifError(error);
  accounts.push({ id: data.user.id, email, password, role });
}
writeFileSync(".env.qa-created.local", JSON.stringify(accounts), {
  mode: 0o600,
});
try {
  const { data: dept, error } = await admin
    .from("departments")
    .insert({ name: "QA " + crypto.randomUUID() })
    .select()
    .single();
  assert.ifError(error);
  for (const account of accounts) {
    const { data, error } = await admin
      .from("profiles")
      .update({ role: account.role, department_id: dept.id })
      .eq("auth_id", account.id)
      .select()
      .single();
    assert.ifError(error);
    account.profileId = data.id;
    const result = await fetch("http://127.0.0.1:8080/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: account.email, password }),
    });
    assert.equal(result.status, 200);
    account.token = (await result.json()).token;
  }
  const call = async (account, path, method = "GET", body) =>
    fetch("http://127.0.0.1:8080/api/" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + account.token,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  assert.equal((await fetch("http://127.0.0.1:8080/api/tasks")).status, 401);
  const student = accounts[2],
    other = accounts[3];
  const task = await call(student, "tasks", "POST", {
    title: "Private QA task",
  });
  assert.equal(task.status, 201);
  const t = await task.json();
  const otherTasks = await (await call(other, "tasks")).json();
  assert.equal(otherTasks.length, 0);
  const escalation = await call(student, "admin/roles", "POST", {
    targetId: other.profileId,
    role: "ADMIN",
  });
  assert.notEqual(escalation.status, 200);
  const direct = createClient(project, publicKey, {
    global: { headers: { Authorization: "Bearer " + student.token } },
    auth: { persistSession: false },
  });
  const blocked = await direct
    .from("profiles")
    .update({ role: "ADMIN" })
    .eq("id", student.profileId);
  assert.ok(blocked.error);
  const denied = await call(student, "notices", "POST", {
    title: "Unauthorised notice",
    content: "Must be denied",
  });
  assert.notEqual(denied.status, 200);
  const pub = await call(accounts[0], "notices", "POST", {
    title: "QA announcement",
    content: "Database persistence check",
  });
  assert.equal(pub.status, 200);
  const notices = await (await call(student, "notices")).json();
  assert.equal(notices.length, 1, JSON.stringify(notices));
  const course = await admin
    .from("courses")
    .insert({ name: "QA course", department_id: dept.id })
    .select()
    .single();
  assert.ifError(course.error);
  const subject = await admin
    .from("subjects")
    .insert({
      course_id: course.data.id,
      name: "QA subject",
      code: crypto.randomUUID(),
      semester: 1,
      faculty_id: accounts[1].profileId,
    })
    .select()
    .single();
  assert.ifError(subject.error);
  assert.ifError(
    (
      await admin
        .from("enrolments")
        .insert({ student_id: student.profileId, subject_id: subject.data.id })
    ).error,
  );
  const attendance = {
    studentId: student.profileId,
    subjectId: subject.data.id,
    attendanceDate: new Date().toISOString().slice(0, 10),
    status: "PRESENT",
  };
  assert.equal(
    (await call(accounts[1], "attendance", "POST", attendance)).status,
    200,
  );
  assert.equal(
    (await call(accounts[1], "attendance", "POST", attendance)).status,
    200,
  );
  assert.equal((await (await call(student, "attendance")).json()).length, 1);
  assert.equal((await (await call(other, "attendance")).json()).length, 0);
  const signed = await (
    await call(student, "files/upload", "POST", {
      name: "qa.txt",
      type: "text/plain",
    })
  ).json();
  assert.ok(signed.signedUrl);
  const uploaded = await fetch(signed.signedUrl, {
    method: "PUT",
    headers: { "Content-Type": "text/plain" },
    body: "CampusConnect private upload verification",
  });
  assert.ok(uploaded.ok);
  const files = await (await call(other, "files")).json();
  assert.equal(files.length, 0);
  const refreshClient = createClient(project, publicKey, {
    auth: { persistSession: false },
  });
  const session = await refreshClient.auth.signInWithPassword({
    email: student.email,
    password,
  });
  assert.ifError(session.error);
  const refreshed = await fetch("http://127.0.0.1:8080/api/auth/refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken: session.data.session.refresh_token }),
  });
  assert.equal(refreshed.status, 200);
  writeFileSync(
    ".env.qa.local",
    JSON.stringify({
      accounts,
      departmentId: dept.id,
      courseId: course.data.id,
      subjectId: subject.data.id,
    }),
    { mode: 0o600 },
  );
  console.log(
    "PASS: real login, persistence, student isolation, role escalation denial, staff publishing, attendance upsert, private upload, storage isolation and session refresh.",
  );
} catch (error) {
  console.error("Backend verification failed:", error.message);
  process.exitCode = 1;
}
