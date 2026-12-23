import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";
const f = JSON.parse(readFileSync(".env.qa.local", "utf8")),
  keys = JSON.parse(readFileSync(".env.keys.local", "utf8")).keys;
const db = createClient(
  "https://xsnhwtasvujjqwzytcso.supabase.co",
  keys.find((k) => k.name === "service_role").api_key,
  { auth: { persistSession: false } },
);
const base = process.env.TEST_API_URL || "http://127.0.0.1:8080/api";
const must = (r) => {
  if (r.error) throw r.error;
  return r.data;
};
const date = (i) =>
  new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
if (process.argv.includes("--seed")) {
  must(
    await db
      .from("enrolments")
      .upsert({ student_id: f.accounts[3].profileId, subject_id: f.subjectId }),
  );
  const rows = Array.from({ length: 6107 }, (_, i) => ({
    student_id: f.accounts[2].profileId,
    subject_id: f.subjectId,
    attendance_date: date(i),
    status: i < 1000 ? "PRESENT" : "ABSENT",
    marked_by: f.accounts[1].profileId,
    remarks: i === 0 ? "=SUM(1,2)" : null,
  }));
  for (let i = 0; i < rows.length; i += 500)
    must(
      await db.from("attendance").upsert(rows.slice(i, i + 500), {
        onConflict: "student_id,subject_id,attendance_date",
      }),
    );
  must(
    await db.from("attendance").upsert(
      Array.from({ length: 37 }, (_, i) => ({
        student_id: f.accounts[3].profileId,
        subject_id: f.subjectId,
        attendance_date: date(i),
        status: "PRESENT",
        marked_by: f.accounts[1].profileId,
      })),
      { onConflict: "student_id,subject_id,attendance_date" },
    ),
  );
  must(
    await db.from("publications").insert(
      Array.from({ length: 330 }, (_, i) => ({
        department_id: f.departmentId,
        author_id: f.accounts[0].profileId,
        kind: "resource",
        title:
          i === 0
            ? "QA 100%_literal, marker"
            : `QA resource ${String(i).padStart(4, "0")}`,
        content:
          i === 329 ? "Deep archive marker" : "Report pagination fixture",
        details: {},
        created_at: "2020-01-01T00:00:00Z",
      })),
    ),
  );
  must(
    await db.from("publications").insert(
      Array.from({ length: 260 }, (_, i) => ({
        department_id: f.departmentId,
        author_id: f.accounts[0].profileId,
        kind: "notice",
        title: "QA report notice " + i,
        content: "Reporting test",
      })),
    ),
  );
  must(
    await db.from("departments").insert(
      Array.from({ length: 600 }, (_, i) => ({
        name: "QA reporting department " + f.departmentId + " " + i,
      })),
    ),
  );
  console.log(
    "Seeded isolated stress fixtures: 6,144 attendance rows, 330 resources, 261 notices and 601 QA departments.",
  );
}
await db
  .from("request_limits")
  .delete()
  .in(
    "owner_id",
    f.accounts.map((a) => a.profileId),
  );
must(await db.from('notice_reads').delete().eq('profile_id',f.accounts[2].profileId));
const call = async (path, account = f.accounts[2]) => {
  const r = await fetch(base + path, {
    headers: { Authorization: "Bearer " + account.token },
  });
  const data = await r.json();
  assert.equal(r.status, 200, JSON.stringify(data));
  return data;
};
const page = await call("/attendance?page=1&pageSize=20");
assert.equal(page.total, 6107);
assert.equal(page.items.length, 20);
const next = await call("/attendance?page=2&pageSize=20");
assert.equal(new Set([...page.items, ...next.items].map((r) => r.id)).size, 40);
const last = await call("/attendance?page=306&pageSize=20");
assert.equal(last.items.length, 7);
const report = await call("/attendance/report");
assert.equal(report.total, 6107);
assert.equal(report.present, 1000);
assert.equal(report.percentage, 16);
const dashboard = await call("/dashboard");
assert.equal(dashboard.classes, 6107);
assert.equal(dashboard.attendance, 16);
assert.equal(dashboard.resources, 330);
const filtered = await call("/attendance?page=1&status=ABSENT");
assert.equal(filtered.total, 5107);
assert.equal((await call("/attendance/report?status=ABSENT")).percentage, 0);
assert.equal(
  (await call("/attendance/report?from=" + date(99) + "&to=" + date(0))).total,
  100,
);
assert.equal((await call("/attendance?page=1", f.accounts[3])).total, 37);
assert.equal((await call("/attendance/report", f.accounts[3])).total, 37);
const resources = await call("/resources?page=1");
assert.equal(resources.total, 330);
const resource2 = await call("/resources?page=2");
assert.equal(
  new Set([...resources.items, ...resource2.items].map((r) => r.id)).size,
  40,
);
assert.equal(
  (
    await call(
      "/resources?page=1&q=" + encodeURIComponent("Deep archive marker"),
    )
  ).total,
  1,
);
assert.equal(
  (await call("/resources?page=1&q=" + encodeURIComponent("100%_literal,")))
    .total,
  1,
);
assert.ok(
  (await call("/admin/academic?table=departments&page=1", f.accounts[0]))
    .total >= 601,
);
assert.equal(
  (
    await call(
      "/admin/academic?table=departments&page=30&q=" +
        encodeURIComponent("QA reporting department " + f.departmentId + " "),
      f.accounts[0],
    )
  ).items.length,
  20,
);
assert.equal((await call("/notifications")).unread, 261);
assert.equal((await call("/notifications?read=1")).unread, 0);
for (const query of [
  "page=0",
  "pageSize=1000",
  "status=INVALID",
  "from=2026-12-20&to=2026-12-01",
]) {
  const r = await fetch(base + "/attendance?" + query, {
    headers: { Authorization: "Bearer " + f.accounts[2].token },
  });
  assert.equal(r.status, 422);
}
async function exportRows(path, account = f.accounts[2], insertDuring = false) {
  let after = 0,
    through;
  const rows = [];
  let injected;
  try {
    for (let i = 0; i < 100; i++) {
      const data = await call(
        path +
          (path.includes("?") ? "&" : "?") +
          "export=1&after=" +
          after +
          (through === undefined ? "" : "&through=" + through),
        account,
      );
      through = data.through;
      rows.push(...data.items);
      if (insertDuring && i === 0)
        injected = must(
          await db
            .from("publications")
            .insert({
              department_id: f.departmentId,
              author_id: f.accounts[0].profileId,
              kind: "resource",
              title: "QA concurrent export insert",
              content: "Must not enter an already-started export",
            })
            .select()
            .single(),
        );
      if (data.next === null) break;
      assert.ok(data.next > after);
      after = data.next;
    }
    assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
    return rows;
  } finally {
    if (injected)
      must(await db.from("publications").delete().eq("id", injected.id));
  }
}
assert.equal((await exportRows("/attendance")).length, 6107);
assert.equal((await exportRows("/attendance", f.accounts[3])).length, 37);
assert.equal((await exportRows("/resources", f.accounts[2], true)).length, 330);
assert.equal((await exportRows("/attendance?status=ABSENT")).length, 5107);
assert.equal(
  (await exportRows("/attendance?from=" + date(99) + "&to=" + date(0))).length,
  100,
);
const publicKey = keys.find((k) => k.type === "publishable").api_key;
const anonymous = createClient(
  "https://xsnhwtasvujjqwzytcso.supabase.co",
  publicKey,
  { auth: { persistSession: false } },
);
assert.ok((await anonymous.rpc("attendance_report")).error);
assert.ok((await anonymous.from("attendance_reporting").select("id")).error);
const otherClient = createClient(
  "https://xsnhwtasvujjqwzytcso.supabase.co",
  publicKey,
  {
    auth: { persistSession: false },
    global: { headers: { Authorization: "Bearer " + f.accounts[3].token } },
  },
);
assert.equal(must(await otherClient.rpc("attendance_report")).total, 37);
console.log(
  "PASS: former caps exceeded, exact totals and weighted percentages, stable pages/ties, last page, search, date/status filters, notification counts, admin pagination, full cursor exports, concurrent-insert boundary and account isolation.",
);
