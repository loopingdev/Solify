import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4300);
const SOLIFY_SECRET_KEY = process.env.SOLIFY_SECRET_KEY || "sk_solify_demo_hackathon_2026";

const receivedWebhooks = [];

function verifySolifySignature(rawBody, sigHeader, secretKey) {
  if (!sigHeader || !secretKey) return false;
  const parts = Object.fromEntries(
    sigHeader.split(",").map((p) => {
      const idx = p.indexOf("=");
      return idx > 0 ? [p.slice(0, idx).trim(), p.slice(idx + 1).trim()] : [p.trim(), ""];
    })
  );
  if (!parts.t || !parts.v1) return false;
  const expected = crypto
    .createHmac("sha256", secretKey)
    .update(`${parts.t}.${rawBody}`)
    .digest("hex");
  const a = Buffer.from(parts.v1);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://localhost:${PORT}`);

  // 1. Live Webhook Receiver Endpoint (paste http://localhost:4300/webhooks/solify in Solify Merchant Console)
  if (req.method === "POST" && url.pathname === "/webhooks/solify") {
    let rawBody = "";
    req.on("data", (chunk) => (rawBody += chunk));
    req.on("end", () => {
      const sigHeader = req.headers["x-solify-signature"] || "";
      const eventHeader = req.headers["x-solify-event"] || "unknown";
      const verified = verifySolifySignature(rawBody, String(sigHeader), SOLIFY_SECRET_KEY);
      let parsed = null;
      try {
        parsed = JSON.parse(rawBody);
      } catch {
        // ignore invalid JSON
      }

      const entry = {
        id: parsed?.id || `wh_${Date.now()}`,
        event: parsed?.event || eventHeader,
        verified,
        sessionId: parsed?.data?.session?.id || null,
        status: parsed?.data?.session?.status || null,
        amountUsd: parsed?.data?.session?.amountUsd || null,
        receivedAt: new Date().toISOString(),
      };
      receivedWebhooks.unshift(entry);
      if (receivedWebhooks.length > 30) receivedWebhooks.pop();

      console.log(
        `[Webhook] ${entry.event} | verified=${verified} | session=${entry.sessionId} | $${entry.amountUsd ?? "?"}`
      );

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ received: true, verified }));
    });
    return;
  }

  // 2. Expose received webhooks to the sample React UI
  if (req.method === "GET" && url.pathname === "/api/webhooks-log") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ webhooks: receivedWebhooks }));
    return;
  }

  // 3. Serve index.html
  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("Not found");
});

server.listen(PORT, () => {
  console.log(`Sample Demo Store running at http://localhost:${PORT}`);
  console.log(`Webhook receiver ready at   http://localhost:${PORT}/webhooks/solify`);
});
