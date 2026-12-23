import { AnimatedNumber } from "../components/AnimatedNumber";
import { Tooltip } from "@mui/material";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  Clock3,
  BookOpen,
  GraduationCap,
  BriefcaseBusiness,
  Bell,
  Plus,
  Users,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { usePersistentState } from "../lib/storage";
import { formatDate, humanize } from "../lib/format";
import type { AttendanceSummary, DashboardSummary } from "../types";
export function DashboardPage() {
  const { user } = useAuth();
  const nameParts = user?.fullName.trim().split(/\s+/) ?? [];
  const hasTitle = /^(Dr\.?|Prof\.?|Professor|Mr\.?|Mrs\.?|Ms\.?)$/i.test(nameParts[0] ?? "");
  const greetingName = nameParts.slice(0, hasTitle ? 2 : 1).join(" ");
  const [summary, setSummary] = useState<DashboardSummary | null>(null),
    [analytics, setAnalytics] = useState<AttendanceSummary[]>([]),
    [error, setError] = useState("");
  const [period, setPeriod] = useState("semester");
  const [tasks, setTasks] = usePersistentState<
    Array<{ id: number; title: string; done: boolean }>
  >(`campusconnect_tasks_${user?.id}`, [
    { id: 1, title: "Review database normalization notes", done: false },
    { id: 2, title: "Prepare project presentation", done: false },
    { id: 3, title: "Update internship portfolio", done: true },
  ]);
  const [task, setTask] = useState("");
  useEffect(() => {
    Promise.all([
      api.get<DashboardSummary>("/dashboard/summary"),
      api.get<AttendanceSummary[]>("/attendance/analytics/my"),
    ])
      .then(([s, a]) => {
        setSummary(s.data);
        setAnalytics(a.data);
      })
      .catch(() =>
        setError("Your overview could not load. Refresh to try again."),
      );
  }, [user?.id]);
  if (error)
    return (
      <div role="alert" className="panel-card p-6">
        {error}
      </div>
    );
  if (!summary)
    return (
      <div className="dashboard-loading" aria-label="Loading overview">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="portal-loading-skeleton" />
        ))}
      </div>
    );
  const staff = user?.role !== "STUDENT";
  const stats = [
    {
      label: staff ? "Student attendance" : "My attendance",
      value: `${summary.attendancePercentage}%`,
      hint: staff ? "Across the student cohort" : "Semester attendance",
      icon: GraduationCap,
      color: "green",
      path: "/attendance",
    },
    {
      label: "Learning resources",
      value: summary.resourceCount.toString().padStart(2, "0"),
      hint: "Everything you need to learn",
      icon: BookOpen,
      color: "blue",
      path: "/resources",
    },
    {
      label: "Campus updates",
      value: summary.noticeCount.toString().padStart(2, "0"),
      hint: "Stay in the loop",
      icon: Bell,
      color: "orange",
      path: "/notices",
    },
    {
      label: "Career openings",
      value: (summary.internshipCount + summary.placementCount)
        .toString()
        .padStart(2, "0"),
      hint: "Your next chapter starts here",
      icon: BriefcaseBusiness,
      color: "purple",
      path: "/opportunities",
    },
  ];
  return (
    <div className="overview-page">
      <div className="overview-heading">
        <div>
          <p className="eyebrow">YOUR CAMPUS AT A GLANCE</p>
          <h1>
            Welcome back, {greetingName}{" "}
            <span className="wave">✦</span>
          </h1>
          <p>Here’s what’s happening in your corner of campus.</p>
        </div>
        <Link className="button-secondary" to="/timetable">
          <CalendarDays size={16} />
          {new Date().toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </Link>
      </div>
      <section className="welcome-banner">
        <div className="banner-content">
          <span className="banner-tag">
            <span className="online-dot" /> THE NEXT CHAPTER IS YOURS
          </span>
          <h2>
            Big ideas.
            <br />
            Even bigger possibilities.
          </h2>
          <p>
            A place to learn, connect, and make your mark.
            <br className="desktop-only" /> Let’s make this semester count.
          </p>
          <Link className="button-primary" to="/hub">
            Explore your campus <ArrowUpRight size={17} />
          </Link>
        </div>
        <div className="campus-art" aria-hidden="true">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-spark spark-one">✦</div>
          <div className="art-spark spark-two">+</div>
          <div className="art-building">
            <div className="building-roof">
              <GraduationCap size={62} strokeWidth={1.2} />
            </div>
            <div className="building-sign">NORTHBRIDGE</div>
            <div className="building-columns">
              {[1, 2, 3, 4, 5].map((i) => (
                <span key={i} />
              ))}
            </div>
            <div className="building-steps" />
          </div>
          <div className="art-note">
            <Users size={16} />
            <span>Ideas meet opportunity.</span>
          </div>
        </div>
        <span className="banner-number">01 / YOUR JOURNEY</span>
      </section>
      <section className="overview-stats">
        {stats.map(({ label, value, hint, icon: Icon, color, path }) => (
          <Link to={path} className="overview-stat" key={label}>
            <div className="stat-top">
              <span className={`stat-icon ${color}`}>
                <Icon size={20} />
              </span>
              <ArrowUpRight size={16} />
            </div>
            <strong><AnimatedNumber value={parseInt(value, 10)} suffix={value.endsWith("%") ? "%" : ""} pad={value.startsWith("0") ? 2 : 0} /></strong>
            <h3>{label}</h3>
            <p>{hint}</p>
          </Link>
        ))}
      </section>
      <div className="dashboard-columns">
        <section className="dashboard-panel attendance-panel">
          <div className="section-heading">
            <div>
              <h2>Attendance overview</h2>
              <p>A little consistency goes a long way.</p>
            </div>
            <select
              aria-label="Attendance chart period"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              <option value="semester">This semester</option>
              <option value="target">Against 75% target</option>
            </select>
          </div>
          <div className="attendance-chart">
            <div className="chart-axis">
              <span>100%</span>
              <span>75%</span>
              <span>50%</span>
              <span>25%</span>
              <span>0%</span>
            </div>
            <div className="chart-bars">
              {analytics.map((a, i) => (
                <Tooltip
                  key={a.subject}
                  title={`${a.subject}: ${a.presentCount} attended of ${a.totalClasses} classes · ${a.percentage >= 75 ? "Above" : "Below"} the 75% target`}
                  arrow
                  enterTouchDelay={0}
                >
                  <div
                    tabIndex={0}
                    role="img"
                    aria-label={`${a.subject}, ${a.percentage}% attendance`}
                    className="chart-column"
                    key={a.subject}
                  >
                    <div className="chart-track">
                      <div
                        className={`chart-bar bar-${i}`}
                        style={{ height: `${a.percentage}%`, animationDelay: `${i * 0.1}s` }}
                      >
                        <span><AnimatedNumber value={a.percentage} suffix="%" delay={i * 0.1} /></span>
                      </div>
                      {period === "target" && <div className="target-line" />}
                    </div>
                    <span>
                      {["DSA", "DBMS", "Networks", "Software", "Maths"][i]}
                    </span>
                  </div>
                </Tooltip>
              ))}
            </div>
          </div>
          <div className="chart-legend">
            <span>
              <i />{" "}
              {period === "target"
                ? "Your attendance · dashed line is 75%"
                : "Subject attendance this semester"}
            </span>
            <Link to="/attendance">
              View report <ArrowRight size={14} />
            </Link>
          </div>
        </section>
        <section className="dashboard-panel schedule-panel">
          <div className="section-heading">
            <div>
              <h2>Today’s schedule</h2>
              <p>
                {new Date().toLocaleDateString("en-IN", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </p>
            </div>
            <Link className="small-link" to="/timetable">
              View all <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="schedule-list">
            {summary.todaysSchedule.length ? (
              summary.todaysSchedule.map((s, i) => (
                <Link to="/timetable" className="schedule-item" key={s.title}>
                  <div className="schedule-time">
                    {s.slot.split(" – ")[0]}
                    <small>{s.slot.split(" – ")[1]}</small>
                  </div>
                  <span className={`schedule-line line-${i}`} />
                  <div>
                    <span className="schedule-type">
                      {i === 2 ? "PRACTICAL LAB" : "LECTURE"}
                    </span>
                    <h3>{s.title}</h3>
                    <p>
                      {s.room} <span>·</span> {s.facultyName}
                    </p>
                  </div>
                </Link>
              ))
            ) : (
              <div className="empty-schedule">
                <CalendarDays size={32} />
                <h3>A little breathing room.</h3>
                <p>
                  No classes today. Browse your weekly schedule to plan ahead.
                </p>
                <Link to="/timetable">
                  Open timetable <ArrowRight size={14} />
                </Link>
              </div>
            )}
          </div>
        </section>
      </div>
      <div className="dashboard-columns">
        <section className="dashboard-panel">
          <div className="section-heading">
            <div>
              <h2>On the noticeboard</h2>
              <p>Good to know. Hard to miss.</p>
            </div>
            <Link className="small-link" to="/notices">
              All updates <ArrowUpRight size={14} />
            </Link>
          </div>
          {summary.latestNotices.map((n, i) => (
            <Link to="/notices" className="notice-preview" key={n.title}>
              <span
                className={`notice-icon ${["orange", "blue", "purple"][i]}`}
              >
                <Bell size={17} />
              </span>
              <div>
                <span className="preview-category">
                  {humanize(n.category)} {n.pinned && "· Pinned"}
                </span>
                <h3>{n.title}</h3>
                <p>{formatDate(n.publishedAt)}</p>
              </div>
              <ArrowUpRight size={16} />
            </Link>
          ))}
        </section>
        <section className="dashboard-panel">
          <div className="section-heading">
            <div>
              <h2>Make room for progress</h2>
              <p>
                {tasks.filter((t) => t.done).length} of {tasks.length} personal
                tasks complete
              </p>
            </div>
            <Clock3 size={19} />
          </div>
          <div className="task-list">
            {tasks.map((t) => (
              <div className="task-row" key={t.id}>
                <button
                  className={`task-check ${t.done ? "checked" : ""}`}
                  aria-label={`Mark ${t.title} ${t.done ? "incomplete" : "complete"}`}
                  aria-pressed={t.done}
                  onClick={() =>
                    setTasks(
                      tasks.map((a) =>
                        a.id === t.id ? { ...a, done: !a.done } : a,
                      ),
                    )
                  }
                >
                  {t.done && <Check size={13} />}
                </button>
                <span className={t.done ? "task-done" : ""}>{t.title}</span>
                <button
                  className="task-remove"
                  aria-label={`Remove ${t.title}`}
                  onClick={() => setTasks(tasks.filter((a) => a.id !== t.id))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <form
            className="task-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (task.trim()) {
                setTasks([
                  ...tasks,
                  { id: Date.now(), title: task.trim(), done: false },
                ]);
                setTask("");
              }
            }}
          >
            <Plus size={16} />
            <input
              aria-label="New personal task"
              placeholder="Add something to your list…"
              value={task}
              maxLength={120}
              onChange={(e) => setTask(e.target.value)}
            />
            <button type="submit" aria-label="Add task">
              <ArrowRight size={17} />
            </button>
          </form>
        </section>
      </div>
      <section className="career-banner">
        <div className="career-icon">
          <BriefcaseBusiness size={25} />
        </div>
        <div>
          <p className="eyebrow">LOOKING AHEAD</p>
          <h2>Your next opportunity is closer than you think.</h2>
          <p>
            Discover internships and graduate roles curated for your campus.
          </p>
        </div>
        <Link className="button-secondary" to="/opportunities">
          Find your next step <ArrowUpRight size={16} />
        </Link>
      </section>
    </div>
  );
}
