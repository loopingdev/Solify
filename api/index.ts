import type { IncomingMessage, ServerResponse } from "node:http";
import app from "../src/index.js";

export default function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.url && req.url.includes("__path=")) {
    const parsed = new URL(req.url, "http://localhost");
    const origPath = parsed.searchParams.get("__path");
    if (origPath) {
      parsed.searchParams.delete("__path");
      const remainingQs = parsed.searchParams.toString();
      const normalized = origPath.startsWith("/") ? origPath : `/${origPath}`;
      req.url = remainingQs ? `${normalized}?${remainingQs}` : normalized;
    }
  }
  return (app as any)(req, res);
}
