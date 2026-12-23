import { createServer } from "node:http";
import handler from "../api/index.js";
import type { VercelRequest, VercelResponse } from "../server/http.js";
createServer(async (req, res) => {
  const request = req as VercelRequest,
    response = res as VercelResponse;
  const url = new URL(req.url || "/", "http://localhost");
  request.query = {
    ...Object.fromEntries(url.searchParams),
    route: url.pathname.replace(/^\/api\//, ""),
  };
  let buffer = "";
  for await (const chunk of req) {
    buffer += chunk;
    if (buffer.length > 65536) {
      res.statusCode = 413;
      res.end();
      return;
    }
  }
  try {
    request.body = buffer ? JSON.parse(buffer) : {};
  } catch {
    res.statusCode = 400;
    res.end();
    return;
  }
  response.status = (code) => {
    res.statusCode = code;
    return response;
  };
  response.json = (data) => {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(data));
    return response;
  };
  await handler(request, response);
}).listen(8080, "127.0.0.1", () =>
  console.log("CampusConnect API ready on 8080"),
);
