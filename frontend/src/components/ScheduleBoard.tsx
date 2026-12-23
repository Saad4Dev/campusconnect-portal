import { WeekNavigator } from "./WeekNavigator";
import { Save } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Alert, Button, MenuItem, Stack, TextField } from "@mui/material";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
type Entry = {
  id: number;
  subject_id: number;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room: string;
  type: string;
  subjects: { name: string };
};
const weekdays = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
];
export function ScheduleBoard() {
  const { user } = useAuth();
  const manage = ["ADMIN", "HOD"].includes(user?.role || "");
  const [entries, setEntries] = useState<Entry[]>([]),
    [subjects, setSubjects] = useState<Array<{ id: number; name: string }>>([]),
    [day, setDay] = useState("ALL"),
    [editing, setEditing] = useState<Partial<Entry> | null>(null),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const [e, s] = await Promise.all([
        api.get("/timetable"),
        api.get("/subjects"),
      ]);
      setEntries(e.data);
      setSubjects(s.data);
    } catch {
      setMessage("Unable to load timetable.");
    }
  }, []);
  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);
  return (
    <Stack spacing={2}>
      <WeekNavigator
        selected={day}
        onSelect={(value) =>
          setDay(
            value === "TODAY"
              ? new Date()
                  .toLocaleDateString("en-US", { weekday: "long" })
                  .toUpperCase()
              : value,
          )
        }
      />
      {message && <Alert severity="info">{message}</Alert>}
      <div className="flex flex-wrap gap-3">
        <TextField
          select
          label="View classes"
          value={day}
          onChange={(e) => setDay(e.target.value)}
        >
          <MenuItem value="ALL">Full week</MenuItem>
          {weekdays.map((d) => (
            <MenuItem value={d} key={d}>
              {d.toLowerCase()}
            </MenuItem>
          ))}
        </TextField>
        {manage && (
          <Button
            onClick={() =>
              setEditing({
                subject_id: subjects[0]?.id,
                day_of_week: "MONDAY",
                start_time: "09:00",
                end_time: "10:00",
                room: "",
                type: "LECTURE",
              })
            }
          >
            Schedule class
          </Button>
        )}
      </div>
      {editing && (
        <section className="panel-card" style={{ padding: 24 }}>
          <Stack spacing={2}>
            <h2>{editing.id ? "Edit class" : "Schedule a class"}</h2>
            <TextField
              select
              label="Subject"
              value={editing.subject_id || ""}
              onChange={(e) =>
                setEditing({ ...editing, subject_id: Number(e.target.value) })
              }
            >
              {subjects.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Day"
              value={editing.day_of_week || "MONDAY"}
              onChange={(e) =>
                setEditing({ ...editing, day_of_week: e.target.value })
              }
            >
              {weekdays.map((d) => (
                <MenuItem key={d} value={d}>
                  {d}
                </MenuItem>
              ))}
            </TextField>
            {["start_time", "end_time", "room"].map((field) => (
              <TextField
                key={field}
                label={field.replaceAll("_", " ")}
                type={field.includes("time") ? "time" : "text"}
                value={String(editing[field as keyof Entry] || "")}
                onChange={(e) =>
                  setEditing({ ...editing, [field]: e.target.value })
                }
                slotProps={{ inputLabel: { shrink: true } }}
              />
            ))}
            <TextField
              select
              label="Class type"
              value={editing.type || "LECTURE"}
              onChange={(e) => setEditing({ ...editing, type: e.target.value })}
            >
              {["LECTURE", "LAB", "EXAM"].map((t) => (
                <MenuItem key={t} value={t}>
                  {t}
                </MenuItem>
              ))}
            </TextField>
            <div className="flex gap-2">
              <Button
                disabled={busy || !editing.room || !editing.subject_id}
                loading={busy}
                variant="contained"
                startIcon={<Save size={17} />}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await api.post("/timetable/manage", editing);
                    setEditing(null);
                    await refresh();
                    setMessage("Class schedule saved.");
                  } catch {
                    setMessage(
                      "Unable to save. Check times, room and subject access.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Save class
              </Button>
              <Button onClick={() => setEditing(null)}>Cancel</Button>
            </div>
          </Stack>
        </section>
      )}
      <div className="timetable-days">
        {weekdays
          .filter((d) => day === "ALL" || day === d)
          .map((d) => {
            const classes = entries
              .filter((e) => e.day_of_week === d)
              .sort((a, b) => a.start_time.localeCompare(b.start_time));
            return classes.length ? (
              <section className="timetable-day" key={d}>
                <div className="timetable-day-heading">
                  <h2>
                    {d.toLowerCase().replace(/^./, (c) => c.toUpperCase())}
                  </h2>
                  <span>{classes.length} classes</span>
                </div>
                {classes.map((e) => (
                  <article className="list-card" key={e.id}>
                    <strong>{e.subjects?.name}</strong>
                    <p>
                      {e.start_time.slice(0, 5)}–{e.end_time.slice(0, 5)} ·{" "}
                      {e.room} · {e.type.toLowerCase()}
                    </p>
                    {manage && (
                      <>
                        <Button
                          onClick={() =>
                            setEditing({
                              ...e,
                              start_time: e.start_time.slice(0, 5),
                              end_time: e.end_time.slice(0, 5),
                            })
                          }
                        >
                          Edit
                        </Button>
                        <Button
                          color="error"
                          onClick={async () => {
                            if (!window.confirm("Remove this scheduled class?"))
                              return;
                            try {
                              await api.delete("/timetable/manage", {
                                data: { id: e.id },
                              });
                              await refresh();
                            } catch {
                              setMessage("Unable to remove class.");
                            }
                          }}
                        >
                          Remove
                        </Button>
                      </>
                    )}
                  </article>
                ))}
              </section>
            ) : null;
          })}
      </div>
      {!entries.some((e) => day === "ALL" || e.day_of_week === day) && (
        <section className="panel-card" style={{ padding: 24 }}>
          No classes scheduled for this view.
        </section>
      )}
    </Stack>
  );
}
