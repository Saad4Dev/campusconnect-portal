import { Tooltip } from "@mui/material";
import { useEffect, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  GraduationCap,
  BriefcaseBusiness,
} from "lucide-react";
import { MetricCard } from "./MetricCard";
import { AnimatedNumber } from "./AnimatedNumber";
import { api } from "../lib/api";
import { Alert } from "@mui/material";
type Summary = {
  attendance: number;
  classes: number;
  subjects: number;
  resources: number;
  opportunities: number;
  recent: Array<{ id: number; title: string; kind: string }>;
  schedule: Array<{
    id: number;
    start_time: string;
    end_time: string;
    room: string;
    subjects: { name: string };
  }>;
  analytics: Array<{ name: string; percentage: number }>;
};
export function AcademicOverview() {
  const [summary, setSummary] = useState<Summary | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    api
      .get("/dashboard")
      .then((r) => setSummary(r.data))
      .catch(() => setError("Unable to load academic summary."));
  }, []);
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!summary) return <p role="status">Loading your academic summary…</p>;
  return (
    <>
      <div className="module-metrics">
        <MetricCard
          label="Attendance"
          value={summary.attendance + "%"}
          helper={summary.classes + " recorded classes"}
          icon={<GraduationCap />}
        />
        <MetricCard
          label="Subjects"
          value={summary.subjects}
          helper="Department subjects"
          icon={<CalendarDays />}
        />
        <MetricCard
          label="Resources"
          value={summary.resources}
          helper="Published learning materials"
          icon={<BookOpen />}
        />
        <MetricCard
          label="Opportunities"
          value={summary.opportunities}
          helper="Campus career openings"
          icon={<BriefcaseBusiness />}
        />
      </div>
      <div className="resource-grid">
        <section className="panel-card" style={{ padding: 24 }}>
          <h2>Attendance overview</h2>
          {summary.analytics.length ? (
            summary.analytics.map((s, index) => (
              <Tooltip
                key={s.name}
                title={`${s.name}: ${s.percentage}% attendance · Target 75%`}
                arrow
              >
                <div
                  style={{ marginTop: 16 }}
                  data-motion-chart="horizontal"
                  tabIndex={0}
                  aria-label={`${s.name}: ${s.percentage}% attendance`}
                >
                  <div className="subject-attendance-label">
                    <span>{s.name}</span>
                    <strong><AnimatedNumber value={s.percentage} suffix="%" delay={index * 0.1} /></strong>
                  </div>
                  <div className="subject-attendance-track">
                    <div
                      className="attendance-fill"
                      style={{
                        width: s.percentage + "%",
                        animationDelay: index * 0.1 + "s",
                      }}
                    />
                    <span className="attendance-target" />
                  </div>
                </div>
              </Tooltip>
            ))
          ) : (
            <p>Your subject insights will appear after academic assignment.</p>
          )}
        </section>
        <section className="panel-card" style={{ padding: 24 }}>
          <h2>Today’s classes</h2>
          {summary.schedule.length ? (
            summary.schedule.map((s) => (
              <article className="list-card" key={s.id}>
                <strong>{s.subjects.name}</strong>
                <p>
                  {s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)} · {s.room}
                </p>
              </article>
            ))
          ) : (
            <p>No classes scheduled today.</p>
          )}
          <h3>Recent campus activity</h3>
          {summary.recent.length ? (
            summary.recent.map((r) => (
              <p key={r.id}>
                {r.title} · {r.kind}
              </p>
            ))
          ) : (
            <p>Your campus updates will appear here.</p>
          )}
        </section>
      </div>
    </>
  );
}
