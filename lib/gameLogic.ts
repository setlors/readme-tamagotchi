export type Action = "feed" | "play" | "clean";
export type Stage = "egg" | "baby" | "teen" | "adult";
export type Mood = "normal" | "eating" | "happy" | "sad";

export interface PetState {
  hunger: number;
  happiness: number;
  cleanliness: number;
  xp: number;
  totalClicks: number;
  lastInteractionAt: number;
  lastActionType: Action | null;
}

export const DECAY_PER_HOUR = { hunger: 5, happiness: 3, cleanliness: 2 };
export const REACTION_MS = 15_000;
export const COOLDOWN_SECONDS = 10;
export const SAD_THRESHOLD = 30;
export const STAGE_XP: Record<Exclude<Stage, "egg">, number> = {
  baby: 20,
  teen: 150,
  adult: 500,
};

export const ACTIONS: readonly Action[] = ["feed", "play", "clean"];

export function isAction(v: unknown): v is Action {
  return typeof v === "string" && (ACTIONS as readonly string[]).includes(v);
}

export function initialState(now: number): PetState {
  return {
    hunger: 80,
    happiness: 80,
    cleanliness: 100,
    xp: 0,
    totalClicks: 0,
    lastInteractionAt: now,
    lastActionType: null,
  };
}

const clamp = (n: number) => Math.max(0, Math.min(100, n));

export function applyDecay(state: PetState, now: number): PetState {
  const hours = Math.max(0, now - state.lastInteractionAt) / 3_600_000;
  return {
    ...state,
    hunger: clamp(state.hunger - DECAY_PER_HOUR.hunger * hours),
    happiness: clamp(state.happiness - DECAY_PER_HOUR.happiness * hours),
    cleanliness: clamp(state.cleanliness - DECAY_PER_HOUR.cleanliness * hours),
  };
}

export interface ActionResult {
  stats: Pick<PetState, "hunger" | "happiness" | "cleanliness">;
  xpGain: number;
}

export function computeAction(
  state: PetState,
  action: Action,
  now: number,
): ActionResult {
  const s = applyDecay(state, now);
  let xpGain = 0;
  switch (action) {
    case "feed":
      s.hunger = clamp(s.hunger + 15);
      xpGain = 5;
      break;
    case "play":
      s.happiness = clamp(s.happiness + 15);
      xpGain = 5;
      break;
    case "clean":
      s.cleanliness = 100;
      xpGain = 3;
      break;
  }
  return {
    stats: {
      hunger: s.hunger,
      happiness: s.happiness,
      cleanliness: s.cleanliness,
    },
    xpGain,
  };
}

export function getStage(xp: number): Stage {
  if (xp >= STAGE_XP.adult) return "adult";
  if (xp >= STAGE_XP.teen) return "teen";
  if (xp >= STAGE_XP.baby) return "baby";
  return "egg";
}

export function nextStageXp(xp: number): number | null {
  const stage = getStage(xp);
  if (stage === "egg") return STAGE_XP.baby;
  if (stage === "baby") return STAGE_XP.teen;
  if (stage === "teen") return STAGE_XP.adult;
  return null;
}

export function getMood(state: PetState, now: number): Mood {
  const fresh = now - state.lastInteractionAt < REACTION_MS;
  if (fresh && state.lastActionType === "feed") return "eating";
  if (fresh && state.lastActionType === "play") return "happy";
  if (
    Math.min(state.hunger, state.happiness, state.cleanliness) < SAD_THRESHOLD
  )
    return "sad";
  return "normal";
}
