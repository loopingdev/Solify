import app from "../dist/index.js";

export default function handler(req, res) {
  try {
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
    return app(req, res);
  } catch (err) {
    console.error("[Solify Vercel Handler Error]", err);
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: err?.message || "Internal server error" }));
  }
}
