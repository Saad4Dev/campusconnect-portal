import { useState } from "react";
import { Save, Trash2 } from "lucide-react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
} from "@mui/material";
import { api } from "../lib/api";
import { DEMO_MODE } from "../lib/demoService";
import { humanize } from "../lib/format";
type EditableRecord = { id: number; title: string };
export function RecordActions({
  record,
  collection,
  onSaved,
}: {
  record: EditableRecord;
  collection: string;
  onSaved: () => Promise<void>;
}) {
  const [mode, setMode] = useState<"edit" | "delete" | null>(null),
    [values, setValues] = useState<Record<string, unknown>>({}),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (!DEMO_MODE) return null;
  const fields =
    collection === "notices"
      ? ["title", "content"]
      : collection === "resources"
        ? ["title", "description", "subjectName", "resourceUrl"]
        : [
            "title",
            "company",
            "description",
            "location",
            "stipend",
            "deadline",
            "applyUrl",
          ];
  return (
    <>
      <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
        <Button
          size="small"
          onClick={() => {
            setValues({ ...record });
            setError("");
            setMode("edit");
          }}
        >
          Edit
        </Button>
        <Button
          size="small"
          color="error"
          onClick={() => {
            setError("");
            setMode("delete");
          }}
        >
          Delete
        </Button>
      </Stack>
      <Dialog
        open={!!mode}
        onClose={() => !busy && setMode(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {mode === "edit" ? "Edit publication" : "Delete publication?"}
        </DialogTitle>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              if (mode === "delete")
                await api.delete(`/${collection}/${record.id}`);
              else await api.put(`/${collection}/${record.id}`, values);
              await onSaved();
              setMode(null);
            } catch (e) {
              setError(e instanceof Error ? e.message : "Please try again.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <DialogContent>
            <Stack spacing={2}>
              {error && <Alert severity="error">{error}</Alert>}
              {mode === "delete" ? (
                <p>
                  “{record.title}” will be removed from this preview workspace. This
                  cannot be undone.
                </p>
              ) : (
                fields.map((field) => (
                  <TextField
                    key={field}
                    required={!["stipend", "applyUrl"].includes(field)}
                    type={field === "deadline" ? "date" : "text"}
                      slotProps={field === "deadline" ? { inputLabel: { shrink: true } } : {}}
                      label={humanize(field.replace(/([A-Z])/g, " $1"))}
                    value={values[field] ?? ""}
                    multiline={["content", "description"].includes(field)}
                    minRows={["content", "description"].includes(field) ? 3 : 1}
                    onChange={(e) =>
                      setValues({ ...values, [field]: e.target.value })
                    }
                  />
                ))
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setMode(null)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" loading={busy} color={mode === "delete" ? "error" : "primary"} startIcon={mode === "delete" ? <Trash2 size={17} /> : <Save size={17} />}>
              {busy
                ? "Saving…"
                : mode === "delete"
                  ? "Delete publication"
                  : "Save changes"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
}
