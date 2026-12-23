import { useEffect, useState } from "react";
import { Upload, ExternalLink, Trash2 } from "lucide-react";
import { Alert, Button } from "@mui/material";
import { api } from "../lib/api";
export function DocumentUpload() {
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [files, setFiles] = useState<Array<{ id: string; name: string }>>([]);
  const refresh = () =>
    api
      .get("/files")
      .then((r) => setFiles(r.data))
      .catch(() => setMessage("Unable to load documents."));
  useEffect(() => {
    void refresh();
  }, []);
  return (
    <section className="panel-card" style={{ padding: 24 }}>
      <h2>Private documents</h2>
      <p>PDF, PNG, JPEG or text · Up to 5 MB per file · 50 files per account</p>
      {message && <Alert severity="info">{message}</Alert>}
      <Button component="label" loading={busy} variant="outlined" startIcon={<Upload size={17} />}>
        {busy ? "Uploading…" : "Upload document"}
        <input
          hidden
          disabled={busy}
          type="file"
          accept="application/pdf,image/jpeg,image/png,text/plain"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            if (file.size > 5 * 1024 * 1024) {
              setMessage("Choose a file smaller than 5 MB.");
              return;
            }
            setBusy(true);
            try {
              const { data } = await api.post("/files/upload", {
                name: file.name.replace(/[^a-zA-Z0-9_.-]/g, "_"),
                type: file.type,
              });
              const response = await fetch(data.signedUrl, {
                method: "PUT",
                headers: { "Content-Type": file.type },
                body: file,
              });
              if (!response.ok) throw Error();
              setMessage("Your private document is securely stored.");
              await refresh();
            } catch {
              setMessage(
                "Upload failed. Check the file type and your storage allowance.",
              );
            } finally {
              setBusy(false);
            }
          }}
        />
      </Button>
      {files.map((file) => (
        <div className="list-card flex flex-wrap gap-2" key={file.id}>
          <span>{file.name.replace(/^[a-f0-9-]{36}-/, "")}</span>
          <Button
            startIcon={<ExternalLink size={17} />}
            onClick={async () => {
              try {
                const { data } = await api.post("/files/access", {
                  name: file.name,
                });
                window.open(data.signedUrl, "_blank", "noopener,noreferrer");
              } catch {
                setMessage("Unable to open document.");
              }
            }}
          >
            Open
          </Button>
          <Button
            startIcon={<Trash2 size={17} />}
            color="error"
            onClick={async () => {
              if (!window.confirm("Permanently delete this document?")) return;
              try {
                await api.delete("/files", { data: { name: file.name } });
                await refresh();
              } catch {
                setMessage("Unable to delete document.");
              }
            }}
          >
            Delete
          </Button>
        </div>
      ))}
    </section>
  );
}
