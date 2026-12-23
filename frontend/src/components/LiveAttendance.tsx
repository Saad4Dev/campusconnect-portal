import { useCallback, useEffect, useState } from "react";
import { Alert, Button, MenuItem, Stack, TextField } from "@mui/material";
import { AnimatedNumber } from './AnimatedNumber'
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
type Row = {
  id: number;
  student_id: number;
  subject_id: number;
  status: string;
  attendance_date: string;
  subjects: { name: string };
  remarks: string | null;
};
type Student = { id: number; full_name: string };
type Subject = { id: number; name: string };
export function LiveAttendance() {
  const { user } = useAuth();
  const staff = user?.role !== "STUDENT";
  const [rows, setRows] = useState<Row[]>([]),
    [students, setStudents] = useState<Student[]>([]),
    [subjects, setSubjects] = useState<Subject[]>([]),
    [student, setStudent] = useState(""),
    [subject, setSubject] = useState(""),
    [date, setDate] = useState(new Date().toISOString().slice(0, 10)),
    [status, setStatus] = useState("PRESENT"),
    [bulk, setBulk] = useState(false),
    [statuses, setStatuses] = useState<Record<number, string>>({}),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [query, setQuery] = useState("");
  const refresh = useCallback(async () => {
    try {
      const [a, s] = await Promise.all([
        api.get("/attendance"),
        api.get("/subjects"),
      ]);
      setRows(a.data);
      setSubjects(s.data);
      if (staff) setStudents((await api.get("/students")).data);
    } catch {
      setMessage("Unable to load attendance. Please try again.");
    }
  }, [staff]);
  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);
  useEffect(() => {
    if (!staff || !subject) return;
    let active=true;
    api.get('/students', {params:{subjectId:subject}}).then(r=>{if(active){setStudents(r.data);setStudent('');}}).catch(()=>setMessage('Unable to load enrolled students.'));
    return ()=>{active=false;};
  },[staff,subject]);
  const save = async () => {
    setBusy(true);
    try {
      if (bulk) {
        await api.post("/attendance/bulk", {
          subjectId: Number(subject),
          attendanceDate: date,
          entries: students.map((s) => ({
            studentId: s.id,
            status: statuses[s.id] || "PRESENT",
          })),
        });
      } else
        await api.post("/attendance", {
          studentId: Number(student),
          subjectId: Number(subject),
          attendanceDate: date,
          status,
        });
      await refresh();
      setMessage("Attendance saved.");
    } catch {
      setMessage(
        "Unable to save. Confirm students are enrolled in this subject and the date is not in the future.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Stack spacing={3}>
      {message && <Alert severity="info">{message}</Alert>}
      <section className="panel-card" style={{ padding: 24 }}>
        <h2>Subject attendance</h2>
        <p>Calculated from recorded classes · Target 75%</p>
        <div className="subject-attendance-chart">
          {subjects.map((s, index) => {
            const matching = rows.filter((r) => r.subject_id === s.id);
            const pct = matching.length
              ? Math.round(
                  (matching.filter((r) => r.status !== "ABSENT").length /
                    matching.length) *
                    100,
                )
              : 0;
            return (
              <div key={s.id}>
                <div className="subject-attendance-label">
                  <strong>{s.name}</strong>
                  <AnimatedNumber value={pct} suffix="%" delay={index*.1} />
                </div>
                <div
                  className="subject-attendance-track"
                  role="meter"
                  aria-label={s.name + " attendance"}
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className={
                      "attendance-fill " +
                      (pct < 75
                        ? "below-target"
                        : pct < 80
                          ? "near-target"
                          : "")
                    }
                    style={{
                      width: pct + "%",
                      animationDelay: index * 0.1 + "s",
                    }}
                  />
                  <span className="attendance-target" />
                </div>
                <p>{matching.length} class records</p>
              </div>
            );
          })}
          {!subjects.length && <p>Your assigned subjects will appear here.</p>}
        </div>
      </section>
      {staff && (
        <section className="panel-card" style={{ padding: 24 }}>
          <Stack spacing={2}>
            <h2>Mark attendance</h2>
            <Button onClick={() => setBulk(!bulk)}>
              {bulk ? "Single student" : "Bulk attendance"}
            </Button>
            <TextField
              select
              label="Subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            >
              {subjects.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Class date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              slotProps={{
                inputLabel: { shrink: true },
                htmlInput: { max: new Date().toISOString().slice(0, 10) },
              }}
            />
            {bulk ? (
              students.map((s) => (
                <TextField
                  key={s.id}
                  select
                  label={s.full_name}
                  value={statuses[s.id] || "PRESENT"}
                  onChange={(e) =>
                    setStatuses({ ...statuses, [s.id]: e.target.value })
                  }
                >
                  {["PRESENT", "ABSENT", "LATE"].map((v) => (
                    <MenuItem key={v} value={v}>
                      {v}
                    </MenuItem>
                  ))}
                </TextField>
              ))
            ) : (
              <>
                <TextField
                  select
                  label="Student"
                  value={student}
                  onChange={(e) => setStudent(e.target.value)}
                >
                  {students.map((s) => (
                    <MenuItem key={s.id} value={s.id}>
                      {s.full_name}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  select
                  label="Status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {["PRESENT", "ABSENT", "LATE"].map((v) => (
                    <MenuItem key={v} value={v}>
                      {v}
                    </MenuItem>
                  ))}
                </TextField>
              </>
            )}
            <Button
              disabled={busy || !subject || (!bulk && !student)}
              variant="contained"
              onClick={() => void save()}
            >
              {busy ? "Saving…" : "Save attendance"}
            </Button>
          </Stack>
        </section>
      )}
      <section className="panel-card" style={{ padding: 24 }}>
        <div className="flex flex-wrap gap-3">
          <TextField
            label="Filter attendance"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Button
            onClick={() => {
              const csv = [
                "Date,Subject,Student ID,Status",
                ...rows.map((r) =>
                  [
                    r.attendance_date,
                    JSON.stringify(r.subjects?.name || ""),
                    r.student_id,
                    r.status,
                  ].join(","),
                ),
              ].join("\n");
              const u = URL.createObjectURL(
                new Blob([csv], { type: "text/csv" }),
              );
              const a = document.createElement("a");
              a.href = u;
              a.download = "attendance.csv";
              a.click();
              URL.revokeObjectURL(u);
            }}
          >
            Export CSV
          </Button>
        </div>
        {rows
          .filter((r) =>
            (r.subjects?.name + " " + r.attendance_date + " " + r.status)
              .toLowerCase()
              .includes(query.toLowerCase()),
          )
          .map((r) => (
            <article className="list-card" key={r.id}>
              <strong>{r.subjects?.name}</strong>
              <p>
                {r.attendance_date} · {r.status}
                {staff
                  ? " · " +
                    (students.find((s) => s.id === r.student_id)?.full_name ||
                      r.student_id)
                  : ""}
              </p>
            </article>
          ))}
        {!rows.length && <p>No attendance records yet.</p>}
      </section>
    </Stack>
  );
}
