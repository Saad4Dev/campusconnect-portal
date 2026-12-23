import { useEffect, useState } from "react";
import { Alert, Button, MenuItem, TextField } from "@mui/material";
import { api } from "../lib/api";
export function MembershipRequest() {
  const [departments, setDepartments] = useState<
      Array<{ id: number; name: string }>
    >([]),
    [department, setDepartment] = useState(""),
    [message, setMessage] = useState("");
  useEffect(() => {
    api
      .get("/departments")
      .then((r) => setDepartments(r.data))
      .catch(() => setMessage("Unable to load departments."));
  }, []);
  return (
    <section className="panel-card" style={{ padding: 24 }}>
      <h2>Join your department</h2>
      <p>
        Your administrator reviews department access before private academic
        records become available.
      </p>
      {message && <Alert severity="info">{message}</Alert>}
      <TextField
        select
        fullWidth
        label="Department"
        value={department}
        onChange={(e) => setDepartment(e.target.value)}
      >
        {departments.map((d) => (
          <MenuItem key={d.id} value={d.id}>
            {d.name}
          </MenuItem>
        ))}
      </TextField>
      <Button
        disabled={!department}
        onClick={async () => {
          try {
            await api.post("/memberships", {
              departmentId: Number(department),
            });
            setMessage(
              "Request submitted. Your campus administrator will review it.",
            );
          } catch {
            setMessage(
              "Unable to send request. You may already have a pending request.",
            );
          }
        }}
      >
        Request access
      </Button>
      {!departments.length && (
        <p>Your administrator is setting up campus departments.</p>
      )}
    </section>
  );
}
