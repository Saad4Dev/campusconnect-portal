import { useState } from "react";
import { Button, TextField, Stack, Typography } from "@mui/material";
import { usePersistentState } from "../lib/storage";
import { useAuth } from "../context/AuthContext";
export function EventRegistration({ title }: { title: string }) {
  const { user } = useAuth();
  const [events, setEvents] = usePersistentState<string[]>(
    `campusconnect_events_${user?.id}`,
    [],
  );
  const joined = events.includes(title);
  return (
    <Button
      size="small"
      variant={joined ? "outlined" : "contained"}
      sx={{ mt: 2 }}
      onClick={() =>
        setEvents(
          joined ? events.filter((e) => e !== title) : [...events, title],
        )
      }
    >
      {joined ? "Registered · Cancel RSVP" : "RSVP"}
    </Button>
  );
}
export function DiscussionReplies({ id }: { id: number }) {
  const { user } = useAuth();
  const [replies, setReplies] = usePersistentState<
    Array<{ author: string; text: string }>
  >(`campusconnect_replies_${id}`, []);
  const [text, setText] = useState(""),
    [open, setOpen] = useState(false);
  return (
    <div>
      <Button size="small" onClick={() => setOpen(!open)}>
        {open
          ? "Hide discussion"
          : `Join discussion${replies.length ? ` · ${replies.length} new replies` : ""}`}
      </Button>
      {open && (
        <Stack spacing={2} sx={{ mt: 1 }}>
          {replies.map((r, i) => (
            <div className="list-card" key={i}>
              <Typography sx={{ fontWeight: 600 }}>{r.author}</Typography>
              <Typography variant="body2">{r.text}</Typography>
            </div>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) {
                setReplies([
                  ...replies,
                  {
                    author: user?.fullName || "Campus member",
                    text: text.trim(),
                  },
                ]);
                setText("");
              }
            }}
          >
            <TextField
              label="Your reply"
              required
              multiline
              fullWidth
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <Button type="submit" sx={{ mt: 1 }}>
              Post reply
            </Button>
          </form>
        </Stack>
      )}
    </div>
  );
}
