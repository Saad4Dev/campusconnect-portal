import { ProgressRing } from "../components/ProgressRing";
import { AnimatedNumber } from "../components/AnimatedNumber";
import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Tabs,
  Tab,
  Chip,
  Pagination,
} from "@mui/material";
import { CheckCircle, XCircle, Clock } from "lucide-react";

import { Panel } from "../components/Panel";
import { PageHeader } from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import { formatDate, humanize } from "../lib/format";
import type {
  AttendanceEntry,
  AttendanceSummary,
  Subject,
  UserProfile,
} from "../types";

const statuses = ["PRESENT", "ABSENT", "LATE"] as const;

/* Subject labels use document flow so every name and percentage remains readable. */
function AttendanceBarChart({ data }: { data: AttendanceSummary[] }) {
  if (!data.length)
    return (
      <Typography color="text.secondary">
        No analytics data available yet.
      </Typography>
    );
  return (
    <div
      className="subject-attendance-chart"
      aria-label="Attendance by subject"
    >
      <ProgressRing
        value={
          data.reduce((n, r) => n + r.totalClasses, 0)
            ? Math.round(
                (data.reduce((n, r) => n + r.presentCount, 0) /
                  data.reduce((n, r) => n + r.totalClasses, 0)) *
                  100,
              )
            : 0
        }
        detail={`${data.length} subjects · 75% attendance target`}
      />
      <div className="attendance-scale" aria-hidden="true">
        {[0, 25, 50, 75, 100].map((value) => (
          <span key={value}>{value}%</span>
        ))}
      </div>
      {data.map((item, index) => (
        <div className="subject-attendance-row" data-motion-chart="horizontal" key={item.subject}>
          <div className="subject-attendance-label">
            <strong>{item.subject}</strong>
            <AnimatedNumber
              value={item.percentage}
              suffix="%"
              delay={index * 0.1}
            />
          </div>
          <div
            className="subject-attendance-track"
            role="meter"
            aria-label={`${item.subject} attendance`}
            aria-valuenow={item.percentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuetext={`${item.presentCount} of ${item.totalClasses} classes attended, ${item.percentage}%`}
          >
            <div
              className={
                item.percentage < 75
                  ? "attendance-fill below-target"
                  : item.percentage < 80
                    ? "attendance-fill near-target"
                    : "attendance-fill"
              }
              style={{
                width: `${Math.min(item.percentage, 100)}%`,
                animationDelay: `${index * 0.1}s`,
              }}
            />
            <span className="attendance-target" />
          </div>
          <p>
            {item.presentCount} attended of {item.totalClasses} classes
            {item.percentage < 75 ? " · Below the 75% target" : ""}
          </p>
        </div>
      ))}
      <p className="attendance-chart-key">
        <span /> Dashed marker: 75% attendance target
      </p>
    </div>
  );
}

/* ── Status Toggle Button ──────────────────────────────────── */
function StatusToggle({
  value,
  onChange,
}: {
  value: "PRESENT" | "ABSENT" | "LATE";
  onChange: (status: "PRESENT" | "ABSENT" | "LATE") => void;
}) {
  const options: {
    key: "PRESENT" | "ABSENT" | "LATE";
    icon: React.ReactNode;
    color: string;
  }[] = [
    { key: "PRESENT", icon: <CheckCircle size={15} />, color: "#34d399" },
    { key: "ABSENT", icon: <XCircle size={15} />, color: "#f87171" },
    { key: "LATE", icon: <Clock size={15} />, color: "#63d6b4" },
  ];
  return (
    <Stack direction="row" spacing={0.5}>
      {options.map((opt) => (
        <button
          key={opt.key}
          type="button"
          aria-pressed={value === opt.key}
          onClick={() => onChange(opt.key)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            padding: "4px 10px",
            borderRadius: 999,
            border:
              value === opt.key
                ? `1.5px solid ${opt.color}`
                : "1.5px solid rgba(255,255,255,0.12)",
            background: value === opt.key ? `${opt.color}22` : "transparent",
            color: value === opt.key ? opt.color : "#a5b8c4",
            fontSize: 11,
            fontWeight: 600,
            cursor: "pointer",
            transition: "all 0.18s ease",
          }}
        >
          {opt.icon}
          {opt.key.charAt(0) + opt.key.slice(1).toLowerCase()}
        </button>
      ))}
    </Stack>
  );
}

/* ── Main Page ─────────────────────────────────────────────── */
export function AttendancePage() {
  const { user } = useAuth();
  const canManage = user?.role !== "STUDENT";

  const [entries, setEntries] = useState<AttendanceEntry[]>([]);
  const [analytics, setAnalytics] = useState<AttendanceSummary[]>([]);
  const [students, setStudents] = useState<UserProfile[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    studentId: "",
    subjectId: "",
    attendanceDate: new Date().toISOString().slice(0, 10),
    status: "PRESENT",
    remarks: "",
  });

  const [bulkSubjectId, setBulkSubjectId] = useState("");
  const [bulkDate, setBulkDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [studentStatuses, setStudentStatuses] = useState<
    Record<number, { status: "PRESENT" | "ABSENT" | "LATE"; remarks: string }>
  >({});
  const [submittingBulk, setSubmittingBulk] = useState(false);
  const [markMode, setMarkMode] = useState<"single" | "bulk">("single");
  const [historyQuery, setHistoryQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [historyPage, setHistoryPage] = useState(1);
  const filteredEntries = useMemo(
    () =>
      entries.filter(
        (entry) =>
          (statusFilter === "ALL" || entry.status === statusFilter) &&
          `${entry.subject} ${entry.markedBy} ${entry.remarks || ""}`
            .toLowerCase()
            .includes(historyQuery.toLowerCase()),
      ),
    [entries, historyQuery, statusFilter],
  );
  const pageCount = Math.max(1, Math.ceil(filteredEntries.length / 5));
  const currentPage = Math.min(historyPage, pageCount);
  const visibleEntries = filteredEntries.slice(
    (currentPage - 1) * 5,
    currentPage * 5,
  );

  const presentCount = useMemo(
    () =>
      Object.values(studentStatuses).filter((s) => s.status === "PRESENT")
        .length,
    [studentStatuses],
  );
  const absentCount = useMemo(
    () =>
      Object.values(studentStatuses).filter((s) => s.status === "ABSENT")
        .length,
    [studentStatuses],
  );
  const lateCount = useMemo(
    () =>
      Object.values(studentStatuses).filter((s) => s.status === "LATE").length,
    [studentStatuses],
  );

  const handleBulkSubmit = async () => {
    if (!bulkSubjectId || !bulkDate) {
      setError("Please select a subject and date.");
      return;
    }
    setSubmittingBulk(true);
    setError("");
    setMessage("");
    try {
      const promises = students.map((student) => {
        const state = studentStatuses[student.id] || {
          status: "PRESENT",
          remarks: "",
        };
        return api.post("/attendance", {
          studentId: student.id,
          subjectId: Number(bulkSubjectId),
          attendanceDate: bulkDate,
          status: state.status,
          remarks: state.remarks,
        });
      });
      await Promise.all(promises);
      setMessage(
        `Bulk attendance recorded successfully for ${students.length} students.`,
      );
      await load();
    } catch {
      setError("Unable to submit bulk attendance.");
    } finally {
      setSubmittingBulk(false);
    }
  };

  const handleStatusChange = (
    studentId: number,
    status: "PRESENT" | "ABSENT" | "LATE",
  ) => {
    setStudentStatuses((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        status,
      },
    }));
  };

  const handleRemarksChange = (studentId: number, remarks: string) => {
    setStudentStatuses((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        remarks,
      },
    }));
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const baseRequests = [
        api.get<AttendanceEntry[]>(
          canManage ? "/attendance" : "/attendance/my",
        ),
        api.get<AttendanceSummary[]>("/attendance/analytics/my"),
      ];

      const privilegedRequests = canManage
        ? [
            api.get<UserProfile[]>("/users/students"),
            api.get<Subject[]>("/subjects"),
          ]
        : [];

      const results = await Promise.all([
        ...baseRequests,
        ...privilegedRequests,
      ]);
      setEntries(results[0].data as AttendanceEntry[]);
      setAnalytics(results[1].data as AttendanceSummary[]);

      if (canManage) {
        const loadedStudents = results[2].data as UserProfile[];
        const initialStatuses: Record<
          number,
          { status: "PRESENT" | "ABSENT" | "LATE"; remarks: string }
        > = {};
        for (const student of loadedStudents) {
          initialStatuses[student.id] = { status: "PRESENT", remarks: "" };
        }
        setStudents(loadedStudents);
        setStudentStatuses(initialStatuses);
        setSubjects(results[3].data as Subject[]);
      }
    } catch {
      setError("Unable to load attendance information.");
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    void load();
  }, [load]);

  const markAttendance = async () => {
    try {
      await api.post("/attendance", {
        studentId: Number(form.studentId),
        subjectId: Number(form.subjectId),
        attendanceDate: form.attendanceDate,
        status: form.status,
        remarks: form.remarks,
      });
      setMessage("Attendance marked successfully.");
      setForm((current) => ({ ...current, remarks: "" }));
      await load();
    } catch {
      setMessage("");
      setError("Unable to mark attendance.");
    }
  };

  if (loading) {
    return (
      <Box className="center-state">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Stack spacing={3}>
      <PageHeader
        eyebrow="Attendance"
        title="Attendance management"
        description="Review daily attendance entries and subject-wise performance analytics."
      />

      {message ? <Alert severity="success">{message}</Alert> : null}
      {error ? <Alert severity="error">{error}</Alert> : null}

      <Grid container spacing={2.5}>
        {/* ── Subject Analytics Panel ── */}
        <Grid size={{ xs: 12, lg: 5 }}>
          <Panel
            title="Subject Analytics"
            subtitle="Attendance health across core subjects"
          >
            <AttendanceBarChart data={analytics} />
          </Panel>
        </Grid>

        {/* ── Attendance History Panel ── */}
        <Grid size={{ xs: 12, lg: 7 }}>
          <Panel
            title={canManage ? "Attendance Register" : "My Attendance History"}
            subtitle={
              canManage
                ? "Recent entries marked by faculty or admin"
                : "Latest attendance updates"
            }
          >
            <Stack spacing={1.5}>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                <TextField
                  fullWidth
                  label="Search attendance"
                  value={historyQuery}
                  onChange={(e) => {
                    setHistoryQuery(e.target.value);
                    setHistoryPage(1);
                  }}
                />
                <TextField
                  select
                  label="Attendance status"
                  value={statusFilter}
                  sx={{ minWidth: 150 }}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setHistoryPage(1);
                  }}
                >
                  {["ALL", "PRESENT", "ABSENT", "LATE"].map((status) => (
                    <MenuItem key={status} value={status}>
                      {humanize(status)}
                    </MenuItem>
                  ))}
                </TextField>
              </Stack>
              <Typography
                variant="body2"
                color="text.secondary"
                aria-live="polite"
              >
                {filteredEntries.length} matching records · Page {currentPage}{" "}
                of {pageCount}
              </Typography>
              {visibleEntries.map((entry, i) => (
                <motion.div
                  key={entry.id}
                  initial={false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i, 5) * 0.03, duration: 0.3 }}
                >
                  <Box className="list-card">
                    <Stack
                      direction="row"
                      sx={{ justifyContent: "space-between", gap: 2 }}
                    >
                      <Box>
                        <Typography sx={{ fontWeight: 700 }}>
                          {entry.subject}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {formatDate(entry.date)} · Marked by {entry.markedBy}
                        </Typography>
                      </Box>
                      <Typography
                        className={`status-pill status-${entry.status.toLowerCase()}`}
                      >
                        {humanize(entry.status)}
                      </Typography>
                    </Stack>
                    {entry.remarks ? (
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ mt: 1 }}
                      >
                        {entry.remarks}
                      </Typography>
                    ) : null}
                  </Box>
                </motion.div>
              ))}
              {filteredEntries.length === 0 && (
                <Typography sx={{ py: 3 }}>
                  No attendance records match these filters. Try a different
                  search or status.
                </Typography>
              )}
              {pageCount > 1 && (
                <Pagination
                  aria-label="Attendance pages"
                  count={pageCount}
                  page={currentPage}
                  onChange={(_, page) => setHistoryPage(page)}
                  size="small"
                />
              )}
            </Stack>
          </Panel>
        </Grid>
      </Grid>

      {/* ── Faculty Attendance Marking Panel ── */}
      {canManage ? (
        <Panel
          title="Mark Attendance"
          subtitle="Create a new attendance entry — single student or bulk roster"
          action={
            <Tabs
              value={markMode}
              onChange={(_e, v) => setMarkMode(v as "single" | "bulk")}
              sx={{
                minHeight: 32,
                "& .MuiTab-root": { minHeight: 32, py: 0.5, fontSize: 12 },
              }}
            >
              <Tab value="single" label="Single" />
              <Tab value="bulk" label="Bulk sheet" />
            </Tabs>
          }
        >
          {markMode === "single" ? (
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 3 }}>
                <TextField
                  select
                  fullWidth
                  label="Student"
                  value={form.studentId}
                  onChange={(event) =>
                    setForm({ ...form, studentId: event.target.value })
                  }
                >
                  {students.map((student) => (
                    <MenuItem key={student.id} value={student.id}>
                      {student.fullName}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 3 }}>
                <TextField
                  select
                  fullWidth
                  label="Subject"
                  value={form.subjectId}
                  onChange={(event) =>
                    setForm({ ...form, subjectId: event.target.value })
                  }
                >
                  {subjects.map((subject) => (
                    <MenuItem key={subject.id} value={subject.id}>
                      {subject.name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 2 }}>
                <TextField
                  fullWidth
                  type="date"
                  label="Date"
                  slotProps={{ inputLabel: { shrink: true } }}
                  value={form.attendanceDate}
                  onChange={(event) =>
                    setForm({ ...form, attendanceDate: event.target.value })
                  }
                />
              </Grid>
              <Grid size={{ xs: 12, md: 2 }}>
                <TextField
                  select
                  fullWidth
                  label="Status"
                  value={form.status}
                  onChange={(event) =>
                    setForm({ ...form, status: event.target.value })
                  }
                >
                  {statuses.map((status) => (
                    <MenuItem key={status} value={status}>
                      {humanize(status)}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 2 }}>
                <Button
                  fullWidth
                  variant="contained"
                  sx={{ height: "100%" }}
                  onClick={() => void markAttendance()}
                  disabled={!form.studentId || !form.subjectId}
                >
                  Save
                </Button>
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  fullWidth
                  label="Remarks"
                  value={form.remarks}
                  onChange={(event) =>
                    setForm({ ...form, remarks: event.target.value })
                  }
                />
              </Grid>
            </Grid>
          ) : (
            /* ── Bulk Attendance Sheet ── */
            <Stack spacing={2}>
              {/* Controls row */}
              <Grid container spacing={2} sx={{ alignItems: "center" }}>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField
                    select
                    fullWidth
                    label="Subject"
                    value={bulkSubjectId}
                    onChange={(e) => setBulkSubjectId(e.target.value)}
                  >
                    {subjects.map((subject) => (
                      <MenuItem key={subject.id} value={subject.id}>
                        {subject.name}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField
                    fullWidth
                    type="date"
                    label="Date"
                    slotProps={{ inputLabel: { shrink: true } }}
                    value={bulkDate}
                    onChange={(e) => setBulkDate(e.target.value)}
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  {/* Live summary pills */}
                  <Stack direction="row" spacing={1}>
                    <Chip
                      label={`✓ ${presentCount} Present`}
                      size="small"
                      sx={{
                        bgcolor: "#34d39922",
                        color: "#34d399",
                        borderColor: "#34d39944",
                        border: "1px solid",
                      }}
                    />
                    <Chip
                      label={`✗ ${absentCount} Absent`}
                      size="small"
                      sx={{
                        bgcolor: "#f8717122",
                        color: "#f87171",
                        borderColor: "#f8717144",
                        border: "1px solid",
                      }}
                    />
                    <Chip
                      label={`⏱ ${lateCount} Late`}
                      size="small"
                      sx={{
                        bgcolor: "#63d6b422",
                        color: "#63d6b4",
                        borderColor: "#63d6b444",
                        border: "1px solid",
                      }}
                    />
                  </Stack>
                </Grid>
                <Grid size={{ xs: 12, md: 2 }}>
                  <Button
                    fullWidth
                    variant="contained"
                    onClick={() => void handleBulkSubmit()}
                    disabled={submittingBulk || !bulkSubjectId || !bulkDate}
                    loading={submittingBulk}
                  >
                    {submittingBulk
                      ? "Saving…"
                      : `Submit All (${students.length})`}
                  </Button>
                </Grid>
              </Grid>

              {/* Quick mark all */}
              <Stack
                direction="row"
                spacing={1.5}
                sx={{ alignItems: "center", flexWrap: "wrap", gap: 1 }}
              >
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ fontWeight: 600 }}
                >
                  Bulk actions:
                </Typography>
                <Button
                  size="small"
                  variant="outlined"
                  color="success"
                  sx={{ fontSize: 11, py: 0.5, px: 2, borderRadius: 999 }}
                  onClick={() => {
                    setStudentStatuses((prev) => {
                      const next = { ...prev };
                      for (const id of Object.keys(next)) {
                        next[Number(id)] = {
                          ...next[Number(id)],
                          status: "PRESENT",
                        };
                      }
                      return next;
                    });
                  }}
                >
                  Mark All Present
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  sx={{ fontSize: 11, py: 0.5, px: 2, borderRadius: 999 }}
                  onClick={() => {
                    setStudentStatuses((prev) => {
                      const next = { ...prev };
                      for (const id of Object.keys(next)) {
                        next[Number(id)] = {
                          ...next[Number(id)],
                          status: "ABSENT",
                        };
                      }
                      return next;
                    });
                  }}
                >
                  Mark All Absent
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  sx={{
                    fontSize: 11,
                    py: 0.5,
                    px: 2,
                    borderRadius: 999,
                    color: "rgba(255,255,255,0.6)",
                    borderColor: "rgba(255,255,255,0.2)",
                  }}
                  onClick={() => {
                    const resetMap: Record<
                      number,
                      { status: "PRESENT" | "ABSENT" | "LATE"; remarks: string }
                    > = {};
                    for (const student of students) {
                      resetMap[student.id] = { status: "PRESENT", remarks: "" };
                    }
                    setStudentStatuses(resetMap);
                  }}
                >
                  Reset Attendance
                </Button>
              </Stack>

              {/* Student grid table */}
              <TableContainer
                component={Paper}
                sx={{
                  bgcolor: "rgba(15, 23, 42, 0.5)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: 3,
                  maxHeight: 420,
                  overflow: "auto",
                }}
              >
                <Table stickyHeader size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell
                        sx={{
                          bgcolor: "rgba(15,23,42,0.95)",
                          color: "#a5b8c4",
                          fontSize: 11,
                          fontWeight: 700,
                          letterSpacing: "0.08em",
                          textTransform: "uppercase",
                        }}
                      >
                        #
                      </TableCell>
                      <TableCell
                        sx={{
                          bgcolor: "rgba(15,23,42,0.95)",
                          color: "#a5b8c4",
                          fontSize: 11,
                          fontWeight: 700,
                          letterSpacing: "0.08em",
                          textTransform: "uppercase",
                        }}
                      >
                        Student
                      </TableCell>
                      <TableCell
                        sx={{
                          bgcolor: "rgba(15,23,42,0.95)",
                          color: "#a5b8c4",
                          fontSize: 11,
                          fontWeight: 700,
                          letterSpacing: "0.08em",
                          textTransform: "uppercase",
                        }}
                      >
                        Status
                      </TableCell>
                      <TableCell
                        sx={{
                          bgcolor: "rgba(15,23,42,0.95)",
                          color: "#a5b8c4",
                          fontSize: 11,
                          fontWeight: 700,
                          letterSpacing: "0.08em",
                          textTransform: "uppercase",
                        }}
                      >
                        Remarks
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {students.map((student, idx) => {
                      const state = studentStatuses[student.id] ?? {
                        status: "PRESENT",
                        remarks: "",
                      };
                      const rowColor =
                        state.status === "PRESENT"
                          ? "rgba(52,211,153,0.04)"
                          : state.status === "ABSENT"
                            ? "rgba(248,113,113,0.06)"
                            : "rgba(99,214,180,0.05)";
                      return (
                        <TableRow
                          key={student.id}
                          sx={{
                            bgcolor: rowColor,
                            transition: "background 0.2s",
                            "&:hover": { bgcolor: "rgba(255,255,255,0.04)" },
                          }}
                        >
                          <TableCell sx={{ color: "#a5b8c4", fontSize: 11 }}>
                            {idx + 1}
                          </TableCell>
                          <TableCell>
                            <Typography sx={{ fontWeight: 600, fontSize: 13 }}>
                              {student.fullName}
                            </Typography>
                            <Typography
                              variant="body2"
                              color="text.secondary"
                              sx={{ fontSize: 11 }}
                            >
                              {student.email}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <StatusToggle
                              value={state.status}
                              onChange={(s) =>
                                handleStatusChange(student.id, s)
                              }
                            />
                          </TableCell>
                          <TableCell>
                            <TextField
                              size="small"
                              placeholder="Optional remark…"
                              slotProps={{
                                htmlInput: {
                                  "aria-label": `Remarks for ${student.fullName}`,
                                },
                              }}
                              value={state.remarks}
                              onChange={(e) =>
                                handleRemarksChange(student.id, e.target.value)
                              }
                              sx={{
                                minWidth: 160,
                                "& .MuiInputBase-input": {
                                  fontSize: 12,
                                  py: 0.75,
                                },
                              }}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {students.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          align="center"
                          sx={{ color: "#a5b8c4", py: 4 }}
                        >
                          No students found in the system.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Stack>
          )}
        </Panel>
      ) : null}
    </Stack>
  );
}
