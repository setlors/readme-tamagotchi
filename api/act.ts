import type { VercelRequest, VercelResponse } from "@vercel/node";
import { acquireCooldown, commitAction, syncCommits } from "../lib/db";
import { isAction } from "../lib/gameLogic";

function clientIp(req: VercelRequest): string {
  const fwd = req.headers["x-forwarded-for"];
  const first = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(",")[0]?.trim();
  return (
    first ||
    (req.headers["x-real-ip"] as string) ||
    req.socket?.remoteAddress ||
    "unknown"
  );
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const target = `https://github.com/${process.env.GITHUB_USERNAME ?? "setlors"}`;

  try {
    const raw = req.query.type;
    const type = Array.isArray(raw) ? raw[0] : raw;
    if (req.method === "GET" && isAction(type)) {
      await syncCommits().catch((err) =>
        console.error("syncCommits failed", err),
      );
      if (await acquireCooldown(clientIp(req))) {
        await commitAction(type);
      }
    }
  } catch (err) {
    console.error("act failed", err);
  }

  res.setHeader("Cache-Control", "no-store");
  res.redirect(302, target);
}
