import { Button, Alert } from "@mui/material";
import { usePersistentState } from "../lib/storage";
import { useAuth } from "../context/AuthContext";
export function DemoApplication({ id }: { id: number }) {
  const { user } = useAuth();
  const [applications, setApplications] = usePersistentState<number[]>(
    `campusconnect_applications_${user?.id}`,
    [],
  );
  const [saved, setSaved] = usePersistentState<number[]>(
    `campusconnect_saved_${user?.id}`,
    [],
  );
  const applied = applications.includes(id);
  return (
    <div>
      <div className="flex flex-wrap gap-2 mt-3">
        <Button
          variant="contained"
          size="small"
          disabled={applied}
          onClick={() => setApplications([...applications, id])}
        >
          {applied ? "Application saved" : "Try application"}
        </Button>
        <Button
          variant="outlined"
          size="small"
          onClick={() =>
            setSaved(
              saved.includes(id)
                ? saved.filter((v) => v !== id)
                : [...saved, id],
            )
          }
        >
          {saved.includes(id) ? "Saved · Remove" : "Save opportunity"}
        </Button>
      </div>
      {applied && (
        <Alert severity="success" sx={{ mt: 1 }}>
          Preview application saved on this device; not submitted to the employer.
        </Alert>
      )}
    </div>
  );
}
