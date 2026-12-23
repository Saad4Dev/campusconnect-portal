import { AxiosError, type AxiosAdapter } from "axios";
import { demoAccounts } from "./demoAuth";
import { readStored } from "./storage";
import type {
  AcademicResource,
  AttendanceEntry,
  Notice,
  Opportunity,
  Subject,
  TimetableEntry,
  UserProfile,
} from "../types";
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE !== "false";
const KEY = "campusconnect_demo_v2";
const date = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};
export const subjects: Subject[] = [
  "Data Structures",
  "Database Systems",
  "Computer Networks",
  "Software Engineering",
  "Applied Mathematics",
].map((name, i) => ({
  id: i + 1,
  code: `CS30${i + 1}`,
  name,
  semester: 5,
  facultyName: [
    "Dr. Meera Iyer",
    "Prof. Arjun Rao",
    "Dr. Nisha Patel",
    "Prof. Kabir Shah",
    "Dr. Riya Sen",
  ][i],
}));
type RecordEntry = AttendanceEntry & { studentId: number; subjectId: number };
type DemoStore = {
  users: UserProfile[];
  credentials: Record<string, string>;
  notices: Notice[];
  resources: AcademicResource[];
  opportunities: Opportunity[];
  attendance: RecordEntry[];
  timetable: TimetableEntry[];
};
function seed(): DemoStore {
  const users = [
    ...demoAccounts.map((a) => a.user),
    ...[
      "Ishaan Mehta",
      "Sara Khan",
      "Dev Patel",
      "Ananya Rao",
      "Rohan Joshi",
    ].map((fullName, i) => ({
      ...demoAccounts[0].user,
      id: 102 + i,
      fullName,
      email: `student${i + 2}@example.edu`,
    })),
  ];
  return {
    users,
    credentials: {},
    notices: [
      [
        "End-semester examination schedule released",
        `The semester V examination window begins on ${new Date(date(21)).toLocaleDateString("en-IN", {day:"numeric",month:"long"})}. Review the timetable, bring your campus ID, and contact your mentor for accommodation requests.`,
        "EXAM",
        true,
      ],
      [
        `Campus Innovation Week ${new Date().getFullYear()}`,
        "Build something that matters. Join workshops, student showcases, and the 24-hour sustainability hackathon. Registrations close this Friday.",
        "EVENT",
        true,
      ],
      [
        "Library extended hours for exam preparation",
        "The central library and quiet study rooms are open until 10 PM on weekdays. Reserve group rooms at the library desk.",
        "GENERAL",
        false,
      ],
      [
        "Career studio: portfolio review sessions",
        "Meet the placement team on Thursday, 2–4 PM in the Innovation Lab. Bring your resume and a project you are proud of.",
        "PLACEMENT",
        false,
      ],
    ].map(
      ([title, content, category, pinned], i) =>
        ({
          id: i + 1,
          title,
          content,
          category,
          pinned,
          publishedAt: `${date(-i)}T09:00:00`,
          author: "Campus Academic Office",
        }) as Notice,
    ),
    resources: subjects.map((s, i) => ({
      id: i + 1,
      title: `${s.name} · revision guide`,
      description: `Key concepts, guided practice and a revision checklist for ${s.name.toLowerCase()}. Prepared for semester V.`,
      type: i % 2 ? "MANUAL" : "NOTE",
      resourceUrl: "/study-guide.html",
      subjectName: s.name,
      uploadedAt: `${date(-i)}T10:00:00`,
      uploader: s.facultyName,
    })),
    opportunities: [
      {
        title: "Frontend Engineering Intern",
        company: "Studio North",
        type: "INTERNSHIP",
        location: "Bengaluru · Hybrid",
        stipend: "₹25,000 / month",
      },
      {
        title: "Graduate Software Engineer",
        company: "Orbit Technologies",
        type: "PLACEMENT",
        location: "Pune",
        stipend: "₹8–12 LPA",
      },
      {
        title: "Product Design Intern",
        company: "Form & Function",
        type: "INTERNSHIP",
        location: "Remote",
        stipend: "₹20,000 / month",
      },
    ].map(
      (o, i) =>
        ({
          ...o,
          id: i + 1,
          deadline: date(10 + i * 7),
          applyUrl: "/opportunities",
          description:
            "Sample campus opportunity. Collaborate with a small team, solve practical problems and grow through mentorship. Applications are simulated and saved on this device.",
          createdAt: `${date(-3)}T10:00:00`,
        }) as Opportunity,
    ),
    attendance: users
      .filter((u) => u.role === "STUDENT")
      .flatMap((u) =>
        Array.from({ length: 30 }, (_, i) => ({
          id: u.id * 100 + i,
          studentId: u.id,
          subjectId: (i % 5) + 1,
          subject: subjects[i % 5].name,
          date: date(-i - 1),
          status: i % 9 === 0 ? "ABSENT" : i % 13 === 0 ? "LATE" : "PRESENT",
          markedBy: subjects[i % 5].facultyName,
          remarks: null,
        })),
      ),
    timetable: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"].flatMap(
      (day, di) =>
        subjects
          .slice(0, 4)
          .map((s, i) => ({
            id: di * 10 + i,
            title: s.name,
            subjectName: s.name,
            facultyName: s.facultyName,
            room: i === 2 ? "Innovation Lab" : `Room ${201 + i}`,
            dayOfWeek: day,
            startTime: `${String(9 + i * 2).padStart(2, "0")}:00`,
            endTime: `${String(10 + i * 2).padStart(2, "0")}:00`,
            type: i === 2 ? "LAB" : "LECTURE",
            audience: "Year 3 · Division A",
          })),
    ),
  };
}
function store() {
  const saved = readStored<DemoStore | null>(KEY, null);
  if (saved?.users?.length && Array.isArray(saved.attendance)) {
    const student = saved.users.find(u => u.id === 101);
    if (student?.fullName === "Aarav Sharma") {
      student.fullName = "Saad Shaikh";
      localStorage.setItem(KEY, JSON.stringify(saved));
    }
    return saved;
  }
  const s = seed();
  localStorage.setItem(KEY, JSON.stringify(s));
  return s;
}
async function digest(value: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    ),
  )
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
export const demoAdapter: AxiosAdapter = async (config) => {
  const s = store(),
    path = new URL(config.url || "/", "https://demo.local"),
    method = config.method || "get";
  const body =
    typeof config.data === "string"
      ? JSON.parse(config.data)
      : config.data || {};
  const token = localStorage.getItem("campusconnect_token") || "";
  let user = s.users.find((u) => token === `demo:${u.id}`);
  const fail = (message: string, status = 400): never => {
    throw new AxiosError(message, String(status), config, undefined, {
      data: { message },
      status,
      statusText: message,
      headers: {},
      config,
    });
  };
  const reply = (data: unknown) => ({
    data,
    status: 200,
    statusText: "OK",
    headers: {},
    config,
  });
  const persist = () => localStorage.setItem(KEY, JSON.stringify(s));
  if (path.pathname === "/auth/login") {
    const account = demoAccounts.find(
      (a) => a.email === body.email && a.password === body.password,
    );
    user = account ? s.users.find((u) => u.id === account.user.id) : undefined;
    if (
      !account &&
      s.credentials[body.email] === (await digest(body.password || ""))
    )
      user = s.users.find((u) => u.email === body.email);
    if (!user) fail("Email or password is incorrect.", 401);
    return reply({ token: `demo:${user!.id}`, user });
  }
  if (path.pathname === "/auth/register") {
    if (
      !body.fullName?.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email) ||
      body.password?.length < 8
    )
      fail("Enter a name, valid email and password of at least 8 characters.");
    if (s.users.some((u) => u.email === body.email))
      fail("This email is already registered.");
    if (!["STUDENT", "FACULTY", "ADMIN", "HOD"].includes(body.role))
      fail("Choose a preview role.");
    user = {
      id: Date.now(),
      fullName: body.fullName,
      email: body.email,
      role: body.role,
      department: "Computer Science",
      yearOfStudy: body.yearOfStudy,
      division: body.division,
      phoneNumber: body.phoneNumber,
    };
    s.users.push(user!);
    s.credentials[body.email] = await digest(body.password);
    persist();
    return reply({ token: `demo:${user!.id}`, user });
  }
  if (!user) fail("Sign in to your preview workspace.", 401);
  if (path.pathname === "/auth/me") {
    if (method === "put") {
      if (!body.fullName?.trim()) fail("Name is required.");
      Object.assign(user!, {
        fullName: body.fullName.trim(),
        phoneNumber: body.phoneNumber,
        division: body.division,
      });
      persist();
    }
    return reply(user);
  }
  const mine =
    user!.role === "STUDENT"
      ? s.attendance.filter((a) => a.studentId === user!.id)
      : s.attendance;
  const analytics = subjects.map((subject) => {
    const rows = mine.filter((a) => a.subjectId === subject.id),
      present = rows.filter((a) => a.status !== "ABSENT").length;
    return {
      subject: subject.name,
      presentCount: present,
      totalClasses: rows.length,
      percentage: rows.length ? Math.round((present / rows.length) * 100) : 0,
    };
  });
  const today = new Date()
    .toLocaleDateString("en-US", { weekday: "long" })
    .toUpperCase();
  if (path.pathname === "/dashboard/summary")
    return reply({
      userName: user!.fullName,
      role: user!.role,
      totalAttendanceEntries: mine.length,
      attendancePercentage: mine.length
        ? Math.round(
            (mine.filter((a) => a.status !== "ABSENT").length / mine.length) *
              100,
          )
        : 0,
      noticeCount: s.notices.length,
      resourceCount: s.resources.length,
      internshipCount: s.opportunities.filter((o) => o.type === "INTERNSHIP")
        .length,
      placementCount: s.opportunities.filter((o) => o.type === "PLACEMENT")
        .length,
      latestNotices: s.notices.slice(0, 3),
      todaysSchedule: s.timetable
        .filter((t) => t.dayOfWeek === today)
        .map((t) => ({ ...t, slot: `${t.startTime} – ${t.endTime}` })),
      topOpportunities: s.opportunities.slice(0, 3),
    });
  if (path.pathname === "/users/students")
    return reply(s.users.filter((u) => u.role === "STUDENT"));
  if (path.pathname === "/users/directory") return reply(s.users);
  if (path.pathname === "/subjects") return reply(subjects);
  if (path.pathname === "/attendance/analytics/my") return reply(analytics);
  if (path.pathname === "/attendance/my") return reply(mine);
  if (path.pathname === "/attendance") {
    if (user!.role === "STUDENT")
      fail("Only staff can manage attendance.", 403);
    if (method === "post") {
      if (
        !s.users.some((u) => u.id === body.studentId && u.role === "STUDENT") ||
        !subjects.some((v) => v.id === body.subjectId) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(body.attendanceDate) ||
        body.attendanceDate > date() ||
        !["PRESENT", "ABSENT", "LATE"].includes(body.status)
      )
        fail("Choose a student, subject, valid date and attendance status.");
      const row = {
        id: Math.max(Date.now(), ...s.attendance.map((a) => a.id + 1)),
        studentId: body.studentId,
        subjectId: body.subjectId,
        subject: subjects.find((v) => v.id === body.subjectId)!.name,
        date: body.attendanceDate,
        status: body.status,
        remarks: body.remarks,
        markedBy: user!.fullName,
      };
      const existing = s.attendance.findIndex(
        (a) =>
          a.studentId === row.studentId &&
          a.subjectId === row.subjectId &&
          a.date === row.date,
      );
      if (existing >= 0) s.attendance[existing] = row;
      else s.attendance.unshift(row);
      persist();
      return reply(row);
    }
    return reply(
      s.attendance.map((a) => ({
        ...a,
        subject: `${s.users.find((u) => u.id === a.studentId)?.fullName || "Student"} · ${a.subject}`,
      })),
    );
  }
  if (path.pathname === "/timetable") {
    const day = path.searchParams.get("day")?.toUpperCase();
    return reply(
      s.timetable.filter(
        (t) => !day || t.dayOfWeek === (day === "TODAY" ? today : day),
      ),
    );
  }
  if (path.pathname === "/ai/ask") {
    const q = String(body.prompt || "").toLowerCase();
    const name = user!.fullName.trim().split(/\s+/)[0];
    const attendance = mine.length ? Math.round(mine.filter(a => a.status !== "ABSENT").length / mine.length * 100) : null;
    const todayClasses = s.timetable.filter(t => t.dayOfWeek === today).sort((a,b) => a.startTime.localeCompare(b.startTime));
    const answer = q.includes("attendance")
      ? attendance === null ? `${name}, you don’t have any attendance records yet. Your subject breakdown will appear in Attendance once classes are recorded.`
        : `${name}, your recorded attendance is ${attendance}%. ${attendance >= 75 ? "You’re meeting the 75% attendance target." : "Focus on attending your upcoming classes to reach the 75% target."} Open Attendance for your subject breakdown.`
      : q.includes("schedule") || q.includes("class") || q.includes("timetable")
        ? todayClasses.length ? `${name}, here’s today’s schedule:\n\n${todayClasses.map(t => `${t.startTime.slice(0,5)}–${t.endTime.slice(0,5)} · ${t.title} · ${t.room} · ${t.facultyName}`).join("\n")}\n\nOpen Timetable to explore the full week.` : `${name}, you have no classes scheduled today. Open Timetable to plan for the week ahead.`
        : q.includes("career") || q.includes("intern")
          ? `${name}, start with one polished project, a concise resume and weekly interview practice. Explore ${s.opportunities.length} campus opportunities in Career opportunities and save the roles that match your interests.`
          : `${name}, try a focused study cycle: review one concept for 20 minutes, solve two practice problems, then explain the idea in your own words. Use the Resource library for subject guides and your timetable to plan revision around classes.`;
    return reply({
      answer,
      liveModel: false,
    });
  }
  const collection = path.pathname.split("/")[1] as
    "notices" | "resources" | "opportunities";
  if (["notices", "resources", "opportunities"].includes(collection)) {
    const rows = s[collection] as Array<
        Notice | AcademicResource | Opportunity
      >,
      id = Number(path.pathname.split("/")[2]);
    if (method === "get") return reply(rows);
    if (user!.role === "STUDENT")
      fail("Only staff can manage campus publications.", 403);
    if (method === "delete") {
      const index = rows.findIndex((r) => r.id === id);
      if (index < 0) fail("Record no longer exists.", 404);
      rows.splice(index, 1);
      persist();
      return reply({ success: true });
    }
    const required =
      collection === "notices"
        ? ["title", "content"]
        : collection === "resources"
          ? ["title", "description", "resourceUrl", "subjectName"]
          : ["title", "company", "location", "description", "deadline"];
    if (required.some((k) => !String(body[k] || "").trim()))
      fail("Complete all required fields before publishing.");
    if (collection === 'opportunities' && (!/^\d{4}-\d{2}-\d{2}$/.test(body.deadline) || Number.isNaN(Date.parse(body.deadline)))) fail('Choose a valid application deadline.');
    for (const k of ["resourceUrl", "applyUrl"])
      if (body[k] && !/^(https?:\/\/|\/[^/])/.test(body[k]))
        fail("Use an http or https URL.");
    const record = {
      ...body,
      id: id || Date.now(),
      author: user!.fullName,
      uploader: user!.fullName,
      uploadedAt: new Date().toISOString(),
      publishedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    if (method === "put") {
      const index = rows.findIndex((r) => r.id === id);
      if (index < 0) fail("Record no longer exists.", 404);
      rows[index] = record;
    } else rows.unshift(record);
    persist();
    return reply(record);
  }
  return fail("This action is unavailable in Preview Mode.", 404);
};
