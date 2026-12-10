let appPromise = null;

async function loadApp() {
  if (!appPromise) {
    appPromise = import("../dist/index.js").then((m) => m.default);
  }
  return appPromise;
}

export default async function handler(req, res) {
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
    const app = await loadApp();
    await new Promise((resolve, reject) => {
      res.on("finish", resolve);
      res.on("close", resolve);
      res.on("error", reject);
      app(req, res);
    });
  } catch (err) {
    appPromise = null;
    console.error("[Solify Vercel Handler Error]", err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          error: err?.message || "Internal server error",
          code: err?.code || undefined,
        })
      );
    }
  }
}
