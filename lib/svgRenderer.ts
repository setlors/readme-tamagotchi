import {
  Mood,
  PetState,
  Stage,
  applyDecay,
  getMood,
  getStage,
  nextStageXp,
} from "./gameLogic";

const C = 7;
const INK = "#2b3a1f";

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
        ? `<rect x="${x * C}" y="${ey + 2}" width="${C}" height="3" fill="${INK}"/>`
        : `<rect x="${x * C}" y="${ey}" width="${C}" height="${C}" fill="${INK}"/>`,
    )
    .join("");
  const eyes = mood === "happy" ? eyeRects : `<g class="blink">${eyeRects}</g>`;

  const mx = s.mouth.x * C;
  const my = s.mouth.y * C;
  const mw = s.mouth.w * C;
  let mouth: string;
  if (mood === "eating") {
    mouth = `<rect class="chew" x="${mx}" y="${my}" width="${mw}" height="${C - 1}" fill="${INK}"/>`;
  } else if (mood === "happy") {
    mouth = `<rect x="${mx}" y="${my}" width="${mw}" height="5" fill="${INK}"/>`;
  } else if (mood === "sad") {
    mouth =
      `<rect x="${mx}" y="${my}" width="${mw}" height="3" fill="${INK}"/>` +
      `<rect x="${mx}" y="${my + 3}" width="3" height="3" fill="${INK}"/>` +
      `<rect x="${mx + mw - 3}" y="${my + 3}" width="3" height="3" fill="${INK}"/>`;
  } else {
    mouth =
      `<rect x="${mx}" y="${my + 3}" width="${mw}" height="3" fill="${INK}"/>` +
      `<rect x="${mx}" y="${my}" width="3" height="3" fill="${INK}"/>` +
      `<rect x="${mx + mw - 3}" y="${my}" width="3" height="3" fill="${INK}"/>`;
  }

  const tear =
    mood === "sad"
      ? `<rect class="tear" x="${s.eyes.xs[0] * C + 1}" y="${ey + C}" width="3" height="5" fill="#4aa3ff"/>`
      : "";
  return eyes + mouth + tear;
}

function bar(label: string, value: number, y: number): string {
  const v = Math.round(value);
  const low = v < 30;
  const fill = low ? "#b3261e" : INK;
  const w = Math.round((v / 100) * 88);
  return (
    `<text x="200" y="${y + 10}" font-size="11" fill="${INK}">${label}</text>` +
    `<rect x="256" y="${y}" width="88" height="12" fill="none" stroke="${INK}" stroke-width="2"/>` +
    `<rect x="256" y="${y}" width="${w}" height="12" fill="${fill}"/>` +
    `<text x="350" y="${y + 10}" font-size="11" fill="${low ? "#b3261e" : INK}">${v}</text>`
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

  const props: string[] = [];
  if (mood === "eating") {
    props.push(
      `<rect class="bite" x="92" y="36" width="12" height="12" rx="6" fill="#ff5a5a"/>`,
    );
  }
  if (mood === "happy") {
    props.push(
      `<rect class="ball" x="-22" y="70" width="14" height="14" rx="7" fill="#ff5a5a"/>`,
    );
  }
  if (state.cleanliness < 40) {
    props.push(
      `<g fill="#7a4a21"><rect x="98" y="72" width="6" height="4"/><rect x="94" y="76" width="14" height="4"/><rect x="92" y="80" width="18" height="4"/></g>` +
        `<rect class="stink" x="100" y="60" width="3" height="8" fill="#6a8f3a"/>`,
    );
  }

  const next = nextStageXp(state.xp);
  const xpText = next ? `XP ${state.xp}/${next}` : `XP ${state.xp} MAX`;
  const message = stage === "egg" ? "KEEP CLICKING!" : MESSAGES[mood];

  return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="220" viewBox="0 0 400 220" role="img" aria-label="Virtual pet: ${stage}, ${mood}">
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
@keyframes jump{0%,100%{transform:translateY(0)}50%{transform:translateY(-16px)}}
@keyframes munch{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.92)}}
@keyframes sulk{0%,100%{transform:translateY(2px)}50%{transform:translateY(4px)}}
@keyframes wobble{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
@keyframes blink{0%,92%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}
@keyframes chew{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.3)}}
@keyframes tear{0%{transform:translateY(0);opacity:1}100%{transform:translateY(16px);opacity:0}}
@keyframes bite{0%{transform:scale(1);opacity:1}90%,100%{transform:scale(.2);opacity:0}}
@keyframes ball{0%{transform:translateY(0)}100%{transform:translateY(-22px)}}
@keyframes stink{0%,100%{transform:translateY(0);opacity:.2}50%{transform:translateY(-8px);opacity:1}}
</style>
<rect x="2" y="2" width="396" height="216" rx="28" fill="#ff7ab6" stroke="#8a3b62" stroke-width="4"/>
<rect x="16" y="16" width="368" height="150" rx="10" fill="#dfe8c8" stroke="${INK}" stroke-width="4"/>
<g class="px">
<ellipse cx="108" cy="148" rx="44" ry="5" fill="#b9c79a"/>
<g transform="translate(66,62)"><g class="a ${anim}">${spriteRects(sprite.rows, body, accent)}${face(sprite, mood)}</g>${props.join("")}</g>
</g>
<g class="px">
${bar("HUNGER", state.hunger, 40)}
${bar("HAPPY", state.happiness, 70)}
${bar("CLEAN", state.cleanliness, 100)}
</g>
<text x="200" y="150" font-size="12" fill="${INK}">${message}</text>
<rect x="20" y="177" width="116" height="26" rx="13" fill="#fff4fa" stroke="#8a3b62" stroke-width="2"/>
<text x="78" y="194" font-size="12" text-anchor="middle" fill="#8a3b62">${stage.toUpperCase()}</text>
<text x="200" y="194" font-size="12" text-anchor="middle" fill="#fff4fa">${xpText}</text>
<text x="380" y="194" font-size="12" text-anchor="end" fill="#fff4fa">CLICKS: ${state.totalClicks}</text>
</svg>`;
}
