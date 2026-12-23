import { useEffect, useState } from "react";
import { Button, TextField, Alert, Stack } from "@mui/material";
import { api } from "../lib/api";
export default function AccountPage() {
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [message, setMessage] = useState(
      location.hash.includes("access_token") || new URLSearchParams(location.search).has("verified")
        ? "Email link verified. Open your workspace or continue below."
        : "",
    ),
    [busy, setBusy] = useState(false);
  const params = new URLSearchParams(location.hash.slice(1));
  const token = params.get("access_token");
  const recovery =
    new URLSearchParams(location.search).has("recovery") ||
    ["recovery", "invite"].includes(params.get("type") || "");
  useEffect(() => {
    const params = new URLSearchParams(location.hash.slice(1));
    if (token) {
      localStorage.setItem("campusconnect_token", token);
      const refresh = params.get("refresh_token");
      if (refresh) localStorage.setItem("campusconnect_refresh", refresh);
      window.location.replace(recovery ? "/account?recovery=1" : "/account?verified=1");
    }
  }, [token, recovery]);
  return (
    <main className="auth-layout">
      <section
        className="panel-card"
        style={{
          maxWidth: 500,
          margin: "60px auto",
          padding: 32,
          width: "100%",
        }}
      >
        <Stack spacing={3}>
          <h1>{recovery ? "Reset your password" : "Account access"}</h1>
          {message && <Alert severity="info">{message}</Alert>}
          {recovery ? (
            <TextField
              label="New password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          ) : (
            <TextField
              label="Email address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
          <Button
            disabled={busy}
            variant="contained"
            onClick={async () => {
              setBusy(true);
              try {
                const { data } = await (recovery
                  ? api.put("/auth/password", { password })
                  : api.post("/auth/recover", { email }));
                setMessage(data.message);
              } catch {
                setMessage(
                  "Unable to complete this request. Please try again.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy
              ? "Please wait…"
              : recovery
                ? "Update password"
                : "Send password reset link"}
          </Button>
          <a href="/login">Back to sign in</a>
        </Stack>
      </section>
    </main>
  );
}
