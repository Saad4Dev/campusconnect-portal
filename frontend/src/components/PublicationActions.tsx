import { useCallback, useEffect, useState } from "react";
import { Alert, Button, TextField } from "@mui/material";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
type Interaction = {
  id: number;
  owner_id: number;
  publication_id: number;
  kind: string;
  content: string | null;
};
export function PublicationActions({
  id,
  module,
}: {
  id: number;
  module: string;
}) {
  const { user } = useAuth();
  const [items, setItems] = useState<Interaction[]>([]),
    [reply, setReply] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const refresh = useCallback(
    () =>
      api
        .get<Interaction[]>("/interactions")
        .then((r) => setItems(r.data.filter((x) => x.publication_id === id))),
    [id],
  );
  useEffect(() => {
    void refresh().catch(() => setMessage("Unable to load activity."));
  }, [refresh]);
  const mine = (kind: string) =>
    items.some((i) => i.kind === kind && i.owner_id === user?.id);
  const toggle = async (kind: string) => {
    setBusy(true);
    try {
      if (mine(kind) && kind !== "reply")
        await api.delete("/interactions", {
          data: { publicationId: id, kind },
        });
      else
        await api.post("/interactions", {
          publicationId: id,
          kind,
          content: reply,
        });
      await refresh();
      setMessage(kind === "reply" ? "Reply saved." : "Your activity is saved.");
      setReply("");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Unable to save activity.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div style={{ marginTop: 16 }}>
      {message && <Alert severity="info">{message}</Alert>}
      <div className="flex flex-wrap gap-2">
        {module === "opportunities" && (
          <>
            <Button
              disabled={busy}
              variant="contained"
              onClick={() => void toggle("application")}
            >
              {mine("application") ? "Withdraw application" : "Apply"}
            </Button>
            <Button disabled={busy} onClick={() => void toggle("saved")}>
              {mine("saved") ? "Saved · Remove" : "Save opportunity"}
            </Button>
          </>
        )}
        {module === "events" && (
          <Button disabled={busy} onClick={() => void toggle("registration")}>
            {mine("registration") ? "Registered · Cancel" : "Register"}
          </Button>
        )}
      </div>
      {['ADMIN','FACULTY','HOD'].includes(user?.role || '') && ['events','opportunities'].includes(module) && <details><summary>Campus participation ({items.filter(i=>['application','registration'].includes(i.kind)).length})</summary>{items.filter(i=>['application','registration'].includes(i.kind)).map(i=><p key={i.id}>Profile {i.owner_id} · {i.kind==='application'?'Application received':'Registered'}</p>)}</details>}
      {module === "discussions" && (
        <>
          {items
            .filter((i) => i.kind === "reply")
            .map((i) => (
              <article className="list-card" key={i.id}>
                <strong>
                  {i.owner_id === user?.id ? "Your reply" : "Campus member"}
                </strong>
                <p>{i.content}</p>
              </article>
            ))}
          <TextField
            fullWidth
            multiline
            label="Your reply"
            value={reply}
            onChange={(e) => setReply(e.target.value)}
          />
          <Button
            disabled={busy || !reply.trim()}
            onClick={() => void toggle("reply")}
          >
            {mine("reply") ? "Update your reply" : "Post reply"}
          </Button>
        </>
      )}
    </div>
  );
}
