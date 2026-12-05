import {
  Mood,
  PetState,
  Stage,
  applyDecay,
  getMood,
  getStage,
  nextStageXp,
} from "./gameLogic";

const NAVY = "#151c39";
const PURPLE = "#4B2A57";
const PLUM = "#341C3A";
const TEXT = "#e9defa";
const ACCENT = "#ff9ecb";
const DANGER = "#ff5a6e";
const TRACK = "#6d4580";

const C = 8;

interface Sprite {
  rows: string[];
  eyes?: { y: number; xs: [number, number] };
  mouth?: { y: number; x: number; w: number };
}

const SPRITES: Record<Stage, Sprite> = {
  egg: {
    rows: [
      "....XXXX....",
      "...XXXXXX...",
      "..XXXoXXXX..",
      "..XXXXXXXX..",
      ".XXoXXXXXXX.",
      ".XXXXXXXXXX.",
      ".XXXXXoXXXX.",
      ".XXXXXXXXXX.",
      "..XXXXXXXX..",
      "...XXXXXX...",
    ],
  },
  baby: {
    rows: [
      "....XXXX....",
      "..XXXXXXXX..",
      ".XXXXXXXXXX.",
      ".XXXXXXXXXX.",
      "XXXXXXXXXXXX",
      "XXXXXXXXXXXX",
      "XXXXXXXXXXXX",
      ".XXXXXXXXXX.",
      "..XXXXXXXX..",
      "..XX....XX..",
    ],
    eyes: { y: 4, xs: [3, 8] },
    mouth: { y: 6, x: 5, w: 2 },
  },
  teen: {
    rows: [
      ".XX......XX.",
      ".XX......XX.",
      "..XXXXXXXX..",
      ".XXXXXXXXXX.",
      "XXXXXXXXXXXX",
      "XXXXXXXXXXXX",
      "XXXXXXXXXXXX",
      "XXXXXXXXXXXX",
      ".XXXXXXXXXX.",
      "..XXXXXXXX..",
      "..XXX..XXX..",
    ],
    eyes: { y: 4, xs: [3, 8] },
    mouth: { y: 7, x: 5, w: 2 },
  },
  adult: {
    rows: [
      "XX........XX",
      "XXX......XXX",
      ".XXXXXXXXXX.",
      "XXXXXXXXXXXX",
      "XXXXXXXXXXXX",
      "XXXXXXXXXXXX",
      "XXXXXXXXXXXX",
      "XXXXooooXXXX",
      "XXXXooooXXXX",
      ".XXXXXXXXXX.",
      "..XXXXXXXX..",
      ".XXX....XXX.",
    ],
    eyes: { y: 4, xs: [3, 8] },
    mouth: { y: 6, x: 5, w: 2 },
  },
};

const PALETTE: Record<Stage, { body: string; accent: string }> = {
  egg: { body: "#f6efd2", accent: "#e0894a" },
  baby: { body: "#ff9ecb", accent: "#ff7ab6" },
  teen: { body: "#6ec6ff", accent: "#3a9be0" },
  adult: { body: "#a98bff", accent: "#ffd36e" },
};

const MESSAGES: Record<Mood, string> = {
  normal: "HELLO!",
  eating: "NOM NOM NOM",
  happy: "YAY! PLAY!",
  sad: "I AM SAD...",
};

function spriteRects(rows: string[], body: string, accent: string): string {
  const out: string[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === ".") {
        x++;
        continue;
      }
      let end = x;
      while (end + 1 < row.length && row[end + 1] === ch) end++;
      const fill = ch === "X" ? body : accent;
      out.push(
        `<rect x="${x * C}" y="${y * C}" width="${(end - x + 1) * C}" height="${C}" fill="${fill}"/>`,
      );
      x = end + 1;
    }
  });
  return out.join("");
}

function face(s: Sprite, mood: Mood): string {
  if (!s.eyes || !s.mouth) return "";
  const ey = s.eyes.y * C;
  const eyeRects = s.eyes.xs
    .map((x) =>
      mood === "happy"
        ? `<rect x="${x * C}" y="${ey + 3}" width="${C}" height="3" fill="${NAVY}"/>`
        : `<rect x="${x * C}" y="${ey}" width="${C}" height="${C}" fill="${NAVY}"/>`,
    )
    .join("");
  const eyes = mood === "happy" ? eyeRects : `<g class="blink">${eyeRects}</g>`;

  const mx = s.mouth.x * C;
  const my = s.mouth.y * C;
  const mw = s.mouth.w * C;
  let mouth: string;
  if (mood === "eating") {
    mouth = `<rect class="chew" x="${mx}" y="${my}" width="${mw}" height="${C - 1}" fill="${NAVY}"/>`;
  } else if (mood === "happy") {
    mouth = `<rect x="${mx}" y="${my}" width="${mw}" height="6" fill="${NAVY}"/>`;
  } else if (mood === "sad") {
    mouth =
      `<rect x="${mx}" y="${my}" width="${mw}" height="3" fill="${NAVY}"/>` +
      `<rect x="${mx}" y="${my + 3}" width="3" height="3" fill="${NAVY}"/>` +
      `<rect x="${mx + mw - 3}" y="${my + 3}" width="3" height="3" fill="${NAVY}"/>`;
  } else {
    mouth =
      `<rect x="${mx}" y="${my + 3}" width="${mw}" height="3" fill="${NAVY}"/>` +
      `<rect x="${mx}" y="${my}" width="3" height="3" fill="${NAVY}"/>` +
      `<rect x="${mx + mw - 3}" y="${my}" width="3" height="3" fill="${NAVY}"/>`;
  }

  const tear =
    mood === "sad"
      ? `<rect class="tear" x="${s.eyes.xs[0] * C + 2}" y="${ey + C}" width="3" height="5" fill="#4aa3ff"/>`
      : "";
  return eyes + mouth + tear;
}

function bar(label: string, value: number, y: number): string {
  const BX = 388;
  const BW = 110;
  const v = Math.round(value);
  const low = v < 30;
  const w = Math.round((v / 100) * BW);
  return (
    `<text x="324" y="${y + 11}" font-size="12" fill="${TEXT}">${label}</text>` +
    `<rect x="${BX}" y="${y}" width="${BW}" height="14" fill="${PLUM}" stroke="${TRACK}" stroke-width="2"/>` +
    `<rect x="${BX}" y="${y}" width="${w}" height="14" fill="${low ? DANGER : ACCENT}"/>` +
    `<text x="528" y="${y + 11}" font-size="12" text-anchor="end" fill="${low ? DANGER : TEXT}">${v}</text>`
  );
}

export function renderPet(
  rawState: PetState,
  now: number = Date.now(),
): string {
  const state = applyDecay(rawState, now);
  const stage = getStage(state.xp);
  const mood = getMood(state, now);
  const sprite = SPRITES[stage];
  const { body, accent } = PALETTE[stage];

  const anim =
    stage === "egg"
      ? "wobble"
      : { normal: "bounce", eating: "munch", happy: "jump", sad: "sulk" }[mood];

  // Спрайт стоїть на "землі" (y = 160), незалежно від висоти стадії
  const GROUND = 160;
  const spriteW = 12 * C;
  const gy = sprite.rows.length * C; // низ спрайта в локальних координатах
  const tx = 160 - spriteW / 2;
  const ty = GROUND - gy;

  const props: string[] = [];
  if (mood === "eating") {
    props.push(
      `<rect class="bite" x="${spriteW + 10}" y="${gy - 56}" width="14" height="14" rx="7" fill="#ff5a5a"/>`,
    );
  }
  if (mood === "happy") {
    props.push(
      `<rect class="ball" x="-28" y="${gy - 14}" width="14" height="14" rx="7" fill="#ff5a5a"/>`,
    );
  }
  if (state.cleanliness < 40) {
    const px = spriteW + 16;
    props.push(
      `<g fill="#8a5a2b"><rect x="${px + 4}" y="${gy - 12}" width="6" height="4"/><rect x="${px + 2}" y="${gy - 8}" width="10" height="4"/><rect x="${px}" y="${gy - 4}" width="14" height="4"/></g>` +
        `<rect class="stink" x="${px + 6}" y="${gy - 26}" width="3" height="8" fill="#7fb069"/>`,
    );
  }

  const next = nextStageXp(state.xp);
  const xpText = next ? `XP ${state.xp}/${next}` : `XP ${state.xp} MAX`;
  const message = stage === "egg" ? "KEEP CLICKING!" : MESSAGES[mood];

  return `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="240" viewBox="0 0 560 240" role="img" aria-label="Virtual pet: ${stage}, ${mood}">
<style>
text{font-family:'Courier New',Courier,monospace;font-weight:bold}
.px{shape-rendering:crispEdges}
.a{transform-box:fill-box;transform-origin:50% 100%}
.bounce{animation:bounce 1.2s ease-in-out infinite}
.jump{animation:jump .5s ease-in-out infinite}
.munch{animation:munch .4s ease-in-out infinite}
.sulk{animation:sulk 2.4s ease-in-out infinite}
.wobble{animation:wobble 1.6s ease-in-out infinite}
.blink{transform-box:fill-box;transform-origin:50% 50%;animation:blink 4s infinite}
.chew{transform-box:fill-box;transform-origin:50% 50%;animation:chew .4s ease-in-out infinite}
.tear{animation:tear 1.8s ease-in infinite}
.bite{transform-box:fill-box;transform-origin:50% 50%;animation:bite 1.2s ease-in infinite}
.ball{animation:ball .5s ease-in-out infinite alternate}
.stink{animation:stink 1.4s ease-in-out infinite}
@keyframes bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes jump{0%,100%{transform:translateY(0)}50%{transform:translateY(-18px)}}
@keyframes munch{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.92)}}
@keyframes sulk{0%,100%{transform:translateY(2px)}50%{transform:translateY(4px)}}
@keyframes wobble{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
@keyframes blink{0%,92%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}
@keyframes chew{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.3)}}
@keyframes tear{0%{transform:translateY(0);opacity:1}100%{transform:translateY(18px);opacity:0}}
@keyframes bite{0%{transform:scale(1);opacity:1}90%,100%{transform:scale(.2);opacity:0}}
@keyframes ball{0%{transform:translateY(0)}100%{transform:translateY(-26px)}}
@keyframes stink{0%,100%{transform:translateY(0);opacity:.2}50%{transform:translateY(-8px);opacity:1}}
</style>
<rect x="2" y="2" width="556" height="236" rx="32" fill="${PURPLE}" stroke="${NAVY}" stroke-width="4"/>
<rect x="14" y="14" width="532" height="172" rx="16" fill="${PLUM}"/>
<rect x="22" y="22" width="516" height="156" rx="10" fill="${NAVY}"/>
<line x1="300" y1="38" x2="300" y2="162" stroke="${PLUM}" stroke-width="2"/>
<g class="px">
<ellipse cx="160" cy="163" rx="56" ry="5" fill="${PLUM}"/>
<g transform="translate(${tx},${ty})"><g class="a ${anim}">${spriteRects(sprite.rows, body, accent)}${face(sprite, mood)}</g>${props.join("")}</g>
</g>
<g class="px">
${bar("HUNGER", state.hunger, 44)}
${bar("HAPPY", state.happiness, 80)}
${bar("CLEAN", state.cleanliness, 116)}
</g>
<text x="324" y="160" font-size="13" fill="${ACCENT}">${message}</text>
<rect x="24" y="196" width="140" height="30" rx="15" fill="${PLUM}" stroke="${NAVY}" stroke-width="2"/>
<text x="94" y="216" font-size="13" text-anchor="middle" fill="${ACCENT}">${stage.toUpperCase()}</text>
<text x="280" y="216" font-size="13" text-anchor="middle" fill="${TEXT}">${xpText}</text>
<text x="536" y="216" font-size="13" text-anchor="end" fill="${TEXT}">CLICKS: ${state.totalClicks}</text>
</svg>`;
}
