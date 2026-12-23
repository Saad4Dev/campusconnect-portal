import { WeekNavigator } from "../components/WeekNavigator";
import { useEffect, useMemo, useState } from "react";
import { Alert, CircularProgress, MenuItem, TextField } from "@mui/material";
import { CalendarDays, Clock3, MapPin, UserRound } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { api } from "../lib/api";
import { humanize } from "../lib/format";
import type { TimetableEntry } from "../types";
const days = [
  "ALL",
  "TODAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
];
export function TimetablePage() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const [selectedDay, setSelectedDay] = useState("TODAY");
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const suffix =
      selectedDay === "ALL" ? "" : `?day=${selectedDay.toLowerCase()}`;
    api
      .get<TimetableEntry[]>(`/timetable${suffix}`)
      .then(({ data }) => {
        if (active) {
          setEntries(data);
          setError("");
        }
      })
      .catch(() => {
        if (active)
          setError("Unable to load timetable entries. Please try another day.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedDay]);
  const grouped = useMemo(
    () =>
      Object.entries(
        entries.reduce<Record<string, TimetableEntry[]>>((result, entry) => {
          (result[entry.dayOfWeek] ??= []).push(entry);
          return result;
        }, {}),
      ).sort(([a], [b]) => days.indexOf(a) - days.indexOf(b)),
    [entries],
  );
  const today = now
    .toLocaleDateString("en-US", { weekday: "long" })
    .toUpperCase();
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const nextClass = entries
    .filter((e) => e.dayOfWeek === today && e.startTime.slice(0, 5) > time)
    .sort((a, b) => a.startTime.localeCompare(b.startTime))[0];
  const classStatus = (entry: TimetableEntry) =>
    entry.dayOfWeek === today &&
    entry.startTime.slice(0, 5) <= time &&
    entry.endTime.slice(0, 5) > time
      ? "In progress"
      : entry.id === nextClass?.id
        ? "Up next"
        : "";
  const hours = entries.reduce((sum, e) => {
    const minutes = (time: string) =>
      Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
    return sum + (minutes(e.endTime) - minutes(e.startTime)) / 60;
  }, 0);
  return (
    <div className="timetable-page">
      <PageHeader
        eyebrow="Timetable"
        title="Smart timetable"
        description="Your classes, rooms and faculty — organised around your day."
        actions={
          <TextField
            select
            label="Filter"
            value={selectedDay}
            onChange={(e) => setSelectedDay(e.target.value)}
            sx={{ minWidth: 190 }}
          >
            {days.map((day) => (
              <MenuItem key={day} value={day}>
                {day === "ALL" ? "Full week" : humanize(day)}
              </MenuItem>
            ))}
          </TextField>
        }
      />
      <WeekNavigator selected={selectedDay} onSelect={setSelectedDay} />
      {error && <Alert severity="error">{error}</Alert>}
      {loading ? (
        <div className="center-state">
          <CircularProgress aria-label="Loading timetable" />
        </div>
      ) : (
        <>
          <div className="timetable-summary">
            <span>
              <CalendarDays size={18} />
              {selectedDay === "ALL"
                ? "Weekly schedule"
                : selectedDay === "TODAY"
                  ? "Today’s schedule"
                  : humanize(selectedDay)}
            </span>
            <span>
              {entries.length} classes <i /> {Number(hours.toFixed(1))} teaching
              hours <i /> {new Set(entries.map((e) => e.room)).size} rooms
            </span>
          </div>
          {entries.length ? (
            <div
              className={`timetable-days ${grouped.length === 1 ? "single-day" : ""}`}
            >
              {grouped.map(([day, dayEntries]) => (
                <section
                  className="timetable-day"
                  key={day}
                  aria-label={`${humanize(day)} classes`}
                >
                  <div className="timetable-day-heading">
                    <h2>{humanize(day)}</h2>
                    <span>{dayEntries.length} scheduled classes</span>
                  </div>
                  <div className="timetable-column-labels" aria-hidden="true">
                    <span>Time</span>
                    <span>Class</span>
                    <span>Location</span>
                    <span>Faculty</span>
                  </div>
                  {[...dayEntries]
                    .sort((a, b) => a.startTime.localeCompare(b.startTime))
                    .map((entry) => (
                      <article
                        className={`timetable-class ${entry.type.toLowerCase()} ${classStatus(entry) === "In progress" ? "is-current" : ""}`}
                        key={entry.id}
                      >
                        <div className="timetable-time">
                          <Clock3 size={15} />
                          <span>
                            <strong>{entry.startTime.slice(0, 5)}</strong>
                            <small>{entry.endTime.slice(0, 5)}</small>
                          </span>
                        </div>
                        <div className="timetable-course">
                          <span className="timetable-type">
                            {humanize(entry.type)}
                            {classStatus(entry) && (
                              <span className="timetable-live-status">
                                {classStatus(entry)}
                              </span>
                            )}
                          </span>
                          <h3>{entry.title}</h3>
                          {entry.title !== entry.subjectName && (
                            <p>{entry.subjectName}</p>
                          )}
                          <p>{entry.audience}</p>
                        </div>
                        <div className="timetable-location">
                          <MapPin size={16} />
                          <span>{entry.room}</span>
                        </div>
                        <div className="timetable-faculty">
                          <UserRound size={16} />
                          <span>{entry.facultyName}</span>
                        </div>
                      </article>
                    ))}
                </section>
              ))}
            </div>
          ) : (
            <section className="timetable-empty">
              <CalendarDays size={32} />
              <h2>No classes scheduled</h2>
              <p>
                There are no classes for this day. Choose another day or view
                the full week to plan ahead.
              </p>
              <button
                className="button-secondary"
                onClick={() => setSelectedDay("ALL")}
              >
                View full week
              </button>
            </section>
          )}
        </>
      )}
    </div>
  );
}
