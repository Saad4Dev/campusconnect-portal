import { ProfileIdentity } from "../components/ProfileIdentity";
import { Plus, Save, Send, Trash2 } from "lucide-react";
import { CampusHero } from "../components/CampusHero";
import { CourseCover } from "../components/CourseCover";
import { usePagedRecords, useDebouncedSearch } from "../lib/pagination";
import { RecordPagination } from "../components/RecordPagination";
import { ExportRecords } from "../components/ExportRecords";
import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  Alert,
  Button,
  TextField,
  Stack,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
} from "@mui/material";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import { ScheduleBoard } from "../components/ScheduleBoard";
import { PublicationActions } from "../components/PublicationActions";
import { AcademicOverview } from "../components/AcademicOverview";
import { MembershipRequest } from "../components/MembershipRequest";
import { LiveAttendance } from "../components/LiveAttendance";
import { AcademicManager } from "../components/AcademicManager";
import { DocumentUpload } from "../components/DocumentUpload";
import { ProfileEditor } from "../components/ProfileEditor";
import { PageHeader } from "../components/PageHeader";
const modules: Record<string, { title: string; description: string }> = {
  notices: {
    title: "Announcements",
    description: "Updates from your department and campus.",
  },
  resources: {
    title: "Resource library",
    description: "Learning materials for your academic journey.",
  },
  opportunities: {
    title: "Career opportunities",
    description: "Explore internships and placements.",
  },
  events: { title: "Campus events", description: "Meet, learn and take part." },
  discussions: {
    title: "Discussions",
    description: "Ask questions and exchange ideas.",
  },
  projects: {
    title: "Student projects",
    description: "Share the work you are proud of.",
  },
  alumni: {
    title: "Alumni network",
    description: "Connect with graduates and mentors.",
  },
  "lost-found": {
    title: "Lost and found",
    description: "Help campus belongings find their way home.",
  },
};
type RecordRow = {
  id: number;
  title: string;
  content: string;
  details: Record<string, string>;
  created_at: string;
  author_id: number;
};
export default function LivePortal() {
  const { user, logout } = useAuth(),
    path = useLocation().pathname.slice(1);
  const [module, setModule] = useState(path === "hub" ? "events" : path),
    [tasks, setTasks] = useState<
      Array<{ id: number; title: string; done: boolean }>
    >([]),
    [query, setQuery] = useState(""),
    [message, setMessage] = useState(""),
    [loading, setLoading] = useState(true),
    [editing, setEditing] = useState<Partial<RecordRow> | null>(null),
    [deleting, setDeleting] = useState<number | null>(null),
    [busy, setBusy] = useState(false);
  const search = useDebouncedSearch(query);
  const list = usePagedRecords<RecordRow>(
    modules[module] ? "/" + module : null,
    { q: search },
  );
  const rows = list.items;
  const title =
    modules[module]?.title ||
    {
      dashboard: "Your campus workspace",
      profile: "My profile",
      attendance: "Attendance",
      timetable: "Timetable",
      "ai-assistant": "Study companion",
    }[path] ||
    "Campus workspace";
  const refresh = useCallback(async () => {
    await Promise.resolve();
    try {
      if (path === "dashboard") setTasks((await api.get("/tasks")).data);
      setMessage("");
    } catch {
      setMessage("Unable to load this page. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);
  const mutate = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      await refresh();
      if (editing && !editing.id) list.setPage(1);
      list.reload();
      setMessage("Changes saved.");
      setEditing(null);
      setDeleting(null);
    } catch {
      setMessage("Unable to save. Check your fields and permissions.");
    } finally {
      setBusy(false);
    }
  };
  const canPublish =
    user?.department !== "Not assigned" &&
    (["FACULTY", "HOD", "ADMIN"].includes(user?.role || "") ||
      ["discussions", "projects", "lost-found"].includes(module));
  return (
    <Stack spacing={3}>
      <PageHeader
        eyebrow={user?.department || "CampusConnect"}
        title={title}
        description={
          modules[module]?.description || "Your connected academic workspace."
        }
      />
      {["dashboard", "hub", "resources", "opportunities"].includes(path) && (
        <CampusHero
          variant={
            path === "hub"
              ? "community"
              : path === "resources"
                ? "resources"
                : path === "opportunities"
                  ? "careers"
                  : "overview"
          }
        />
      )}
      {path === "profile" && <ProfileIdentity />}
      {message && <Alert severity="info">{message}</Alert>}
      {user?.department === "Not assigned" && (
        <Alert severity="info">
          Your account is ready. Contact your campus administrator to assign
          your department and subjects. Private academic records appear after
          assignment.
        </Alert>
      )}
      {user?.department === "Not assigned" && path === "dashboard" && (
        <MembershipRequest />
      )}
      {user?.role === "ADMIN" && path === "dashboard" && (
        <details className="panel-card" style={{ padding: 20 }}>
          <summary>Manage academic records and access</summary>
          <AcademicManager />
        </details>
      )}
      {module === "resources" && <DocumentUpload />}
      {path === "hub" && (
        <div className="flex flex-wrap gap-2">
          {["events", "discussions", "projects", "alumni", "lost-found"].map(
            (k) => (
              <Button
                key={k}
                variant={module === k ? "contained" : "outlined"}
                onClick={() => {
                  setModule(k);
                  setQuery("");
                  list.reset();
                }}
              >
                {modules[k].title}
              </Button>
            ),
          )}
        </div>
      )}
      {loading ? (
        <CircularProgress aria-label="Loading workspace" />
      ) : modules[module] ? (
        <>
          <div className="flex flex-wrap gap-3">
            <TextField
              label="Search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                list.reset();
              }}
            />
            {canPublish && (
              <Button
                variant="contained"
                startIcon={<Plus size={17} />}
                onClick={() =>
                  setEditing({ title: "", content: "", details: {} })
                }
              >
                Create {module === "notices" ? "announcement" : "record"}
              </Button>
            )}
            <ExportRecords
              endpoint={"/" + module}
              filters={{ q: query.trim() }}
            />
          </div>
          {list.error && (
            <Alert severity="error">
              {list.error}
              <Button onClick={list.reload}>Retry</Button>
            </Alert>
          )}
          {list.loading && <span role="status">Loading matching records…</span>}
          <RecordPagination {...list} />
          <div className="resource-grid" aria-busy={list.loading}>
            {rows.map((r) => (
              <article
                className={`panel-card publication-card publication-${module}`}
                style={{ padding: 24 }}
                key={r.id}
              >
                {module === "resources" && <CourseCover title={r.title} />}
                {module === "opportunities" && (
                  <span className="company-monogram">
                    {(r.details.company || r.title).slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span className="publication-kind">
                  {modules[module].title}
                </span>
                <h2>{r.title}</h2>
                <p style={{ whiteSpace: "pre-wrap" }}>{r.content}</p>
                {Object.entries(r.details || {}).map(([k, v]) => (
                  <p key={k}>
                    <strong>{k.replaceAll("_", " ")}:</strong>{" "}
                    {k.endsWith("url") && /^https?:\/\//.test(v) ? (
                      <a
                        href={v}
                        target="_blank"
                        rel="noreferrer"
                        style={{ textDecoration: "underline" }}
                      >
                        Open link ↗
                      </a>
                    ) : (
                      v
                    )}
                  </p>
                ))}
                <small>{new Date(r.created_at).toLocaleDateString()}</small>
                <div className="flex flex-wrap gap-2">
                  {(r.author_id === user?.id || user?.role === "ADMIN") && (
                    <>
                      <Button onClick={() => setEditing(r)}>Edit</Button>
                      <Button color="error" onClick={() => setDeleting(r.id)}>
                        Delete
                      </Button>
                    </>
                  )}
                </div>
                {["events", "opportunities", "discussions"].includes(
                  module,
                ) && <PublicationActions id={r.id} module={module} />}
              </article>
            ))}
          </div>
          {!list.loading && !rows.length && (
            <div className="panel-card" style={{ padding: 32 }}>
              No records match this view. Try another search or create a campus
              record.
            </div>
          )}
        </>
      ) : path === "dashboard" ? (
        <>
          <AcademicOverview />
          <section className="panel-card" style={{ padding: 28 }}>
            <h2>Welcome, {user?.fullName}</h2>
            <p>
              {user?.role === "STUDENT"
                ? "Your learning, community and next opportunity — together."
                : "Manage your campus responsibilities from one connected workspace."}
            </p>
            <div className="flex flex-wrap gap-3">
              {["attendance", "timetable", "resources", "hub"].map((k) => (
                <Button key={k} href={"/" + k} variant="outlined">
                  {k === "hub" ? "Campus community" : k}
                </Button>
              ))}
            </div>
          </section>
          <section className="panel-card" style={{ padding: 24 }}>
            <h2>Personal tasks</h2>
            <TextField
              label="New task"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <Button
              disabled={!query.trim() || busy}
              onClick={() =>
                void mutate(async () => {
                  await api.post("/tasks", { title: query });
                  setQuery("");
                })
              }
            >
              Add task
            </Button>
            {tasks.map((t) => (
              <div className="flex items-center gap-3" key={t.id}>
                <input
                  aria-label={`Complete ${t.title}`}
                  type="checkbox"
                  checked={t.done}
                  onChange={() =>
                    void mutate(() =>
                      api.patch("/tasks/" + t.id, { done: !t.done }),
                    )
                  }
                />
                <span
                  style={{ textDecoration: t.done ? "line-through" : "none" }}
                >
                  {t.title}
                </span>
                <Button
                  onClick={() =>
                    void mutate(() => api.delete("/tasks/" + t.id))
                  }
                >
                  Remove
                </Button>
              </div>
            ))}
          </section>
        </>
      ) : path === "profile" ? (
        <section className="panel-card" style={{ padding: 24 }}>
          <h2>{user?.fullName}</h2>
          <p>{user?.email}</p>
          <p>
            {user?.role} · {user?.department}
          </p>
          <ProfileEditor />
          <Button href="/account?recovery=1">Change password</Button>
          <Button onClick={logout}>Sign out</Button>
        </section>
      ) : (
        <AcademicWorkspace path={path} />
      )}
      <Dialog
        open={!!editing}
        onClose={() => !busy && setEditing(null)}
        fullWidth
      >
        <DialogTitle>
          {editing?.id ? "Edit record" : "Create record"}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={3} sx={{ pt: 2 }}>
            <TextField
              label="Title"
              required
              value={editing?.title || ""}
              onChange={(e) =>
                setEditing({ ...editing, title: e.target.value })
              }
            />
            <TextField
              label="Description"
              multiline
              minRows={4}
              value={editing?.content || ""}
              onChange={(e) =>
                setEditing({ ...editing, content: e.target.value })
              }
            />
            {(module === "opportunities"
              ? ["company", "location", "deadline", "application_url"]
              : module === "events"
                ? ["date", "location", "capacity"]
                : module === "resources"
                  ? ["subject", "url"]
                  : module === "projects"
                    ? ["repository_url", "project_url"]
                    : module === "alumni"
                      ? ["company", "graduation_year", "contact_url"]
                      : module === "lost-found"
                        ? ["location", "contact", "status"]
                        : []
            ).map((field) => (
              <TextField
                key={field}
                label={field.replaceAll("_", " ")}
                value={editing?.details?.[field] || ""}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    details: { ...editing?.details, [field]: e.target.value },
                  })
                }
              />
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setEditing(null)}>
            Cancel
          </Button>
          <Button
            disabled={busy || !editing?.title?.trim()}
            loading={busy}
            variant="contained"
            startIcon={editing?.id ? <Save size={17} /> : <Plus size={17} />}
            onClick={() =>
              void mutate(() =>
                editing?.id
                  ? api.put("/" + module + "/" + editing.id, editing)
                  : api.post("/" + module, editing),
              )
            }
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={deleting !== null} onClose={() => setDeleting(null)}>
        <DialogTitle>Delete this record?</DialogTitle>
        <DialogContent>
          This action permanently removes the record.
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)}>Cancel</Button>
          <Button
            color="error"
            disabled={busy}
            loading={busy}
            startIcon={<Trash2 size={17} />}
            onClick={() =>
              void mutate(() => api.delete("/" + module + "/" + deleting))
            }
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
function AcademicWorkspace({ path }: { path: string }) {
  const [data, setData] = useState<Array<Record<string, unknown>>>([]),
    [error, setError] = useState("");
  useEffect(() => {
    if (path === "ai-assistant") return;
    api
      .get("/" + path)
      .then((r) => setData(r.data))
      .catch(() =>
        setError("Unable to load academic records. Please try again."),
      );
  }, [path]);
  if (path === "ai-assistant") return <StudyWorkspace />;
  if (path === "attendance") return <LiveAttendance />;
  if (path === "timetable") return <ScheduleBoard />;
  return (
    <section className="panel-card" style={{ padding: 24 }}>
      {error && <Alert severity="error">{error}</Alert>}
      {!data.length ? (
        <p>
          No {path} records yet. Your assigned academic records will appear
          here.
        </p>
      ) : (
        data.map((row) => (
          <article className="list-card" key={String(row.id)}>
            <h2>
              {String(
                (row.subjects as { name?: string })?.name || "Scheduled class",
              )}
            </h2>
            <p>
              {String(row.day_of_week)
                .toLowerCase()
                .replace(/^./, (c) => c.toUpperCase())}{" "}
              · {String(row.start_time).slice(0, 5)}–
              {String(row.end_time).slice(0, 5)}
            </p>
            <p>
              {String(row.room)} · {String(row.type).toLowerCase()}
            </p>
          </article>
        ))
      )}
    </section>
  );
}
function StudyWorkspace() {
  const [prompt, setPrompt] = useState(""),
    [history, setHistory] = useState<
      Array<{ id: number; prompt: string; answer: string }>
    >([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    api
      .get("/conversations")
      .then((r) => setHistory(r.data))
      .catch(() => setError("Unable to load conversation history."));
  }, []);
  return (
    <section className="panel-card account-study" style={{ padding: 24 }}>
      <p>Campus guidance · Automated assistance based on your records</p>
      {error && <Alert severity="info">{error}</Alert>}
      {!history.length && (
        <p className="account-study-hint">
          Ask about your attendance, upcoming classes or study plan.
        </p>
      )}
      <div role="log" aria-live="polite" aria-label="Study conversations">
        {[...history].reverse().map((row) => (
          <article className="list-card" key={row.id}>
            <strong>{row.prompt}</strong>
            <p style={{ whiteSpace: "pre-wrap" }}>{row.answer}</p>
          </article>
        ))}
      </div>
      <TextField
        fullWidth
        multiline
        label="Your question"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
      />
      <Button
        variant="contained"
        loading={busy}
        startIcon={<Send size={17} />}
        disabled={busy || !prompt.trim()}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            await api.post("/ai/ask", { prompt });
            setHistory((await api.get("/conversations")).data);
            setPrompt("");
          } catch {
            setError("Unable to respond right now. Please try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Preparing answer…" : "Ask companion"}
      </Button>
    </section>
  );
}
