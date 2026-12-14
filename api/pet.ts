import type { VercelRequest, VercelResponse } from "@vercel/node";
import { loadState, syncCommits } from "../lib/db";
import { initialState } from "../lib/gameLogic";
import { renderPet } from "../lib/svgRenderer";

export default async function handler(
  _req: VercelRequest,
  res: VercelResponse,
) {
  const now = Date.now();
  let state = initialState(now);
  try {
    await syncCommits(now).catch((err) =>
      console.error("syncCommits failed", err),
    );
    state = await loadState(now);
  } catch (err) {
    console.error("loadState failed", err);
  }

  res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
  res.setHeader(
    "Cache-Control",
    "no-cache, no-store, must-revalidate, max-age=0",
  );
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.status(200).send(renderPet(state, now));
}
