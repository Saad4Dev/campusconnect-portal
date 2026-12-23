import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
const keys = JSON.parse(readFileSync(".env.keys.local")).keys;
const db = createClient(
  "https://xsnhwtasvujjqwzytcso.supabase.co",
  keys.find((k) => k.name === "service_role").api_key,
  { auth: { persistSession: false } },
);
const { data, error } = await db.auth.admin.listUsers({ perPage: 1000 });
if (error) throw error;
const users = data.users.filter(
  (u) =>
    u.email?.startsWith("campus-") &&
    u.email.endsWith("@example.com") &&
    String(u.user_metadata.full_name).startsWith("Campus "),
);
const ids =
  (
    await db
      .from("profiles")
      .select("id")
      .in(
        "auth_id",
        users.map((u) => u.id),
      )
  ).data?.map((p) => p.id) || [];
if (ids.length) {
  const { data: subjects } = await db
    .from("subjects")
    .select("id")
    .in("faculty_id", ids);
  const subjectIds = subjects?.map((s) => s.id) || [];
  await db.from("publications").delete().in("author_id", ids);
  await db.from("attendance").delete().in("student_id", ids);
  await db.from("attendance").delete().in("marked_by", ids);
  if (subjectIds.length) {
    await db.from("timetable").delete().in("subject_id", subjectIds);
    await db.from("enrolments").delete().in("subject_id", subjectIds);
    await db.from("subjects").delete().in("id", subjectIds);
  }
  for (const user of users) {
    const files = await db.storage.from("campus-documents").list(user.id);
    if (files.data?.length)
      await db.storage
        .from("campus-documents")
        .remove(files.data.map((f) => user.id + "/" + f.name));
    const r = await db.auth.admin.deleteUser(user.id);
    if (r.error) throw r.error;
  }
  const departments = await db
    .from("departments")
    .select("id")
    .like("name", "QA %");
  const deptIds = departments.data?.map((d) => d.id) || [];
  if (deptIds.length) {
    await db.from("courses").delete().in("department_id", deptIds);
    await db.from("departments").delete().in("id", deptIds);
  }
}
console.log("Removed QA accounts and their test data:", users.length);
