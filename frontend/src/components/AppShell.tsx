import { BackendStatus } from "./BackendStatus";
import { api } from "../lib/api";
import type { Notice } from "../types";
import { usePersistentState } from "../lib/storage";
import {
  Drawer,
  Menu as MuiMenu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  useMediaQuery,
  Alert,
  ClickAwayListener,
} from "@mui/material";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { usePageEntrances } from "../lib/viewportMotion";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  UserRound,
  ChartColumnBig,
  CalendarDays,
  Bell,
  LibraryBig,
  BriefcaseBusiness,
  Layers3,
  Sparkles,
  LogOut,
  Menu,
  X,
  GraduationCap,
  Search,
  ArrowUpRight,
  ChevronDown,
  Sun,
  Moon,
} from "lucide-react";
import { demoAccounts } from "../lib/demoAuth";
import { DEMO_MODE } from "../lib/demoService";
import { useAuth } from "../context/AuthContext";
import { useAppearance } from "../context/AppearanceContext";
const navigation = [
  { path: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { path: "/attendance", label: "Attendance", icon: ChartColumnBig },
  { path: "/timetable", label: "Timetable", icon: CalendarDays },
  { path: "/notices", label: "Announcements", icon: Bell },
  { path: "/resources", label: "Resource library", icon: LibraryBig },
  {
    path: "/opportunities",
    label: "Career opportunities",
    icon: BriefcaseBusiness,
  },
  { path: "/hub", label: "Campus community", icon: Layers3 },
  { path: "/ai-assistant", label: "Study companion", icon: Sparkles },
  { path: "/profile", label: "My profile", icon: UserRound },
];
export function AppShell({ children }: { children: ReactNode }) {
  const { user, token, logout, login, sessionError } = useAuth(),
    location = useLocation();
  const contentRef = useRef<HTMLElement>(null);
  usePageEntrances(contentRef, `${location.pathname}:${user?.id}`);
  useLayoutEffect(() => {
    // Reset the document and any scrollable content ancestors on route changes.
    const main = document.getElementById("main-content");
    for (let node: HTMLElement | null = main; node; node = node.parentElement) {
      if (node.scrollTop) node.scrollTop = 0;
    }
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [location.pathname]);
  const navigate = useNavigate();
  const isMobile = useMediaQuery("(max-width:900px)");
  const [profileAnchor, setProfileAnchor] = useState<HTMLElement | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [roleError, setRoleError] = useState("");
  const [realUnread, setRealUnread] = useState(0);
  const [noticeIds, setNoticeIds] = useState<number[]>([]);
  const [seenNotices, setSeenNotices] = usePersistentState<number[]>(
    `campusconnect_seen_notices_${user?.id}`,
    [],
  );
  useEffect(() => {
    let active = true;
    if (token && !token.startsWith("demo:")) {
      api
        .get("/notifications", {
          params: { read: location.pathname === "/notices" ? "1" : undefined },
        })
        .then((r) => {
          if (active) setRealUnread(r.data.unread);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }
    api
      .get<Notice[]>("/notices")
      .then(({ data }) => {
        if (active) {
          setNoticeIds(data.map((n) => n.id));
          if (location.pathname === "/notices") {
            setSeenNotices(data.map((n) => n.id));
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [location.pathname, user?.id, token, setSeenNotices]);
  const unreadCount =
    token && !token.startsWith("demo:")
      ? realUnread
      : noticeIds.filter((id) => !seenNotices.includes(id)).length;
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const closeNavigationOverlays = () => {
      setQuery("");
      setSearchOpen(false);
      setProfileAnchor(null);
      setOpen(false);
    };
    window.addEventListener("popstate", closeNavigationOverlays);
    return () => window.removeEventListener("popstate", closeNavigationOverlays);
  }, []);
  const { mode: theme, setMode: setTheme } = useAppearance();
  useEffect(() => {
    document.title = `${navigation.find((n) => n.path === location.pathname)?.label || "Campus"} · CampusConnect`;
  }, [location.pathname]);

  const normalizedQuery = query.trim().toLowerCase();
  const results = normalizedQuery
    ? navigation.filter((n) =>
        `${n.label} ${n.path.slice(1)}`.toLowerCase().includes(normalizedQuery),
      )
    : [];
  const sidebar = (
    <aside
      id="campus-sidebar"
      className={`workspace-sidebar ${open ? "is-open" : ""}`}
    >
      <Link
        className="workspace-brand"
        to="/dashboard"
        onClick={() => setOpen(false)}
      >
        <span className="brand-icon">
          <GraduationCap size={25} />
        </span>
        <span>
          Campus<span className="brand-light">Connect</span>
          <small>YOUR CAMPUS. CONNECTED.</small>
        </span>
      </Link>
      <button
        className="mobile-close icon-button"
        onClick={() => setOpen(false)}
        aria-label="Close navigation"
      >
        <X size={20} />
      </button>
      <div className="campus-selector">
        <span className="campus-initial">
          {token?.startsWith("demo:") ? "N" : "C"}
        </span>
        <div>
          <strong>
            {token?.startsWith("demo:")
              ? "Northbridge University"
              : "CampusConnect Portal"}
          </strong>
          <small>
            {token?.startsWith("demo:")
              ? "Sample campus"
              : user?.department || "Academic workspace"}
          </small>
        </div>
        <span className="online-dot" />
      </div>
      <p className="nav-label">WORKSPACE</p>
      <nav aria-label="Main navigation">
        {navigation.map(({ path, label, icon: Icon }, i) => (
          <Link
            key={path}
            to={path}
            onClick={() => setOpen(false)}
            aria-current={location.pathname === path ? "page" : undefined}
            className={`workspace-nav ${location.pathname === path ? "active" : ""}`}
          >
            <Icon size={19} />
            <span>{label}</span>
            {i === 3 && unreadCount > 0 && (
              <span className="nav-count">{unreadCount} new</span>
            )}
          </Link>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="help-card">
          <Sparkles size={20} />
          <strong>A little help goes a long way.</strong>
          <p>Plan your studies and find your next step.</p>
          <Link to="/ai-assistant" onClick={() => setOpen(false)}>
            Meet your study companion <ArrowUpRight size={14} />
          </Link>
        </div>
        <div className="sidebar-user">
          <span className="user-avatar">
            {user?.fullName
              .split(" ")
              .map((n) => n[0])
              .slice(0, 2)
              .join("")}
          </span>
          <div>
            <strong>{user?.fullName}</strong>
            <small>
              {user?.role === "HOD"
                ? "Department head"
                : user?.role.toLowerCase()}{" "}
              · {user?.department || "Campus workspace"}
            </small>
          </div>
          <button
            className="icon-button"
            onClick={logout}
            aria-label="Sign out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </aside>
  );
  return (
    <div className="workspace">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      {isMobile ? (
        <Drawer
          open={open}
          onClose={() => setOpen(false)}
          slotProps={{
            paper: { sx: { width: 280, maxWidth: "90vw", borderRadius: 0 } },
          }}
        >
          {sidebar}
        </Drawer>
      ) : (
        sidebar
      )}
      <div className="workspace-body">
        <header className="workspace-header">
          <button
            className="mobile-menu icon-button"
            aria-label="Open navigation"
            aria-expanded={open}
            aria-controls="campus-sidebar"
            onClick={() => setOpen(true)}
          >
            <Menu size={22} />
          </button>
          <div className="breadcrumbs">
            Workspace <span>/</span>{" "}
            <strong>
              {navigation.find((n) => n.path === location.pathname)?.label}
            </strong>
          </div>
          <div className="header-actions">
            <button
              className="mobile-search icon-button"
              aria-label="Open campus search"
              onClick={() => setSearchOpen(true)}
            >
              <Search size={20} />
            </button>
            <ClickAwayListener onClickAway={() => { if (!isMobile) setQuery(""); }}>
              <div
                className="global-search"
                onBlur={(e) => {
                  if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setQuery("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    setQuery("");
                    searchInputRef.current?.focus();
                  }
                }}
              >
                <Search size={16} />
                <input
                  ref={searchInputRef}
                  aria-controls={query ? "campus-search-results" : undefined}
                  aria-label="Search campus pages"
                  placeholder="Find your way around…"
                  value={query}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && results[0]) {
                      e.preventDefault();
                      navigate(results[0].path);
                      setQuery("");
                    }
                  }}
                  onChange={(e) => setQuery(e.target.value)}
                />
                {query && (
                  <nav className="search-results" id="campus-search-results" aria-label="Campus page suggestions">
                    {results.length ? (
                      results.map((r) => (
                        <Link
                          key={r.path}
                          to={r.path}
                          onClick={() => setQuery("")}
                        >
                          {r.label}
                          <ArrowUpRight size={15} />
                        </Link>
                      ))
                    ) : (
                      <p>No pages found. Try “attendance”.</p>
                    )}
                  </nav>
                )}
              </div>
            </ClickAwayListener>
            <button
              className="icon-button"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label="Toggle color theme"
            >
              {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <Link
              className="notification-button icon-button"
              to="/notices"
              aria-label="View announcements"
            >
              <Bell size={20} />
              {unreadCount > 0 && <i />}
            </Link>
            <button
              className="profile-trigger"
              aria-label="Open profile menu"
              aria-haspopup="menu"
              aria-expanded={!!profileAnchor}
              onClick={(e) => setProfileAnchor(e.currentTarget)}
            >
              <span className="user-avatar">
                {user?.fullName
                  .split(" ")
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join("")}
              </span>
              <ChevronDown size={14} />
            </button>
            <MuiMenu
              anchorEl={profileAnchor}
              open={!!profileAnchor}
              onClose={() => setProfileAnchor(null)}
            >
              <MenuItem
                component={Link}
                to="/profile"
                onClick={() => setProfileAnchor(null)}
              >
                <UserRound size={17} /> My profile
              </MenuItem>
              <MenuItem
                onClick={() => {
                  setProfileAnchor(null);
                  setTheme(theme === "dark" ? "light" : "dark");
                }}
              >
                <Sun size={17} /> Switch to{" "}
                {theme === "dark" ? "light" : "dark"} theme
              </MenuItem>
              <MenuItem
                onClick={() => {
                  setProfileAnchor(null);
                  logout();
                }}
              >
                <LogOut size={17} /> Sign out
              </MenuItem>
            </MuiMenu>
          </div>
        </header>
        {sessionError && <Alert severity="warning" action={<button type="button" onClick={() => window.location.reload()}>Reconnect</button>}>{sessionError}</Alert>}
        <BackendStatus preview={!!token?.startsWith("demo:")} />
        {roleError && (
          <Alert severity="error" onClose={() => setRoleError("")}>
            {roleError}
          </Alert>
        )}
        <Dialog
          open={searchOpen}
          onClose={() => {
            setSearchOpen(false);
            setQuery("");
          }}
          fullWidth
          maxWidth="sm"
        >
          <DialogTitle>Find your way around</DialogTitle>
          <DialogContent>
            <input
              className="mobile-search-input"
              autoFocus
              aria-label="Search navigation"
              placeholder="Search pages…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && results[0]) {
                  e.preventDefault();
                  navigate(results[0].path);
                  setSearchOpen(false);
                  setQuery("");
                }
              }}
            />
            <nav aria-label="Search results" className="mobile-search-results">
              {(query ? results : navigation).map((r) => (
                <Link
                  key={r.path}
                  to={r.path}
                  onClick={() => {
                    setSearchOpen(false);
                    setQuery("");
                  }}
                >
                  {r.label}
                  <ArrowUpRight size={18} />
                </Link>
              ))}
              {query && !results.length && (
                <p>No matching pages. Try “attendance”.</p>
              )}
            </nav>
          </DialogContent>
        </Dialog>
        {DEMO_MODE && token?.startsWith("demo:") && (
          <div className="demo-strip">
            <button
              className="button-ghost"
              onClick={() => {
                if (
                  !window.confirm(
                    "Reset all guest preview records and activity on this device?",
                  )
                )
                  return;
                for (const key of Object.keys(localStorage)) {
                  if (
                    key.startsWith("campusconnect_") &&
                    ![
                      "campusconnect_token",
                      "campusconnect_user",
                      "campusconnect_refresh",
                      "campusconnect_theme",
                    ].includes(key)
                  )
                    localStorage.removeItem(key);
                }
                logout();
                window.location.assign("/login");
              }}
            >
              Reset preview
            </button>
            <label>
              Explore as{" "}
              <select
                aria-label="Preview role"
                value={user?.role}
                disabled={switching}
                onChange={async (e) => {
                  const a = demoAccounts.find(
                    (a) => a.user.role === e.target.value,
                  );
                  if (a) {
                    setSwitching(true);
                    setRoleError("");
                    try {
                      await login(a.email, a.password);
                    } catch {
                      setRoleError("Unable to switch roles. Please try again.");
                    } finally {
                      setSwitching(false);
                    }
                  }
                }}
              >
                {demoAccounts.map((a) => (
                  <option key={a.role} value={a.user.role}>
                    {a.role}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        <main
          ref={contentRef}
          id="main-content"
          className="workspace-content"
          data-page={location.pathname}
          key={`${location.pathname}:${user?.id}`}
        >
          {children}
        </main>
        <footer className="workspace-footer">
          <span>
            CampusConnect <span>·</span> A better campus experience.
          </span>
          <span>
            {token?.startsWith("demo:")
              ? "Sample campus data"
              : "Institution workspace"}
          </span>
        </footer>
      </div>
    </div>
  );
}
