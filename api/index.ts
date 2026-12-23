import {
  listOptions,
  listRecords,
  reportArguments,
} from "../server/pagination.js";
import type { VercelRequest, VercelResponse } from "../server/http.js";
import { z } from "zod";
import {
  authenticate,
  checked,
  client,
  HttpError,
  profileResponse,
} from "../server/core.js";
const credentials = z.object({
  email: z.email().max(254),
  password: z.string().min(8).max(128),
});
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    const path = String(req.query.route || "").replace(/^\/+|\/+$/g, "");
    const method = req.method || "GET";
    const body = req.body || {};
    if (Number(req.headers["content-length"] || 0) > 65536)
      throw new HttpError(413, "Request is too large.");
    if (path === "health")
      return res.json({
        status: "ok",
        accountsConfigured: !!process.env.SUPABASE_URL,
      });
    if (path === "auth/login" && method === "POST") {
      const input = credentials.parse(body);
      const db = client();
      const auth = checked(await db.auth.signInWithPassword(input));
      if (!auth.user || !auth.session)
        throw new HttpError(401, "Check your email and password.");
      const profile = checked(
        await db
          .from("profiles")
          .select("*,departments(name)")
          .eq("auth_id", auth.user.id)
          .single(),
      );
      return res.json({
        token: auth.session.access_token,
        refreshToken: auth.session.refresh_token,
        user: profileResponse(profile, auth.user.email || ""),
      });
    }
    if (path === "auth/register" && method === "POST") {
      const input = credentials
        .extend({ fullName: z.string().trim().min(2).max(120) })
        .parse(body);
      const db = client();
      checked(
        await db.auth.signUp({
          email: input.email,
          password: input.password,
          options: {
            data: { full_name: input.fullName },
            emailRedirectTo:
              (process.env.CAMPUS_APP_URL ||
                "https://campusconnect-portal-mu.vercel.app") +
              "/auth/callback",
          },
        }),
      );
      return res.status(202).json({
        verificationRequired: true,
        message: "Check your email to confirm your account.",
      });
    }
    if (path === "auth/recover" && method === "POST") {
      const { email } = z.object({ email: z.email() }).parse(body);
      checked(
        await client().auth.resetPasswordForEmail(email, {
          redirectTo:
            (process.env.CAMPUS_APP_URL ||
              "https://campusconnect-portal-mu.vercel.app") +
            "/auth/callback?recovery=1",
        }),
      );
      return res.json({
        message: "If an account exists, a reset link is on its way.",
      });
    }
    if (path === "auth/refresh" && method === "POST") {
      const { refreshToken } = z
        .object({ refreshToken: z.string().min(10).max(8192) })
        .parse(body);
      const auth = checked(
        await client().auth.refreshSession({ refresh_token: refreshToken }),
      );
      if (!auth.session) throw new HttpError(401, "Sign in again.");
      return res.json({
        token: auth.session.access_token,
        refreshToken: auth.session.refresh_token,
      });
    }
    const c = await authenticate(req),
      { db, user, profile } = c;
    if (path === "auth/logout" && method === "POST") {
      const response = await fetch(
        process.env.SUPABASE_URL + "/auth/v1/logout?scope=local",
        {
          method: "POST",
          headers: {
            apikey: process.env.SUPABASE_PUBLISHABLE_KEY!,
            Authorization: req.headers.authorization!,
          },
        },
      );
      if (!response.ok && response.status !== 401)
        throw new HttpError(502, "Unable to close the remote session.");
      return res.status(204).end();
    }
    if (path === "auth/me") {
      if (method === "PUT") {
        const input = z
          .object({
            fullName: z.string().trim().min(2).max(120),
            yearOfStudy: z.string().max(30).nullable().optional(),
            division: z.string().max(30).nullable().optional(),
            phoneNumber: z.string().max(30).nullable().optional(),
          })
          .parse(body);
        checked(
          await db
            .from("profiles")
            .update({
              full_name: input.fullName,
              year_of_study: input.yearOfStudy,
              division: input.division,
              phone_number: input.phoneNumber,
            })
            .eq("id", profile.id),
        );
        const updated = checked(
          await db
            .from("profiles")
            .select("*,departments(name)")
            .eq("id", profile.id)
            .single(),
        );
        return res.json(profileResponse(updated, user.email || ""));
      }
      return res.json(profileResponse(profile, user.email || ""));
    }
    if (path === "auth/password" && method === "PUT") {
      const { password } = z
        .object({ password: z.string().min(12).max(128) })
        .parse(body);
      const response = await fetch(process.env.SUPABASE_URL + "/auth/v1/user", {
        method: "PUT",
        headers: {
          apikey: process.env.SUPABASE_PUBLISHABLE_KEY!,
          Authorization: req.headers.authorization!,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password }),
      });
      if (!response.ok)
        throw new HttpError(
          400,
          "Unable to update password. Open a fresh recovery link and use a unique password with at least 12 characters.",
        );
      return res.json({ message: "Password updated." });
    }
    if (path === "admin/roles" && method === "POST") {
      const input = z
        .object({
          targetId: z.number().int().positive(),
          role: z.enum(["STUDENT", "FACULTY", "HOD", "ADMIN"]),
        })
        .parse(body);
      checked(
        await db.rpc("assign_role", {
          target_id: input.targetId,
          new_role: input.role,
        }),
      );
      return res.json({ message: "Role updated." });
    }
    if (path === "dashboard")
      return res.json(checked(await db.rpc("campus_dashboard")));
    if (path === "attendance/report")
      return res.json(
        checked(
          await db.rpc("attendance_report", reportArguments(listOptions(req))),
        ),
      );
    if (path === "notifications")
      return res.json(
        checked(
          await db.rpc("campus_notifications", {
            mark_read: req.query.read === "1",
          }),
        ),
      );
    if (path === "tasks") {
      if (method === "GET")
        return res.json(
          checked(
            await db
              .from("tasks")
              .select("*")
              .order("created_at", { ascending: false }),
          ),
        );
      if (method === "POST") {
        const input = z
          .object({ title: z.string().trim().min(1).max(300) })
          .parse(body);
        return res
          .status(201)
          .json(
            checked(
              await db
                .from("tasks")
                .insert({ title: input.title, owner_id: profile.id })
                .select()
                .single(),
            ),
          );
      }
    }
    const task = path.match(/^tasks\/(\d+)$/);
    if (task) {
      if (method === "DELETE") {
        checked(await db.from("tasks").delete().eq("id", task[1]));
        return res.status(204).end();
      }
      if (method === "PATCH") {
        const input = z.object({ done: z.boolean() }).parse(body);
        return res.json(
          checked(
            await db
              .from("tasks")
              .update(input)
              .eq("id", task[1])
              .select()
              .single(),
          ),
        );
      }
    }
    if (path === "memberships") {
      if (method === "POST") {
        const { departmentId } = z
          .object({ departmentId: z.number().int().positive() })
          .parse(body);
        return res.json(
          checked(
            await db
              .from("membership_requests")
              .insert({ profile_id: profile.id, department_id: departmentId })
              .select()
              .single(),
          ),
        );
      }
      const options = listOptions(req);
      const result = await db
        .from("membership_requests")
        .select("*,profiles(full_name),departments(name)", { count: "exact" })
        .order("id")
        .range(
          (options.page - 1) * options.pageSize,
          options.page * options.pageSize - 1,
        );
      const items = checked(result);
      return res.json(
        req.query.page
          ? {
              items,
              total: result.count || 0,
              page: options.page,
              pageSize: options.pageSize,
            }
          : items,
      );
    }
    if (path === "admin/approve-membership" && method === "POST") {
      const { requestId } = z
        .object({ requestId: z.number().int().positive() })
        .parse(body);
      checked(await db.rpc("approve_membership", { request_id: requestId }));
      return res.json({ message: "Department assigned." });
    }
    if (path === "interactions") {
      if (method === "GET")
        return res.json(checked(await db.from("interactions").select("*")));
      const input = z
        .object({
          publicationId: z.number().int().positive(),
          kind: z.enum([
            "application",
            "registration",
            "saved",
            "reply",
            "notification_read",
          ]),
          content: z.string().max(4000).optional(),
        })
        .parse(body);
      if (method === "DELETE") {
        checked(
          await db
            .from("interactions")
            .delete()
            .eq("publication_id", input.publicationId)
            .eq("kind", input.kind),
        );
        return res.status(204).end();
      }
      return res.json(
        checked(
          await db.rpc("record_interaction", {
            publication_id: input.publicationId,
            interaction_kind: input.kind,
            reply_content: input.content || null,
          }),
        ),
      );
    }
    if (path === "ai/ask" && method === "POST") {
      const { prompt } = z
        .object({ prompt: z.string().trim().min(1).max(4000) })
        .parse(body);
      const attendance = checked(await db.rpc("attendance_report")) as {
        total: number;
        present: number;
        percentage: number;
      };
      const question = prompt.toLowerCase(),
        name = profile.full_name.split(" ")[0];
      const answer = question.includes("attendance")
        ? attendance.total
          ? `${name}, recorded attendance is ${attendance.percentage}% across ${attendance.total} class records. Review Attendance for details.`
          : `${name}, no attendance has been recorded yet. Your subject details will appear once your campus records classes.`
        : question.includes("intern") || question.includes("career")
          ? `${name}, prepare a concise resume, choose one project to showcase and practise explaining your contribution. Explore Career opportunities for openings published by your campus.`
          : `${name}, plan focused 25-minute study sessions around your timetable. Choose one concept, work through practice questions and finish with a short recap. Your resource library contains materials published by your department.`;
      checked(
        await db
          .from("conversations")
          .insert({ owner_id: profile.id, prompt, answer }),
      );
      return res.json({ answer, liveModel: false });
    }
    if (path === "conversations")
      return res.json(
        checked(
          await db
            .from("conversations")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(50),
        ),
      );
    if (path === "admin/academic") {
      if (profile.role !== "ADMIN")
        throw new HttpError(403, "Administrator access required.");
      if (method === "GET") {
        const table = z
          .enum([
            "departments",
            "courses",
            "subjects",
            "enrolments",
            "timetable",
            "profiles",
          ])
          .parse(req.query.table || "departments");
        const options = listOptions(req);
        let query = db
          .from(table)
          .select(
            table === "profiles" ? "id,full_name,role,department_id" : "*",
            { count: "exact" },
          );
        if (options.q) {
          if (table === "enrolments") {
            if (!/^\d+$/.test(options.q))
              return res.json({
                items: [],
                total: 0,
                page: options.page,
                pageSize: options.pageSize,
              });
            query = query.eq("student_id", options.q);
          } else
            query = query.ilike(
              table === "profiles"
                ? "full_name"
                : table === "timetable"
                  ? "room"
                  : "name",
              "%" + options.q.replace(/[\\%_]/g, "\\$&") + "%",
            );
        }
        const result = await (
          table === "enrolments"
            ? query.order("student_id").order("subject_id")
            : query.order("id")
        ).range(
          (options.page - 1) * options.pageSize,
          options.page * options.pageSize - 1,
        );
        return res.json({
          items: checked(result),
          total: result.count || 0,
          page: options.page,
          pageSize: options.pageSize,
        });
      }
      if (method === "DELETE") {
        const input = z
          .object({
            table: z.enum([
              "departments",
              "courses",
              "subjects",
              "enrolments",
              "timetable",
            ]),
            id: z.number().int().positive().optional(),
            student_id: z.number().int().positive().optional(),
            subject_id: z.number().int().positive().optional(),
          })
          .parse(body);
        if (input.table === "enrolments") {
          if (!input.student_id || !input.subject_id)
            throw new HttpError(422, "Select an enrolment.");
          checked(
            await db
              .from(input.table)
              .delete()
              .eq("student_id", input.student_id)
              .eq("subject_id", input.subject_id),
          );
        } else {
          if (!input.id) throw new HttpError(422, "Select a record.");
          checked(await db.from(input.table).delete().eq("id", input.id));
        }
        return res.status(204).end();
      }

      const { table, record } = z
        .discriminatedUnion("table", [
          z.object({
            table: z.literal("departments"),
            record: z.object({ name: z.string().trim().min(2).max(120) }),
          }),
          z.object({
            table: z.literal("courses"),
            record: z.object({
              name: z.string().trim().min(2).max(120),
              department_id: z.number().int().positive(),
            }),
          }),
          z.object({
            table: z.literal("subjects"),
            record: z.object({
              name: z.string().trim().min(2).max(120),
              code: z.string().min(2).max(30),
              course_id: z.number().int().positive(),
              semester: z.number().int().min(1).max(12),
              faculty_id: z.number().int().positive().nullable(),
            }),
          }),
          z.object({
            table: z.literal("enrolments"),
            record: z.object({
              student_id: z.number().int().positive(),
              subject_id: z.number().int().positive(),
            }),
          }),
          z.object({
            table: z.literal("timetable"),
            record: z.object({
              subject_id: z.number().int().positive(),
              day_of_week: z.enum([
                "MONDAY",
                "TUESDAY",
                "WEDNESDAY",
                "THURSDAY",
                "FRIDAY",
                "SATURDAY",
                "SUNDAY",
              ]),
              start_time: z.string().regex(/^\d{2}:\d{2}$/),
              end_time: z.string().regex(/^\d{2}:\d{2}$/),
              room: z.string().min(1).max(100),
              type: z.enum(["LECTURE", "LAB", "EXAM"]),
            }),
          }),
        ])
        .parse(body);
      if (method === "PUT") {
        if (table === "enrolments")
          throw new HttpError(
            422,
            "Remove and recreate an enrolment to change its subject.",
          );
        const id = z
          .number()
          .int()
          .positive()
          .parse((body as { id?: unknown }).id);
        return res.json(
          checked(
            await db
              .from(table)
              .update(record as Record<string, unknown>)
              .eq("id", id)
              .select(),
          ),
        );
      }
      return res.status(201).json(
        checked(
          await db
            .from(table)
            .insert(record as Record<string, unknown>)
            .select(),
        ),
      );
    }
    if (path === "departments")
      return res.json(checked(await db.from("departments").select("*")));
    if (path === "subjects") {
      let query = db.from("subjects").select("*");
      if (profile.role === "FACULTY")
        query = query.eq("faculty_id", profile.id);
      return res.json(checked(await query));
    }
    if (path === "students") {
      let query = db
        .from("profiles")
        .select("id,full_name,year_of_study,division")
        .eq("role", "STUDENT");
      if (req.query.subjectId) {
        const subjectId = z.coerce
          .number()
          .int()
          .positive()
          .parse(req.query.subjectId);
        const enrolments = checked(
          await db
            .from("enrolments")
            .select("student_id")
            .eq("subject_id", subjectId),
        );
        if (!enrolments.length) return res.json([]);
        query = query.in(
          "id",
          enrolments.map((e) => e.student_id),
        );
      }
      return res.json(checked(await query));
    }
    if (path === "timetable/manage") {
      if (!["ADMIN", "HOD"].includes(profile.role))
        throw new HttpError(403, "Department head access required.");
      if (method === "DELETE") {
        const { id } = z
          .object({ id: z.number().int().positive() })
          .parse(body);
        checked(await db.from("timetable").delete().eq("id", id));
        return res.status(204).end();
      }
      const input = z
        .object({
          id: z.number().int().positive().optional(),
          subject_id: z.number().int().positive(),
          day_of_week: z.enum([
            "MONDAY",
            "TUESDAY",
            "WEDNESDAY",
            "THURSDAY",
            "FRIDAY",
            "SATURDAY",
            "SUNDAY",
          ]),
          start_time: z.string().regex(/^\d{2}:\d{2}$/),
          end_time: z.string().regex(/^\d{2}:\d{2}$/),
          room: z.string().trim().min(1).max(100),
          type: z.enum(["LECTURE", "LAB", "EXAM"]),
        })
        .parse(body);
      const { id, ...record } = input;
      const query = id
        ? db.from("timetable").update(record).eq("id", id)
        : db.from("timetable").insert(record);
      return res.json(checked(await query.select().single()));
    }
    if (path === "timetable")
      return res.json(
        checked(
          await db
            .from("timetable")
            .select("*,subjects(name,faculty_id)")
            .order("start_time"),
        ),
      );
    if (path === "attendance/bulk" && method === "POST") {
      const input = z
        .object({
          subjectId: z.number().int().positive(),
          attendanceDate: z.iso.date(),
          entries: z
            .array(
              z.object({
                studentId: z.number().int().positive(),
                status: z.enum(["PRESENT", "ABSENT", "LATE"]),
              }),
            )
            .min(1)
            .max(200),
        })
        .parse(body);
      const rows = input.entries.map((e) => ({
        student_id: e.studentId,
        subject_id: input.subjectId,
        attendance_date: input.attendanceDate,
        status: e.status,
        marked_by: profile.id,
      }));
      return res.json(
        checked(
          await db
            .from("attendance")
            .upsert(rows, {
              onConflict: "student_id,subject_id,attendance_date",
            })
            .select(),
        ),
      );
    }
    if (path === "attendance") {
      if (method === "GET") {
        const result = await listRecords(
          db,
          "attendance_reporting",
          listOptions(req),
        );
        return res.json(
          req.query.page || req.query.export ? result : result.items,
        );
      }
      if (method === "POST") {
        const input = z
          .object({
            studentId: z.number().int().positive(),
            subjectId: z.number().int().positive(),
            attendanceDate: z.iso.date(),
            status: z.enum(["PRESENT", "LATE", "ABSENT"]),
            remarks: z.string().max(1000).nullable().optional(),
          })
          .parse(body);
        return res.json(
          checked(
            await db
              .from("attendance")
              .upsert(
                {
                  student_id: input.studentId,
                  subject_id: input.subjectId,
                  attendance_date: input.attendanceDate,
                  status: input.status,
                  marked_by: profile.id,
                  remarks: input.remarks,
                },
                { onConflict: "student_id,subject_id,attendance_date" },
              )
              .select()
              .single(),
          ),
        );
      }
    }
    if (path === "files/upload" && method === "POST") {
      const input = z
        .object({
          name: z.string().regex(/^[a-zA-Z0-9_.-]{1,120}$/),
          type: z.enum([
            "application/pdf",
            "image/jpeg",
            "image/png",
            "text/plain",
          ]),
        })
        .parse(body);
      const objects = checked(
        await db.storage.from("campus-documents").list(user.id, { limit: 51 }),
      );
      if (objects.length >= 50)
        throw new HttpError(429, "Your 50-file storage allowance is full.");
      return res.json(
        checked(
          await db.storage
            .from("campus-documents")
            .createSignedUploadUrl(
              `${user.id}/${crypto.randomUUID()}-${input.name}`,
            ),
        ),
      );
    }
    if (path === "files/access" && method === "POST") {
      const { name } = z
        .object({ name: z.string().regex(/^[a-zA-Z0-9_.-]{1,200}$/) })
        .parse(body);
      return res.json(
        checked(
          await db.storage
            .from("campus-documents")
            .createSignedUrl(`${user.id}/${name}`, 60),
        ),
      );
    }
    if (path === "files" && method === "DELETE") {
      const { name } = z
        .object({ name: z.string().regex(/^[a-zA-Z0-9_.-]{1,200}$/) })
        .parse(body);
      checked(
        await db.storage
          .from("campus-documents")
          .remove([`${user.id}/${name}`]),
      );
      return res.status(204).end();
    }
    if (path === "files" && method === "GET")
      return res.json(
        checked(await db.storage.from("campus-documents").list(user.id)),
      );
    const kinds: Record<string, string> = {
      notices: "notice",
      resources: "resource",
      opportunities: "opportunity",
      events: "event",
      discussions: "discussion",
      projects: "project",
      alumni: "alumni",
      "lost-found": "lost_found",
    };
    const [resource, id] = path.split("/"),
      kind = kinds[resource];
    if (kind) {
      if (method === "GET") {
        const result = await listRecords(
          db,
          "publications",
          listOptions(req),
          kind,
        );
        return res.json(
          req.query.page || req.query.export ? result : result.items,
        );
      }
      if (method === "POST" || method === "PUT") {
        const input = z
          .object({
            title: z.string().trim().min(1).max(200),
            content: z.string().max(20000).default(""),
            details: z
              .record(z.string().max(40), z.string().max(2000))
              .default({}),
          })
          .parse(body);
        const query =
          method === "POST"
            ? db.from("publications").insert({
                ...input,
                kind,
                author_id: profile.id,
                department_id: profile.department_id,
              })
            : db
                .from("publications")
                .update(input)
                .eq("id", z.coerce.number().int().positive().parse(id))
                .eq("kind", kind);
        return res.json(checked(await query.select().single()));
      }
      if (method === "DELETE") {
        checked(
          await db
            .from("publications")
            .delete()
            .eq("id", z.coerce.number().int().positive().parse(id))
            .eq("kind", kind),
        );
        return res.status(204).end();
      }
    }
    throw new HttpError(404, "This endpoint is not available.");
  } catch (error) {
    if (error instanceof z.ZodError)
      return res.status(422).json({
        message: "Check the supplied fields.",
        issues: error.issues.map((i) => ({
          path: i.path,
          message: i.message,
        })),
      });
    const status = error instanceof HttpError ? error.status : 500;
    if (status === 429) res.setHeader("Retry-After", "60");
    return res.status(status).json({
      message:
        error instanceof HttpError
          ? error.message
          : "Unable to complete this request.",
    });
  }
}
