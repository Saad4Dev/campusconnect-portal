import { Button, MenuItem, TextField } from "@mui/material";
export function RecordPagination({
  page,
  pageSize,
  total,
  loading,
  setPage,
  setPageSize,
}: {
  page: number;
  pageSize: number;
  total: number;
  loading: boolean;
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav aria-label="Record pagination" className="record-pagination">
      <span aria-live="polite">
        {total
          ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total.toLocaleString()} records`
          : "0 records"}{" "}
        · Page {page} of {pages.toLocaleString()}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <TextField
          select
          size="small"
          label="Rows per page"
          value={pageSize}
          disabled={loading}
          onChange={(e) => setPageSize(Number(e.target.value))}
        >
          {[10, 20, 50].map((n) => (
            <MenuItem key={n} value={n}>
              {n}
            </MenuItem>
          ))}
        </TextField>
        <Button disabled={loading || page <= 1} onClick={() => setPage(1)}>
          First
        </Button>
        <Button
          disabled={loading || page <= 1}
          onClick={() => setPage(page - 1)}
        >
          Previous
        </Button>
        <Button
          disabled={loading || page >= pages}
          onClick={() => setPage(page + 1)}
        >
          Next
        </Button>
        <Button
          disabled={loading || page >= pages}
          onClick={() => setPage(pages)}
        >
          Last
        </Button>
      </div>
    </nav>
  );
}
