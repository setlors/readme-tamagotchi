import { Redis } from "@upstash/redis";
import { createHash } from "node:crypto";
import {
  Action,
  COOLDOWN_SECONDS,
  PetState,
  computeAction,
  initialState,
  isAction,
} from "./gameLogic";

const redis = Redis.fromEnv();
const STATE_KEY = "pet:state";

const num = (v: unknown, fallback: number): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

export async function loadState(now: number = Date.now()): Promise<PetState> {
  const raw = await redis.hgetall<Record<string, unknown>>(STATE_KEY);
  const base = initialState(now);
  if (!raw || Object.keys(raw).length === 0) return base;

  return {
    hunger: num(raw.hunger, base.hunger),
    happiness: num(raw.happiness, base.happiness),
    cleanliness: num(raw.cleanliness, base.cleanliness),
    xp: num(raw.xp, 0),
    totalClicks: num(raw.totalClicks, 0),
    lastInteractionAt: num(raw.lastInteractionAt, now),
    lastActionType: isAction(raw.lastActionType) ? raw.lastActionType : null,
  };
}

export async function acquireCooldown(ip: string): Promise<boolean> {
  const id = createHash("sha256")
    .update(`${process.env.IP_HASH_SALT ?? ""}${ip}`)
    .digest("hex")
    .slice(0, 24);
  const res = await redis.set(`pet:cd:${id}`, 1, {
    nx: true,
    ex: COOLDOWN_SECONDS,
  });
  return res === "OK";
}

export async function commitAction(
  action: Action,
  now: number = Date.now(),
): Promise<void> {
  const state = await loadState(now);
  const { stats, xpGain } = computeAction(state, action, now);

  const tx = redis.multi();
  tx.hset(STATE_KEY, {
    hunger: stats.hunger,
    happiness: stats.happiness,
    cleanliness: stats.cleanliness,
    lastInteractionAt: now,
    lastActionType: action,
  });
  tx.hincrby(STATE_KEY, "xp", xpGain);
  tx.hincrby(STATE_KEY, "totalClicks", 1);
  await tx.exec();
}
