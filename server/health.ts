export type HealthCheck = { status: "ok" | "unavailable"; latencyMs: number };
export async function backendHealth(fetcher: typeof fetch = fetch) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  let databaseCheckedAt: string | undefined;
  const probe = async (path: string, database = false): Promise<HealthCheck> => {
    const started = Date.now();
    try {
      if (!url || !key) throw new Error("Not configured");
      const response = await fetcher(url + path, {
        method: database ? "POST" : "GET",
        headers: { apikey: key, "Content-Type": "application/json" },
        ...(database ? { body: "{}" } : {}),
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Unavailable");
      const data = await response.json();
      if (database) {
        const timestamp = Date.parse(data.checkedAt);
        if (data.database !== true || data.schema !== true || !Number.isFinite(timestamp) || Math.abs(Date.now() - timestamp) > 120000) throw new Error("Invalid database probe");
        databaseCheckedAt = data.checkedAt;
      } else if (typeof data.version !== "string" || !data.version) throw new Error("Invalid authentication probe");
      return { status: "ok", latencyMs: Date.now() - started };
    } catch {
      return { status: "unavailable", latencyMs: Date.now() - started };
    }
  };
  const [database, authentication] = await Promise.all([
    probe("/rest/v1/rpc/backend_health", true),
    probe("/auth/v1/health"),
  ]);
  const healthy = database.status === "ok" && authentication.status === "ok";
  return {
    statusCode: healthy ? 200 : 503,
    body: {
      status: healthy ? "ok" : "degraded",
      checkedAt: new Date().toISOString(),
      accountsConfigured: !!(url && key),
      checks: { api: { status: "ok" }, database, authentication },
      ...(databaseCheckedAt ? { databaseCheckedAt } : {}),
      ...(!healthy ? { message: "Live campus services are temporarily unavailable. Guest preview is still available." } : {}),
    },
  };
}
