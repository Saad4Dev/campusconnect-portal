import { ProgressRing } from "./ProgressRing";
import { csvCell, downloadFile } from "../lib/reportExport";
import { usePagedRecords, useDebouncedSearch } from "../lib/pagination";
import { RecordPagination } from "./RecordPagination";
import { ExportRecords } from "./ExportRecords";
import { useCallback, useEffect, useState } from "react";
import { Alert, Button, MenuItem, Stack, TextField } from "@mui/material";
import { AnimatedNumber } from "./AnimatedNumber";
import { Save } from "lucide-react";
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
  studentName?: string;
};
type Student = { id: number; full_name: string };
type Subject = { id: number; name: string };
export function LiveAttendance() {
  const { user } = useAuth();
  const staff = user?.role !== "STUDENT";
  const [students, setStudents] = useState<Student[]>([]),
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
  const [historySubject, setHistorySubject] = useState(""),
    [historyStatus, setHistoryStatus] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const search = useDebouncedSearch(query);
  const filters = {
    q: search,
    subjectId: historySubject || undefined,
    status: historyStatus || undefined,
    from: from || undefined,
    to: to || undefined,
  };
  const list = usePagedRecords<Row>("/attendance", filters),
    rows = list.items;
  const [report, setReport] = useState<{
      total: number;
      present: number;
      percentage: number;
      subjects: Array<{
        subjectId: number;
        name: string;
        total: number;
        present: number;
        percentage: number;
      }>;
    }>({ total: 0, present: 0, percentage: 0, subjects: [] }),
    [reportError, setReportError] = useState(""),
    [reportVersion, setReportVersion] = useState(0),
    [readyReport, setReadyReport] = useState("");
  const filterKey = JSON.stringify(filters);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    api
      .get("/attendance/report", {
        params: JSON.parse(filterKey),
        signal: controller.signal,
      })
      .then((r) => {
        if (active) {
          setReport(r.data);
          setReportError("");
          setReadyReport(filterKey + ":" + reportVersion);
        }
      })
      .catch(() => {
        if (active && !controller.signal.aborted)
          setReportError("Unable to calculate the full report.");
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [filterKey, reportVersion]);
  const refresh = useCallback(async () => {
    try {
      setSubjects((await api.get("/subjects")).data);
    } catch {
      setMessage("Unable to load attendance. Please try again.");
    }
  }, []);
  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);
  useEffect(() => {
    if (!staff || !subject) return;
    let active = true;
    api
      .get("/students", { params: { subjectId: subject } })
      .then((r) => {
        if (active) {
          setStudents(r.data);
          setStudent("");
        }
      })
      .catch(() => setMessage("Unable to load enrolled students."));
    return () => {
      active = false;
    };
  }, [staff, subject]);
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
      list.reload();
      setReportVersion((v) => v + 1);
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
        <ProgressRing
          value={report.percentage}
          detail={`${report.total.toLocaleString()} matching class records · 75% target`}
        />
        <h2>Subject attendance</h2>
        <p>
          All matching records · {report.total.toLocaleString()} classes ·{" "}
          {report.percentage}% overall · Target 75%
        </p>
        {reportError && <Alert severity="error">{reportError}</Alert>}
        <div className="subject-attendance-chart">
          {subjects.map((s, index) => {
            const matching = report.subjects.find((r) => r.subjectId === s.id);
            const pct = matching?.percentage || 0;
            return (
              <div key={s.id} data-motion-chart="horizontal">
                <div className="subject-attendance-label">
                  <strong>{s.name}</strong>
                  <AnimatedNumber value={pct} suffix="%" delay={index * 0.1} />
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
                <p>{matching?.total || 0} class records</p>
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
              onChange={(e) => {
                setSubject(e.target.value);
                setStudents([]);
                setStudent("");
              }}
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
              disabled={
                busy || !subject || (bulk ? !students.length : !student)
              }
              variant="contained"
              loading={busy}
              startIcon={<Save size={17} />}
              onClick={() => void save()}
            >
              {busy ? "Saving…" : "Save attendance"}
            </Button>
          </Stack>
        </section>
      )}
      <section className="panel-card" style={{ padding: 24 }}>
        <div className="report-filters">
          <TextField
            label="Filter attendance"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              list.reset();
            }}
          />
          <TextField
            select
            label="Report subject"
            value={historySubject}
            onChange={(e) => {
              setHistorySubject(e.target.value);
              list.reset();
            }}
          >
            <MenuItem value="">All subjects</MenuItem>
            {subjects.map((s) => (
              <MenuItem key={s.id} value={s.id}>
                {s.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Report status"
            value={historyStatus}
            onChange={(e) => {
              setHistoryStatus(e.target.value);
              list.reset();
            }}
          >
            <MenuItem value="">All statuses</MenuItem>
            {["PRESENT", "ABSENT", "LATE"].map((s) => (
              <MenuItem key={s} value={s}>
                {s}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="From date"
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              list.reset();
            }}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="To date"
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              list.reset();
            }}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <ExportRecords
            endpoint="/attendance"
            filters={{ ...filters, q: query.trim() }}
            format="csv"
          />
          <Button
            disabled={
              readyReport !== filterKey + ":" + reportVersion ||
              !!reportError ||
              query.trim() !== search
            }
            onClick={() => {
              const rows = [
                ["CampusConnect attendance summary"],
                ["Generated at", new Date().toISOString()],
                ["Search", search],
                [
                  "Subject filter",
                  historySubject
                    ? subjects.find((s) => String(s.id) === historySubject)
                        ?.name
                    : "All subjects",
                ],
                ["Status filter", historyStatus || "All statuses"],
                ["From", from || "All dates"],
                ["To", to || "All dates"],
                [],
                ["Subject", "Class records", "Attended", "Attendance %"],
                ["Overall", report.total, report.present, report.percentage],
                ...report.subjects.map((s) => [
                  s.name,
                  s.total,
                  s.present,
                  s.percentage,
                ]),
              ];
              downloadFile(
                [
                  "\uFEFF" +
                    rows.map((row) => row.map(csvCell).join(",")).join("\r\n"),
                ],
                "text/csv;charset=utf-8",
                "attendance-summary-" +
                  new Date().toISOString().slice(0, 10) +
                  ".csv",
              );
            }}
          >
            Download summary CSV
          </Button>
        </div>
        {list.error && (
          <Alert severity="error">
            {list.error}
            <Button onClick={list.reload}>Retry</Button>
          </Alert>
        )}
        {list.loading && <p role="status">Loading attendance records…</p>}
        <RecordPagination {...list} />
        {rows.map((r) => (
          <article className="list-card" key={r.id}>
            <strong>{r.subjects?.name}</strong>
            <p>
              {r.attendance_date} · {r.status}
              {staff ? " · " + (r.studentName || r.student_id) : ""}
            </p>
          </article>
        ))}
        {!list.loading && !rows.length && (
          <p>No attendance records match these filters.</p>
        )}
      </section>
    </Stack>
  );
}
