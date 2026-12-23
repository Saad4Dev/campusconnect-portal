import { usePagedRecords, useDebouncedSearch } from "../lib/pagination";
import { RecordPagination } from "./RecordPagination";
import { useState } from "react";
import { Alert, Button, MenuItem, Stack, TextField } from "@mui/material";
import { api } from "../lib/api";
const configs: Record<string, string[]> = {
  departments: ["name"],
  courses: ["name", "department_id"],
  subjects: ["name", "code", "course_id", "semester", "faculty_id"],
  enrolments: ["student_id", "subject_id"],
  timetable: [
    "subject_id",
    "day_of_week",
    "start_time",
    "end_time",
    "room",
    "type",
  ],
};
export function AcademicManager() {
  const [table, setTable] = useState("departments"),
    [values, setValues] = useState<Record<string, string>>({}),
    [message, setMessage] = useState(""),
    [editing, setEditing] = useState<number | null>(null);
  const memberships = usePagedRecords<{
    id: number;
    profiles: { full_name: string };
    departments: { name: string };
  }>("/memberships");
  const requests = memberships.items;
  const [search, setSearch] = useState(""),
    [profileSearch, setProfileSearch] = useState("");
  const list = usePagedRecords<Record<string, string | number | null>>(
    "/admin/academic",
    { table, q: useDebouncedSearch(search) },
  );
  const profiles = usePagedRecords<Record<string, string | number | null>>(
    "/admin/academic",
    { table: "profiles", q: useDebouncedSearch(profileSearch) },
  );
  return (
    <section className="panel-card" style={{ padding: 24 }}>
      <Stack spacing={2}>
        <h2>Academic administration</h2>
        <p>
          Create departments and courses before subjects, enrolments and
          schedules. Record IDs are shown in academic exports.
        </p>
        {message && <Alert severity="info">{message}</Alert>}
        <TextField
          select
          label="Record type"
          value={table}
          onChange={(e) => {
            setTable(e.target.value);
            list.reset();
            setSearch("");
            setValues({});
            setEditing(null);
          }}
        >
          {Object.keys(configs).map((k) => (
            <MenuItem key={k} value={k}>
              {k}
            </MenuItem>
          ))}
        </TextField>
        {configs[table].map((field) => (
          <TextField
            key={field}
            label={field.replaceAll("_", " ")}
            value={values[field] || ""}
            onChange={(e) => setValues({ ...values, [field]: e.target.value })}
            helperText={
              field === "day_of_week"
                ? "MONDAY–SUNDAY"
                : field === "type"
                  ? "LECTURE, LAB or EXAM"
                  : field.endsWith("_time")
                    ? "24-hour HH:MM"
                    : undefined
            }
          />
        ))}
        <Button
          variant="contained"
          onClick={async () => {
            try {
              const record = Object.fromEntries(
                Object.entries(values).map(([k, v]) => [
                  k,
                  k.endsWith("_id") || k === "semester"
                    ? v
                      ? Number(v)
                      : null
                    : v,
                ]),
              );
              const { data } = await (editing
                ? api.put("/admin/academic", { table, record, id: editing })
                : api.post("/admin/academic", { table, record }));
              list.reload();
              profiles.reload();
              setEditing(null);
              setMessage(`Record created: ${JSON.stringify(data)}`);
              setValues({});
            } catch {
              setMessage(
                "Unable to create record. Check the IDs, fields and constraints.",
              );
            }
          }}
        >
          {editing ? "Save academic record" : "Create academic record"}
        </Button>
        <h3>Existing {table}</h3>
        <TextField
          label="Search academic records"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            list.reset();
          }}
          helperText={
            table === "enrolments" ? "Search by student ID" : undefined
          }
        />
        {list.error && <Alert severity="error">{list.error}</Alert>}
        <RecordPagination {...list} />
        {list.items.map((row, index) => (
          <div className="list-card" key={String(row.id || index)}>
            <p>
              {Object.entries(row)
                .map(([k, v]) => `${k.replaceAll("_", " ")}: ${v ?? "—"}`)
                .join(" · ")}
            </p>
            {table !== "enrolments" && (
              <Button
                onClick={() => {
                  setEditing(Number(row.id));
                  setValues(
                    Object.fromEntries(
                      configs[table].map((k) => [
                        k,
                        row[k] === null ? "" : String(row[k] ?? ""),
                      ]),
                    ),
                  );
                }}
              >
                Edit
              </Button>
            )}
            <Button
              color="error"
              onClick={async () => {
                if (
                  !window.confirm(
                    "Delete this academic record? Related records may prevent deletion.",
                  )
                )
                  return;
                try {
                  await api.delete("/admin/academic", {
                    data: {
                      table,
                      id: row.id,
                      student_id: row.student_id,
                      subject_id: row.subject_id,
                    },
                  });
                  list.reload();
                  profiles.reload();
                  setMessage("Record deleted.");
                } catch {
                  setMessage(
                    "Unable to delete. Remove dependent records first.",
                  );
                }
              }}
            >
              Delete
            </Button>
          </div>
        ))}
        <details>
          <summary>Profile reference</summary>
          <TextField
            label="Search profiles"
            value={profileSearch}
            onChange={(e) => {
              setProfileSearch(e.target.value);
              profiles.reset();
            }}
          />
          {profiles.error && <Alert severity="error">{profiles.error}</Alert>}
          <RecordPagination {...profiles} />
          {profiles.items.map((p) => (
            <p key={p.id}>
              {p.id} · {p.full_name} · {p.role}
            </p>
          ))}
        </details>
        <h3>Department access requests</h3>
        {memberships.error && (
          <Alert severity="error">{memberships.error}</Alert>
        )}
        <RecordPagination {...memberships} />
        {requests.map((r) => (
          <div key={r.id}>
            <span>
              {r.profiles.full_name} · {r.departments.name}
            </span>
            <Button
              onClick={async () => {
                try {
                  await api.post("/admin/approve-membership", {
                    requestId: r.id,
                  });
                  memberships.reload();
                } catch {
                  setMessage("Unable to approve request.");
                }
              }}
            >
              Approve
            </Button>
          </div>
        ))}
        <h3>Assign staff role</h3>
        <TextField
          label="Profile ID"
          value={values.target || ""}
          onChange={(e) => setValues({ ...values, target: e.target.value })}
        />
        <TextField
          select
          label="Role"
          value={values.role || "STUDENT"}
          onChange={(e) => setValues({ ...values, role: e.target.value })}
        >
          {["STUDENT", "FACULTY", "HOD", "ADMIN"].map((k) => (
            <MenuItem key={k} value={k}>
              {k}
            </MenuItem>
          ))}
        </TextField>
        <Button
          onClick={async () => {
            try {
              await api.post("/admin/roles", {
                targetId: Number(values.target),
                role: values.role || "STUDENT",
              });
              setMessage("Role assigned.");
            } catch {
              setMessage("Unable to assign role.");
            }
          }}
        >
          Assign role
        </Button>
      </Stack>
    </section>
  );
}
