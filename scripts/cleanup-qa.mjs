import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
const keys = JSON.parse(readFileSync(".env.keys.local")).keys;
const db = createClient(
  "https://xsnhwtasvujjqwzytcso.supabase.co",
  keys.find((k) => k.name === "service_role").api_key,
  { auth: { persistSession: false } },
);
const fixture = JSON.parse(readFileSync(".env.qa.local", "utf8"));
const users = fixture.accounts.map((a) => ({ id: a.id }));
const ids = fixture.accounts.map((a) => a.profileId);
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
    .like("name", `QA reporting department ${fixture.departmentId} %`);
  const deptIds = [
    fixture.departmentId,
    ...(departments.data?.map((d) => d.id) || []),
  ];
  if (deptIds.length) {
    await db.from("courses").delete().in("department_id", deptIds);
    await db.from("departments").delete().in("id", deptIds);
  }
}
console.log("Removed QA accounts and their test data:", users.length);
