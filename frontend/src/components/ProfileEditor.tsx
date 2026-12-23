import { useState } from "react";
import { Pencil, Save } from "lucide-react";
import {
  Alert,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Stack,
} from "@mui/material";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
export function ProfileEditor() {
  const { user, updateProfile } = useAuth();
  const [open, setOpen] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [name, setName] = useState(user?.fullName || ""),
    [phone, setPhone] = useState(user?.phoneNumber || "");
  return (
    <div>
      <Button variant="outlined" startIcon={<Pencil size={17} />} onClick={() => setOpen(true)}>
        Edit profile
      </Button>
      <Dialog
        open={open}
        onClose={() => !busy && setOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Edit your profile</DialogTitle>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              const { data } = await api.put("/auth/me", {
                fullName: name,
                phoneNumber: phone,
                division: user?.division,
              });
              updateProfile(data);
              setOpen(false);
            } catch (e) {
              setError(
                e instanceof Error ? e.message : "Unable to save profile.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <DialogContent>
            <Stack spacing={3} sx={{ mt: 1 }}>
              {error && <Alert severity="error">{error}</Alert>}
              <TextField
                label="Full name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <TextField
                label="Phone number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                slotProps={{
                  htmlInput: { pattern: "[+0-9 ()-]{7,20}", type: "tel" },
                }}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
            <Button type="submit" variant="contained" loading={busy} startIcon={<Save size={17} />}>
              {busy ? "Saving…" : "Save profile"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </div>
  );
}
