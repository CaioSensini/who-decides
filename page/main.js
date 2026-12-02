import { amateurHold, createAmateur, drawWithMathRandom } from "../src/amateur.js";
import { createState, GAP, IDLE, MAX_HP, step } from "../src/game.js";
import { createGuest, createHost } from "../src/host.js";
import { createLink } from "../src/link.js";
import { createPro, proHold } from "../src/pro.js";
import { createBot } from "./bot.js";
import { createStage } from "./scene.js";
import { createSound } from "./sound.js";
import { TEXT } from "./text.js";

const TICK_MS = 50;
const PUSH_GLIDE = 0.09;
const CORRECTION_SPEED = 8;
const COUNTDOWN = 28;
const HIT_BUFFER = 3;
const PAN = [-0.35, 0.35];
const IDS = ["amateur", "pro", "host"];
const KEYS = { KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right", Space: "hit" };

const byId = (id) => document.getElementById(id);
const chosen = (name) => document.querySelector(`input[name="${name}"]:checked`).value;
const held = new Set();
const tapped = new Set();
let lang = new URLSearchParams(location.search).get("lang") === "pt" ? "pt" : "en";
let playing = false;
let broken = false;
let seed = 7;
let now = 0;
let lastTickAt = performance.now();
let modes = [];
let bots = [];
let reference = null;
let endedAt = null;
let buffered = 0;
let wins = [0, 0];
let stage = null;
let announced = "";
let paused = false;
let frozen = { part: 1, time: 0 };
const sound = createSound();
const load = { frames: 0, heavy: 0, light: 0, lowered: 0, raised: 0 };

createStage().then(
  (ready) => (stage = ready),
  () => (byId("noGl").hidden = false),
);

const panels = Object.fromEntries(
  IDS.map((id, i) => {
    const section = byId("mode").content.cloneNode(true).firstElementChild;
    section.id = id;
    section.querySelector(".number").textContent = i + 1;
    const wire = document.createElement("canvas");
    wire.className = "wire";
    const screens = [0, 1].map(() => byId("screen").content.cloneNode(true).firstElementChild);
    section.querySelector(".stage").append(screens[0], wire, screens[1]);
    const find = (selector) => section.querySelector(selector);
    return [id, {
      section, wire, name: find("h2"),
      titles: [find(".delayTitle"), find(".bugTitle"), find(".whenTitle")],
      status: find(".status"), what: find(".what"), like: find(".like"), when: find(".whenText"),
      whyDelay: find(".whyDelay"), whyBug: find(".whyBug"),
      factKey: find(".factKey"), factSpeed: find(".factSpeed"), factBug: find(".factBug"),
      screens: screens.map((screen) => ({
        frame: screen.querySelector(".frame"), view: screen.querySelector(".view"),
        pops: screen.querySelector(".pops"), score: screen.querySelector(".score"),
        banner: screen.querySelector(".banner"), title: screen.querySelector(".banner strong"), again: screen.querySelector(".banner button"),
        who: screen.querySelector(".who"), tick: screen.querySelector(".tick"),
        lives: [...screen.querySelectorAll(".life")].map((life) => ({
          life, num: life.querySelector(".num"), left: life.querySelector(".left"), lost: life.querySelector(".lost"),
        })),
      })),
    }];
  }),
);

// The guide sits between the fights: what the professional version adds, then the host's pros and cons.
byId("modes").append(panels.amateur.section, panels.pro.section, byId("upgrades"), panels.host.section, byId("server"));

// For how many ticks each version holds your key on a trip of `delay` ticks.
const HOLD = { amateur: amateurHold, pro: proHold, host: () => 0 };

// The planted bug: orange's side of the professional version, or the host, goes back to Math.random.
// The amateur version needs no bug planted: it already draws that way.
const plantable = (state, inputs) => (broken ? drawWithMathRandom : step)(state, inputs);

// Side 0 is always blue and side 1 orange. Blue sends through `right` and orange through `left`.
const CREATE = {
  amateur: ({ right, left }, delay) => [
    createAmateur({ me: 0, seed, delay, outgoing: right, incoming: left }),
    createAmateur({ me: 1, seed, delay, outgoing: left, incoming: right }),
  ],
  pro: ({ right, left }, delay) => [
    createPro({ me: 0, seed, delay, outgoing: right, incoming: left }),
    createPro({ me: 1, seed, delay, outgoing: left, incoming: right, advance: plantable }),
  ],
  host: ({ right, left }, _, blueHosts) =>
    blueHosts
      ? [createHost({ me: 0, seed, outgoing: right, incoming: left, advance: plantable }), createGuest({ seed, outgoing: left, incoming: right })]
      : [createGuest({ seed, outgoing: right, incoming: left }), createHost({ me: 1, seed, outgoing: left, incoming: right, advance: plantable })],
};
const still = () => ({ walk: 0, swing: 9, flash: 9, fall: 0 });

function createScreen({ state }) {
  return {
    before: state,
    after: state,
    hp: state.players.map(({ hp }) => hp),
    from: state.players.map(({ x }) => x),
    pushed: [0, 0],
    off: [0, 0],
    swungAt: [0, 0],
    motion: [still(), still()],
    at: [0.4, 0.6],
  };
}

function restart() {
  const delay = Math.round(Number(byId("delay").value) / TICK_MS);
  const blueHosts = !playing || chosen("role") === "host";
  held.clear();
  tapped.clear();
  now = 0;
  endedAt = null;
  buffered = 0;
  announced = "";
  paused = false;
  bots = [createBot(0, seed * 77 + 5), createBot(1, seed * 31 + 1)];
  reference = createState(seed);
  modes = (playing ? [chosen("mode")] : IDS).map((id) => {
    const links = { right: createLink(delay), left: createLink(delay) };
    const sides = CREATE[id](links, delay, blueHosts);
    const keys = id === "pro" ? "keysSumsMsg" : "keysMsg";
    const carries = { right: keys, left: keys };
    if (id === "host") carries[blueHosts ? "right" : "left"] = "stateMsg";
    return { id, links, sides, carries, delay, blueHosts, panel: panels[id], seen: new Map(), split: null, caught: null, screens: sides.map(createScreen) };
  });
  for (const mode of modes) {
    mode.panel.screens.forEach((ui, i) => {
      ui.pops.replaceChildren();
      ui.banner.hidden = true;
      showLives(ui, mode.screens[i]);
    });
  }
  showText();
}

function showText() {
  const t = TEXT[lang];
  document.documentElement.lang = lang === "pt" ? "pt-BR" : "en";
  document.title = t.title;
  document.body.classList.toggle("playing", playing);
  document.body.classList.toggle("hosting", chosen("mode") === "host");
  for (const el of document.querySelectorAll("[data-text]")) setText(el, t[el.dataset.text]);
  for (const el of document.querySelectorAll("[data-label]")) el.setAttribute("aria-label", t[el.dataset.label]);
  byId("lang").textContent = lang === "pt" ? "English" : "Português";
  byId("break").checked = broken;
  byId("restart").title = t.restart;
  showPause();
  showSound();
  for (const id of IDS) {
    const panel = panels[id];
    panel.section.hidden = playing && id !== chosen("mode");
    panel.name.textContent = t[`${id}Name`];
    panel.titles.forEach((title, i) => (title.textContent = t.titles[id][i]));
    panel.what.textContent = t.what[id];
    panel.like.textContent = t.like[id];
    panel.when.textContent = t.when[id];
  }
  for (const mode of modes) {
    const roles = mode.blueHosts ? ["hostScreen", "guestScreen"] : ["guestScreen", "hostScreen"];
    const names = mode.id === "host" ? roles : ["blueScreen", "orangeScreen"];
    mode.panel.screens.forEach((ui, i) => {
      ui.who.textContent = playing ? t[i === 0 ? "yourScreen" : "botScreen"] : t[names[i]];
      ui.score.textContent = playing ? `${wins[0]} : ${wins[1]}` : "";
    });
    showStatus(mode);
  }
  const make = (tag, props, ...children) => {
    const element = Object.assign(document.createElement(tag), props);
    element.append(...children);
    return element;
  };
  byId("questions").replaceChildren(
    ...t.questions.map(([question, why, answer, because]) =>
      make("li", {},
        make("div", {}, make("h3", { textContent: question }), make("p", { textContent: why })),
        make("p", { className: "answer" }, make("b", { textContent: answer }), because))),
  );
  byId("glossary").replaceChildren(
    ...t.words.map(([word, meaning]) => make("div", {}, make("dt", { textContent: word }), make("dd", { textContent: meaning }))),
  );
  byId("pieces").replaceChildren(
    ...t.pieces.map(([name, solves, without, how]) =>
      make("li", {},
        make("h3", { textContent: name }),
        make("p", { className: "solves", textContent: solves }),
        make("p", {}, make("b", { textContent: t.before }), " ", without),
        make("p", {}, make("b", { textContent: t.after }), " ", how))),
  );
  byId("serverGood").replaceChildren(...t.serverGoods.map((textContent) => make("li", { textContent })));
  byId("serverBad").replaceChildren(...t.serverBads.map((textContent) => make("li", { textContent })));
  byId("hostBads").replaceChildren(...t.hostBads.map((textContent) => make("li", { textContent })));
  byId("rows").replaceChildren(
    ...t.rows.map(([name, ...cells]) => {
      const head = make("th", { textContent: name, scope: "row" });
      return make("tr", {}, head, ...cells.map((textContent) => make("td", { textContent })));
    }),
  );
}

function playerInput() {
  const down = (action) => [...held, ...tapped].some((code) => KEYS[code] === action);
  if ([...tapped].some((code) => KEYS[code] === "hit")) buffered = HIT_BUFFER;
  const input = { move: Number(down("right")) - Number(down("left")), hit: buffered > 0 && modes[0].sides[0].state.players[0].busy === 0 };
  buffered = Math.max(0, buffered - 1);
  tapped.clear();
  return input;
}

// The bots watch a fight with no delay, so the three modes receive the same keys.
// When you play, orange's bot only sees orange's screen.
function readInputs() {
  if (playing) return now < COUNTDOWN || endedAt !== null ? [IDLE, IDLE] : [playerInput(), bots[1](modes[0].sides[1].state)];
  const inputs = bots.map((bot) => bot(reference));
  reference = step(reference, inputs);
  return inputs;
}

// The two sides are compared at the same tick, since one is usually behind the other.
// In the professional version only the past with no guess in it is compared.
// This is the page looking from outside. The sides themselves only know through the checksum.
function compare(mode) {
  const caught = mode.sides.map(({ split }) => split).filter((tick) => tick != null);
  if (caught.length > 0) mode.caught ??= Math.min(...caught);
  mode.sides.forEach(({ state: shown, settled: state = shown }, side) => {
    const pair = mode.seen.get(state.tick) ?? [];
    pair[side] = JSON.stringify(state.players);
    mode.seen.set(state.tick, pair);
    if (pair[0] && pair[1] && pair[0] !== pair[1]) mode.split ??= state.tick;
    mode.seen.delete(state.tick - 100);
  });
}

function showDamage(ui, screen, player, amount) {
  const pop = Object.assign(document.createElement("span"), { textContent: `-${amount}` });
  pop.style.left = `${screen.at[player] * 100}%`;
  pop.addEventListener("animationend", () => pop.remove());
  ui.pops.append(pop);
}

function updateScreen({ state, settled = state, latest = [state] }, screen, ui, heard) {
  screen.before = screen.after;
  screen.after = state;
  if (screen.before === state) {
    screen.from = state.players.map(({ x }) => x);
    return;
  }
  const hurt = state.players.some(({ hp }, p) => hp < screen.before.players[p].hp);
  state.players.forEach((player, p) => {
    // A lunge found while redoing ticks is drawn once, even if those ticks are redone again.
    // It is drawn from the moment it is already in, so the sword touches when the hit lands.
    const swung = latest.filter(({ swings, tick }) => swings[p] && tick > screen.swungAt[p]).at(-1);
    if (swung) {
      screen.swungAt[p] = swung.tick;
      screen.motion[p].swing = ((state.tick - swung.tick) * TICK_MS) / 1000;
      if (heard) sound.play("lunge", PAN[p]);
    }
    // Health only changes on screen once there is no guess in it, so it never goes back up.
    const { hp } = settled.players[p];
    if (hp < screen.hp[p]) {
      screen.motion[p].flash = 0;
      showDamage(ui, screen, p, screen.hp[p] - hp);
      if (heard) sound.play("hit", PAN[p]);
      if (heard && hp === 0) sound.play("fall", PAN[p]);
    }
    screen.hp[p] = hp;
    // Nobody walks more than one step per tick. More than that is a push or a correction, and it glides.
    const from = screen.before.players[p].x;
    const jumped = Math.abs(player.x - from) > 1;
    // In a correction, the step of this tick is still drawn as a step.
    const start = jumped ? player.x - (hurt ? 0 : Math.sign(player.x - from)) : from;
    screen[hurt ? "pushed" : "off"][p] += from - start;
    screen.from[p] = start;
  });
  showLives(ui, screen);
}

function showLives(ui, { hp }) {
  ui.lives.forEach(({ life, num, left, lost }, p) => {
    setText(num, String(hp[p]));
    left.style.transform = lost.style.transform = `scaleX(${hp[p] / MAX_HP})`;
    life.classList.toggle("low", hp[p] > 0 && hp[p] <= 25);
  });
}

function showBanner(text, again = false) {
  const ui = modes[0].panel.screens[0];
  ui.banner.hidden = !text;
  ui.again.hidden = !again;
  if (text) setText(ui.title, text);
}

// Says each moment of the round once.
function announce(moment) {
  if (announced === moment) return;
  announced = moment;
  if (moment) sound.play(moment);
}

// Only one fight is heard: yours, or the one closest to the middle of the window.
function heardMode() {
  const far = ({ panel }) => {
    const { top, bottom } = panel.wire.getBoundingClientRect();
    return Math.abs((top + bottom) / 2 - innerHeight / 2);
  };
  return sound.muted ? null : modes.reduce((best, mode) => (far(mode) < far(best) ? mode : best));
}

function showSound() {
  const t = TEXT[lang];
  const name = sound.muted ? t.unmute : t.mute;
  byId("sound").classList.toggle("on", !sound.muted);
  byId("mute").setAttribute("aria-pressed", String(sound.muted));
  byId("mute").setAttribute("aria-label", name);
  byId("mute").title = `${name} (M)`;
}

function showPause() {
  const t = TEXT[lang];
  const name = paused ? t.resume : t.pause;
  byId("pause").setAttribute("aria-pressed", String(paused));
  byId("pause").setAttribute("aria-label", name);
  byId("pause").title = `${name} (P)`;
  for (const { panel } of modes) {
    const [ui] = panel.screens;
    if (paused) {
      setText(ui.title, t.paused);
      ui.again.hidden = true;
    }
    if (!playing || paused) ui.banner.hidden = !paused;
  }
}

function togglePause() {
  paused = !paused;
  held.clear();
  tapped.clear();
  if (!paused) {
    lastTickAt = performance.now();
    if (playing) showBanner("");
  }
  showPause();
}

function toggleSound() {
  sound.muted = !sound.muted;
  showSound();
  setTimeout(() => sound.play("click"), 60);
}

function checkEnd() {
  const t = TEXT[lang];
  if (playing && modes[0].caught !== null) {
    showBanner(t.stopped, true);
    return;
  }
  const over = modes.filter(({ screens }) => screens[0].hp.includes(0));
  // A fight the checksum stopped will not end on its own.
  const done = modes.filter(({ screens, caught }) => caught !== null || screens[0].hp.includes(0));
  if (endedAt === null && (over.length > 0 || done.length === modes.length)) {
    endedAt = now;
    if (playing) {
      const [blue, orange] = over[0].screens[0].hp;
      if (blue !== orange) wins[blue > 0 ? 0 : 1]++;
      showText();
    }
  }
  if (playing) {
    if (endedAt === null) announce(now < COUNTDOWN ? "ready" : "fight");
    if (endedAt === null) showBanner(now < COUNTDOWN ? t.ready : now < COUNTDOWN + 14 ? t.fight : "");
    else if (now - endedAt > 16) {
      const [blue, orange] = modes[0].screens[0].hp;
      const result = blue === orange ? "draw" : blue > 0 ? "won" : "lost";
      showBanner(t[result], true);
      announce(result);
    }
  } else if (endedAt !== null && now - endedAt > (done.length === modes.length ? 70 : 160)) nextRound();
}

function nextRound() {
  seed++;
  restart();
}

function tick() {
  const inputs = readInputs();
  const heard = heardMode();
  for (const mode of modes) {
    mode.sides.forEach((side, i) => side.update(now, inputs[i]));
    compare(mode);
    mode.sides.forEach((side, i) => updateScreen(side, mode.screens[i], mode.panel.screens[i], mode === heard && i === 0));
    showStatus(mode);
  }
  now++;
  checkEnd();
}

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function showStatus(mode) {
  const t = TEXT[lang];
  const { id, panel, sides } = mode;
  const ms = mode.delay * TICK_MS;
  const hold = HOLD[id](mode.delay) * TICK_MS;
  const slowest = Math.min(...sides.map(({ state }) => state.tick));
  const empty = now > 40 && slowest === 0;

  let text = { amateur: t.unchecked, pro: t.redone(...sides.map(({ redone }) => redone)), host: broken ? t.healed : t.agree }[id];
  if (mode.split !== null) text = t.split(mode.split);
  if (mode.caught !== null) text = t.caught(mode.caught);
  if (empty) text = t.empty;
  const bad = empty || mode.split !== null || mode.caught !== null;
  panel.status.classList.toggle("bad", bad);
  setText(panel.status, text);

  const why = t.why[id].bug;
  const bug = mode.caught !== null ? "caught" : mode.split !== null ? "split" : broken ? "planted" : "none";
  setText(panel.whyDelay, t.why[id].delay(ms, hold));
  setText(panel.whyBug, why[bug] ?? why.none);
  const hostKey = playing ? (mode.blueHosts ? t.atOnce : t.ms(ms * 2)) : t.hostKey(ms * 2);
  setText(panel.factKey, id === "host" ? hostKey : t.ms(hold));
  setText(panel.factSpeed, "100%");
  setText(panel.factBug, t.ifWrong[id]);
  panel.factBug.classList.toggle("bad", mode.split !== null || mode.caught !== null);

  panel.screens.forEach((ui, side) => setText(ui.tick, `${t.tick} ${sides[side].state.tick}`));
}

function drawWire({ panel, links, carries }, time) {
  const canvas = panel.wire;
  const scale = Math.min(devicePixelRatio, 2);
  const { clientWidth: width, clientHeight: height } = canvas;
  if (width === 0) return;
  const size = { width: Math.round(width * scale), height: Math.round(height * scale) };
  if (canvas.width !== size.width || canvas.height !== size.height) Object.assign(canvas, size);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.font = "600 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  const lanes = [
    { way: "right", y: height / 2 - 22, color: "#57a6e6" },
    { way: "left", y: height / 2 + 22, color: "#ff6a3d" },
  ];
  for (const { way, y, color } of lanes) {
    const right = way === "right";
    const toX = (done) => 10 + (right ? done : 1 - done) * (width - 20);
    const tip = toX(1);
    ctx.strokeStyle = "#4a505d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(toX(0), y);
    ctx.lineTo(tip, y);
    ctx.moveTo(tip - (right ? 7 : -7), y - 5);
    ctx.lineTo(tip, y);
    ctx.lineTo(tip - (right ? 7 : -7), y + 5);
    ctx.stroke();
    const kind = carries[way];
    ctx.fillStyle = "#b7b6b1";
    ctx.fillText(TEXT[lang][kind], width / 2, right ? y - 14 : y + 25);
    ctx.fillStyle = color;
    const [w, h] = kind === "stateMsg" ? [12, 14] : [6, 10];
    for (const { sentAt, at } of links[way].travelling()) {
      const done = (time - sentAt) / (at - sentAt);
      if (done >= 0 && done <= 1) ctx.fillRect(toX(done) - w / 2, y - h / 2, w, h);
    }
  }
}

// Draws less when the graphics card cannot keep up. It looks at how long the drawing takes,
// since the browser may show fewer frames for reasons that have nothing to do with it.
function adjustQuality(cost) {
  load.heavy = cost > 24 ? load.heavy + 1 : 0;
  load.light = cost < 8 ? load.light + 1 : 0;
  if (load.heavy >= 3) {
    stage.lower();
    load.lowered++;
    load.heavy = 0;
  } else if (load.light >= 4 && load.lowered > 0 && load.raised < 12) {
    stage.raise();
    load.lowered--;
    load.raised++;
    load.light = 0;
  }
}

function frame(clock) {
  const elapsed = (clock - (frame.last ?? clock)) / 1000;
  const seconds = paused ? 0 : Math.min(0.1, elapsed);
  frame.last = clock;
  const measuring = stage !== null && !document.hidden && ++load.frames % 45 === 0;
  let cost = 0;
  if (!paused) frozen = { part: Math.min(1, (performance.now() - lastTickAt) / TICK_MS), time: clock };
  const { part, time } = frozen;

  for (const mode of modes) {
    const seen = (element) => {
      const { top, bottom } = element.getBoundingClientRect();
      return bottom > 0 && top < innerHeight;
    };
    if (seen(mode.panel.wire)) drawWire(mode, now - 1 + part);
    mode.screens.forEach((screen, side) => {
      const players = screen.after.players.map((player, i) => {
        screen.pushed[i] *= Math.exp(-seconds / PUSH_GLIDE);
        // A correction is slow on purpose, or the opponent would seem to run.
        screen.off[i] -= Math.sign(screen.off[i]) * Math.min(Math.abs(screen.off[i]), seconds * CORRECTION_SPEED);
        const x = screen.from[i] + (player.x - screen.from[i]) * part + screen.off[i] + screen.pushed[i];
        const motion = screen.motion[i];
        motion.walk += Math.abs(x - (motion.x ?? x));
        motion.x = x;
        motion.swing += seconds;
        motion.flash += seconds;
        motion.fall = screen.hp[i] > 0 ? 0 : motion.fall + seconds;
        return { x, hp: screen.hp[i] };
      });
      // A correction still gliding must not draw one inside the other.
      const overlap = GAP - (players[1].x - players[0].x);
      if (overlap > 0) players.forEach((player, i) => (player.x += (i === 0 ? -overlap : overlap) / 2));
      const { view } = mode.panel.screens[side];
      if (!stage || !seen(view)) return;
      const drawn = stage.draw(view, { players, motion: screen.motion, time: time / 1000, measuring });
      if (!drawn) return;
      screen.at = drawn.at;
      cost += drawn.cost;
    });
  }
  if (measuring) adjustQuality(cost);
  requestAnimationFrame(frame);
}

function setPlaying(on) {
  playing = on;
  wins = [0, 0];
  seed++;
  restart();
  scrollTo({ top: on ? document.querySelector(".dock").offsetTop : 0, behavior: "instant" });
}

const onControl = ({ target }) => target.closest?.("button, input, a");

addEventListener("keydown", (event) => {
  if (event.code === "KeyM" && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) toggleSound();
  if (event.code === "KeyP" && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) togglePause();
  if (!playing || paused || event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.code === "Enter" && !modes[0].panel.screens[0].again.hidden && !modes[0].panel.screens[0].banner.hidden && !onControl(event)) return nextRound();
  if (!KEYS[event.code]) return;
  if (onControl(event) && !event.code.startsWith("Key")) return;
  event.preventDefault();
  if (!event.repeat) tapped.add(event.code);
  held.add(event.code);
});
addEventListener("keyup", (event) => held.delete(event.code));
addEventListener("blur", () => held.clear());

// A control used with the mouse gives the keyboard back to the fight.
for (const control of document.querySelectorAll(".dock input, .dock button, .help input")) {
  control.addEventListener("pointerup", () => setTimeout(() => control.blur()));
  control.addEventListener("change", () => playing && control.matches(":not(:focus-visible)") && control.blur());
}
byId("play").addEventListener("change", (event) => {
  setPlaying(event.target.checked);
  event.target.blur();
});
for (const radio of document.querySelectorAll("input[type=radio]")) {
  radio.addEventListener("change", () => {
    wins = [0, 0];
    nextRound();
    radio.blur();
  });
}
byId("delay").addEventListener("input", ({ target }) => {
  byId("delayOut").textContent = `${target.value} ms`;
  target.style.setProperty("--at", `${(target.value / target.max) * 100}%`);
  restart();
});
byId("break").addEventListener("change", ({ target }) => {
  broken = target.checked;
  showText();
});
byId("pause").addEventListener("click", togglePause);
byId("mute").addEventListener("click", toggleSound);
byId("volume").addEventListener("input", ({ target }) => {
  target.style.setProperty("--at", `${target.value}%`);
  sound.volume = target.value / 100;
});
document.addEventListener("visibilitychange", () => (sound.hidden = document.hidden));
byId("restart").addEventListener("click", () => {
  broken = false;
  nextRound();
});
byId("lang").addEventListener("click", () => {
  lang = lang === "pt" ? "en" : "pt";
  showText();
});
for (const id of IDS) {
  const [mine] = panels[id].screens;
  mine.frame.addEventListener("pointerdown", (event) => {
    if (!playing || paused || event.button !== 0 || onControl(event)) return;
    event.preventDefault();
    document.activeElement?.blur();
    tapped.add("Space");
  });
  for (const ui of panels[id].screens) ui.again.addEventListener("click", nextRound);
}
for (const button of document.querySelectorAll("#pad button")) {
  const { key } = button.dataset;
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    button.classList.add("held");
    held.add(key);
    tapped.add(key);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    button.addEventListener(type, () => {
      button.classList.remove("held");
      held.delete(key);
    });
  }
  button.addEventListener("contextmenu", (event) => event.preventDefault());
}

// The browser may bring back an earlier form. The page always starts by watching.
byId("play").checked = false;
byId("delay").value = 150;
byId("volume").value = 60;
byId("volume").style.setProperty("--at", "60%");
restart();
setInterval(() => {
  if (paused) return;
  lastTickAt = performance.now();
  tick();
}, TICK_MS);
requestAnimationFrame(frame);
