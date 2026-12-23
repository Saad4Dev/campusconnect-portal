import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Alert, Button, TextField, MenuItem } from "@mui/material";
import {
  ArrowUpRight,
  GraduationCap,
  BookOpen,
  Users,
  CalendarDays,
  Check,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { demoAccounts } from "../lib/demoAuth";
import { DEMO_MODE } from "../lib/demoService";
import type { Role } from "../types";
export function LoginPage() {
  const location = useLocation();
  const requested = location.state?.from;
  const destination = typeof requested === "string" && /^\/(dashboard|profile|attendance|timetable|notices|resources|opportunities|hub|ai-assistant)$/.test(requested) ? requested : "/dashboard";
  useEffect(() => { document.title = "CampusConnect · Explore your campus" }, []);
  const { login, register } = useAuth(),
    navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "register">("login"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "STUDENT" as Role,
    yearOfStudy: "Year 3",
    division: "A",
    phoneNumber: "",
  });
  const [selectedRole, setSelectedRole] = useState("STUDENT");
  const startDemo = async () => {
    const a = demoAccounts.find((a) => a.user.role === selectedRole)!;
    setBusy(true);
    setError("");
    try {
      await login(a.email, a.password);
      navigate(destination);
    } catch {
      setError("Unable to open the preview. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="auth-layout">
      <section className="auth-story">
        <a className="workspace-brand" href="/login">
          <span className="brand-icon">
            <GraduationCap size={27} />
          </span>
          <span>
            Campus<span className="brand-light">Connect</span>
            <small>YOUR CAMPUS. CONNECTED.</small>
          </span>
        </a>
        <div className="auth-story-content">
          <span className="banner-tag">
            <span className="online-dot" /> A BETTER CAMPUS EXPERIENCE
          </span>
          <h1>
            One campus.
            <br />
            Endless
            <br />
            <em>possibilities.</em>
          </h1>
          <p>
            Less juggling. More discovering. Bring your academics, community,
            and ambitions together in one thoughtful workspace.
          </p>
          <div className="auth-features">
            {[
              { icon: BookOpen, text: "Stay on top of your academic journey" },
              {
                icon: Users,
                text: "Find your people. Build something together.",
              },
              {
                icon: CalendarDays,
                text: "Keep your whole campus in the loop",
              },
            ].map(({ icon: Icon, text }) => (
              <div key={text}>
                <span>
                  <Icon size={19} />
                </span>
                {text}
              </div>
            ))}
          </div>
        </div>
        <div className="auth-bottom">
          <span>BUILT FOR THE WAY CAMPUS WORKS.</span>
          <span>✦</span>
        </div>
        <div className="auth-decoration" aria-hidden="true" />
      </section>
      <section className="auth-panel">
        <div className="auth-topline">
          <span>Academics meet possibility.</span>
          <span className="portal-badge">Campus workspace</span>
        </div>
        <div className="auth-form-wrap">
          <p className="eyebrow">MAKE YOURSELF AT HOME</p>
          <h2>
            {mode === "login"
              ? "Your campus, connected."
              : "Start your campus journey."}
          </h2>
          <p className="auth-description">
            {DEMO_MODE
              ? "Explore a complete campus experience. No institution account needed."
              : "Sign in with your institutional account."}
          </p>
          {error && (
            <Alert severity="error" role="alert" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          {DEMO_MODE && (
            <div className="explore-card">
              <div className="explore-label">
                <span className="online-dot" />
                <strong>A campus worth exploring</strong>
                <span>PREVIEW</span>
              </div>
              <p>Step into a role and see how everything connects.</p>
              <div className="demo-role-grid">
                {demoAccounts.map((a) => (
                  <button
                    key={a.role}
                    className={selectedRole === a.user.role ? "selected" : ""}
                    onClick={() => setSelectedRole(a.user.role)}
                  >
                    <span>{a.role}</span>
                    {selectedRole === a.user.role && <Check size={15} />}
                  </button>
                ))}
              </div>
              <button
                className="button-primary explore-button"
                disabled={busy}
                onClick={() => void startDemo()}
              >
                {busy ? "Opening your workspace…" : "Explore Preview"}
                <ArrowUpRight size={18} />
              </button>
              <small>Sample records only. Changes stay on this device.</small>
            </div>
          )}
          <div className="auth-divider">
            <span>{DEMO_MODE ? "or sign in to your preview profile" : "welcome back"}</span>
          </div>
          <div className="auth-tabs">
            <button
              className={mode === "login" ? "active" : ""}
              onClick={() => {
                setMode("login");
                setError("");
              }}
            >
              Sign in
            </button>
            <button
              className={mode === "register" ? "active" : ""}
              onClick={() => {
                setMode("register");
                setError("");
              }}
            >
              {DEMO_MODE ? "Create preview profile" : "Register"}
            </button>
          </div>
          <form
            className="auth-form"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              try {
                if (mode === "login") await login(form.email, form.password);
                else await register(form);
                navigate(destination);
              } catch (e) {
                setError(
                  e instanceof Error
                    ? e.message
                    : "Please review your details.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            {mode === "register" && (
              <TextField
                required
                label="Full name"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                autoComplete="name"
              />
            )}
            <TextField
              required
              type="email"
              label="Email address"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              autoComplete="username"
            />
            <TextField
              required
              type="password"
              label="Password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              autoComplete={
                mode === "register" ? "new-password" : "current-password"
              }
              slotProps={{
                htmlInput: { minLength: mode === "register" ? 8 : 1 },
              }}
            />
            {mode === "register" && (
              <TextField
                select
                label="Preview role"
                value={form.role}
                onChange={(e) =>
                  setForm({ ...form, role: e.target.value as Role })
                }
              >
                {demoAccounts.map((a) => (
                  <MenuItem key={a.role} value={a.user.role}>
                    {a.role}
                  </MenuItem>
                ))}
              </TextField>
            )}
            <Button
              type="submit"
              disabled={busy}
              variant="outlined"
              endIcon={<ArrowRight size={16} />}
            >
              {busy
                ? "Please wait…"
                : mode === "login"
                  ? "Sign in to workspace"
                  : "Create account"}
            </Button>
          </form>
        </div>
        <p className="auth-footnote">
          {DEMO_MODE
            ? "Northbridge University · Sample campus data"
            : "CampusConnect · Connected campus management"}
        </p>
      </section>
    </div>
  );
}
