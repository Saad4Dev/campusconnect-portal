import { z } from "zod";
import type { VercelRequest } from "./http.js";
import type { Context } from "./core.js";
import { checked } from "./core.js";
const scalar = z.literal("1").optional();
export function listOptions(req: VercelRequest) {
  const q = z
    .object({
      page: z.coerce.number().int().min(1).max(1000000).default(1),
      pageSize: z.coerce.number().int().min(1).max(50).default(20),
      q: z.string().trim().max(200).default(""),
      status: z.enum(["PRESENT", "ABSENT", "LATE"]).optional(),
      subjectId: z.coerce.number().int().positive().optional(),
      from: z.iso.date().optional(),
      to: z.iso.date().optional(),
      export: scalar,
      after: z.coerce.number().int().nonnegative().default(0),
      through: z.coerce.number().int().nonnegative().optional(),
    })
    .parse(req.query);
  if (q.from && q.to && q.from > q.to)
    throw new z.ZodError([
      {
        code: "custom",
        path: ["to"],
        message: "End date must be on or after start date.",
      },
    ]);
  return q;
}
export type ListOptions = ReturnType<typeof listOptions>;
const literalLike = (value: string) =>
  "%" + value.replace(/[\\%_]/g, "\\$&") + "%";
export function filteredQuery(
  db: Context["db"],
  table: string,
  options: ListOptions,
  kind?: string,
  count = false,
) {
  let query = db.from(table).select("*", count ? { count: "exact" } : {});
  if (kind) query = query.eq("kind", kind);
  if (options.q) query = query.ilike("search_text", literalLike(options.q));
  if (table === "attendance_reporting") {
    if (options.status) query = query.eq("status", options.status);
    if (options.subjectId) query = query.eq("subject_id", options.subjectId);
    if (options.from) query = query.gte("attendance_date", options.from);
    if (options.to) query = query.lte("attendance_date", options.to);
  }
  return query;
}
export async function listRecords(
  db: Context["db"],
  table: string,
  options: ListOptions,
  kind?: string,
) {
  const map = (rows: any[]) =>
    table === "attendance_reporting"
      ? rows.map(({ search_text, subject_name, student_name, ...row }) => ({
          ...row,
          subjects: { name: subject_name },
          studentName: student_name,
        }))
      : rows.map(({ search_text, ...row }) => row);
  if (options.export === "1") {
    let through = options.through;
    if (through === undefined) {
      const last = checked(
        await filteredQuery(db, table, options, kind)
          .order("id", { ascending: false })
          .limit(1),
      );
      through = last[0]?.id || 0;
    }
    const result = await filteredQuery(db, table, options, kind)
      .lte("id", through)
      .gt("id", options.after)
      .order("id")
      .limit(table === "publications" ? 50 : 500);
    const rows = checked(result);
    return {
      items: map(rows),
      through,
      next:
        rows.length === (table === "publications" ? 50 : 500)
          ? rows[rows.length - 1].id
          : null,
    };
  }
  const result = await filteredQuery(db, table, options, kind, true)
    .order(
      table === "attendance_reporting" ? "attendance_date" : "created_at",
      { ascending: false },
    )
    .order("id", { ascending: false })
    .range(
      (options.page - 1) * options.pageSize,
      options.page * options.pageSize - 1,
    );
  const rows = checked(result);
  return {
    items: map(rows),
    total: result.count || 0,
    page: options.page,
    pageSize: options.pageSize,
  };
}
export function reportArguments(o: ListOptions) {
  return {
    search_query: o.q,
    subject_filter: o.subjectId ?? null,
    status_filter: o.status ?? null,
    date_from: o.from ?? null,
    date_to: o.to ?? null,
  };
}
