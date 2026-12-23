import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
export type PageResult<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
};
export function usePagedRecords<T>(
  endpoint: string | null,
  filters: Record<string, unknown> = {},
) {
  const [page, setPage] = useState(1),
    [pageSize, setPageSize] = useState(20),
    [items, setItems] = useState<T[]>([]),
    [total, setTotal] = useState(0),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [revision, setRevision] = useState(0);
  const key = JSON.stringify(filters);
  useEffect(() => {
    if (!endpoint) return;
    const controller = new AbortController();
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setLoading(true);
      setError("");
      setItems([]);
      try {
        const { data } = await api.get<PageResult<T>>(endpoint, {
          params: { ...JSON.parse(key), page, pageSize },
          signal: controller.signal,
        });
        if (!active) return;
        const last = Math.max(1, Math.ceil(data.total / pageSize));
        if (page > last) {
          setPage(last);
          return;
        }
        setItems(data.items);
        setTotal(data.total);
      } catch (e) {
        if (active && !controller.signal.aborted) {
          setError(e instanceof Error ? e.message : "Unable to load records.");
          setItems([]);
          setTotal(0);
        }
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
      controller.abort();
    };
  }, [endpoint, key, page, pageSize, revision]);
  const reload = useCallback(() => setRevision((v) => v + 1), []);
  const reset = () => setPage(1);
  return {
    items,
    total,
    page,
    pageSize,
    loading,
    error,
    setPage,
    setPageSize: (size: number) => {
      setPageSize(size);
      setPage(1);
    },
    reset,
    reload,
  };
}
export function useDebouncedSearch(value: string) {
  const [query, setQuery] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(value.trim()), 250);
    return () => clearTimeout(timer);
  }, [value]);
  return query;
}
