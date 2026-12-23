import { useEffect, useRef, useState } from "react";
import { Alert, Button } from "@mui/material";
import { api } from "../lib/api";
import { csvCell, downloadFile } from "../lib/reportExport";
export function ExportRecords({
  endpoint,
  filters,
  format = "json",
}: {
  endpoint: string;
  filters: Record<string, unknown>;
  format?: "json" | "csv";
}) {
  const [progress, setProgress] = useState<number | null>(null),
    [error, setError] = useState(""),
    [paused, setPaused] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const filterKey = JSON.stringify(filters);
  useEffect(() => () => abort.current?.abort(), [endpoint, filterKey]);
  const start = async () => {
    const controller = new AbortController();
    abort.current = controller;
    setProgress(0);
    setError("");
    try {
      let after = 0,
        through: number | undefined;
      const parts: BlobPart[] = [];
      let count = 0,
        bytes = 0;
      if (format === "json") parts.push("[");
      else
        parts.push(
          "\uFEFF" +
            [
              "Record ID",
              "Date",
              "Subject",
              "Student",
              "Student ID",
              "Status",
              "Remarks",
            ]
              .map(csvCell)
              .join(",") +
            "\r\n",
        );
      for (;;) {
        const fetchBatch = () =>
          api.get<{
            items: Array<Record<string, unknown>>;
            through: number;
            next: number | null;
          }>(endpoint, {
            params: { ...filters, export: "1", after, through },
            signal: controller.signal,
          });
        let response;
        for (let attempt = 0; ; attempt++) {
          try {
            response = await fetchBatch();
            break;
          } catch (e) {
            if (
              controller.signal.aborted ||
              (e as { response?: { status: number } }).response?.status !==
                429 ||
              attempt >= 3
            )
              throw e;
            setPaused(true);
            await new Promise<void>((resolve, reject) => {
              const timer = setTimeout(() => {
                controller.signal.removeEventListener("abort", cancel);
                resolve();
              }, 60000);
              const cancel = () => {
                clearTimeout(timer);
                reject(new Error("Export cancelled"));
              };
              controller.signal.addEventListener("abort", cancel, {
                once: true,
              });
            });
            setPaused(false);
          }
        }
        const { data } = response;
        through = data.through;
        for (const row of data.items) {
          bytes += new TextEncoder().encode(JSON.stringify(row)).length;
          if (bytes > 50 * 1024 * 1024)
            throw new Error(
              "This export exceeds 50 MB. Narrow your filters and export separate date ranges.",
            );
          if (format === "json") {
            parts.push((count ? ",\n" : "") + JSON.stringify(row));
          } else {
            parts.push(
              [
                row.id,
                row.attendance_date,
                (row.subjects as { name?: string })?.name,
                row.studentName,
                row.student_id,
                row.status,
                row.remarks,
              ]
                .map(csvCell)
                .join(",") + "\r\n",
            );
          }
          count++;
        }
        setProgress(count);
        if (count > 100000)
          throw new Error(
            "This export is too large for one browser download. Narrow the date range or search, then export again.",
          );
        if (data.next === null) break;
        if (data.next <= after)
          throw new Error("Export did not advance. Please retry.");
        after = data.next;
      }
      if (controller.signal.aborted) return;
      if (format === "json") parts.push("]");
      downloadFile(
        parts,
        format === "json" ? "application/json" : "text/csv;charset=utf-8",
        endpoint.split("/").pop() +
          "-" +
          new Date().toISOString().slice(0, 10) +
          "." +
          format,
      );
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          e instanceof Error ? e.message : "Export failed. Please retry.",
        );
    } finally {
      setPaused(false);
      setProgress(null);
      abort.current = null;
    }
  };
  return (
    <div>
      {progress === null ? (
        <Button onClick={() => void start()}>
          Export all matching {format.toUpperCase()}
        </Button>
      ) : (
        <>
          <span role="status">
            Exporting {progress.toLocaleString()} records…{" "}
            {paused ? "Paused for rate limit; resumes automatically." : ""}
          </span>
          <Button
            onClick={() => {
              abort.current?.abort();
            }}
          >
            Cancel export
          </Button>
        </>
      )}
      {error && <Alert severity="error">{error}</Alert>}
    </div>
  );
}
