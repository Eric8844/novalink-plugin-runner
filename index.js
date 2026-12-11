/// <reference path="../host.d.ts" />

// 「奔跑吧，角色」：让主页上的方块小人一直跑。
// 它只用两类扩展点：ui.mount（设置 → 外观里的开关与快慢）与钩子（启动、切页后重新挂上）。
// 动作本身靠 ui.css：插件样式是全局注入的，所以能直接作用在 .avatar-stage 上。

const STORE_KEY = "nl.runner";
const STEP = { slow: 0.86, normal: 0.62, fast: 0.42 };

/** @type {{ on: boolean, speed: "slow" | "normal" | "fast" }} */
let state = { on: true, speed: "normal" };

/** @type {MutationObserver | null} */
let watcher = null;
/** @type {number} */
let pending = 0;
/** @type {PluginHost | null} */
let hostRef = null;

/**
 * @param {PluginHost} host
 * @returns {Promise<PluginApi>}
 */
export async function init(host) {
  hostRef = host;
  state = load();
  host.log(`奔跑吧，角色：${state.on ? "开" : "关"} · ${state.speed}`);

  // 主页每次重画都会换一套新节点，观察一下，换上了就重新贴上去
  watcher = new MutationObserver(() => {
    if (pending) return;
    pending = window.setTimeout(() => {
      pending = 0;
      apply();
    }, 80);
  });
  watcher.observe(document.body, { childList: true, subtree: true });

  apply();

  return {
    hooks: {
      "app.startup": (_payload, next) => {
        apply();
        return next();
      },
      "app.routeChanged": (_payload, next) => {
        apply();
        return next();
      },
    },
    ui: {
      mount() {
        mountCard(host);
      },
    },
    dispose() {
      watcher?.disconnect();
      watcher = null;
      if (pending) window.clearTimeout(pending);
      pending = 0;
      for (const stage of document.querySelectorAll(".avatar-stage")) {
        stage.removeAttribute("data-nl-runner");
        stage.style.removeProperty("--nl-runner-step");
      }
      document.querySelector("[data-nl-runner-card]")?.remove();
    },
  };
}

/** 把当前设置贴到所有人物模型上；不打网络、不重建节点，只动两个属性。 */
function apply() {
  const step = STEP[state.speed] ?? STEP.normal;
  for (const stage of document.querySelectorAll("[data-avatar] .avatar-stage, .avatar-stage")) {
    if (!(stage instanceof HTMLElement)) continue;
    stage.dataset.nlRunner = state.on ? "on" : "off";
    stage.style.setProperty("--nl-runner-step", `${step}s`);
  }
  if (hostRef) mountCard(hostRef);
  syncCard();
}

/** 设置里的那张卡：一个开关，三档快慢。 */
function mountCard(host) {
  const anchor = host.getMountPoint("settings.afterLook");
  if (!anchor) return;
  if (anchor.querySelector("[data-nl-runner-card]")) {
    syncCard();
    return;
  }

  const card = document.createElement("section");
  card.className = "nl-runner-card";
  card.dataset.nlRunnerCard = "1";

  const head = document.createElement("header");
  head.className = "nl-runner-head";
  const title = document.createElement("b");
  title.textContent = "让角色一直奔跑";
  const hint = document.createElement("span");
  hint.textContent = "主页上那个方块小人会一直跑起来：手脚交替摆、身体跟着起伏。";
  head.append(title, hint);

  const row = document.createElement("div");
  row.className = "nl-runner-row";

  const label = document.createElement("span");
  label.className = "nl-runner-label";
  label.textContent = "跑步";

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "nl-runner-switch";
  toggle.dataset.nlRunnerToggle = "1";
  toggle.addEventListener("click", () => {
    state.on = !state.on;
    save();
    apply();
  });

  const speeds = document.createElement("div");
  speeds.className = "nl-runner-speeds";
  for (const [key, text] of [
    ["slow", "慢跑"],
    ["normal", "正常"],
    ["fast", "冲刺"],
  ]) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "nl-runner-chip";
    chip.dataset.nlRunnerSpeed = key;
    chip.textContent = text;
    chip.addEventListener("click", () => {
      state.speed = /** @type {"slow" | "normal" | "fast"} */ (key);
      save();
      apply();
    });
    speeds.append(chip);
  }

  row.append(label, toggle, speeds);
  card.append(head, row);
  anchor.append(card);
  syncCard();
}

/** 卡片上的开关与档位跟着当前设置走。 */
function syncCard() {
  const card = document.querySelector("[data-nl-runner-card]");
  if (!card) return;
  const toggle = card.querySelector("[data-nl-runner-toggle]");
  if (toggle instanceof HTMLElement) {
    toggle.classList.toggle("is-on", state.on);
    toggle.setAttribute("aria-pressed", state.on ? "true" : "false");
    toggle.textContent = state.on ? "开" : "关";
  }
  for (const chip of card.querySelectorAll("[data-nl-runner-speed]")) {
    if (!(chip instanceof HTMLElement)) continue;
    chip.classList.toggle("is-on", chip.dataset.nlRunnerSpeed === state.speed);
  }
}

/** 设置放在本地：插件被停用再启用时不用重新挑一遍。 */
function load() {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return { on: true, speed: "normal" };
    const parsed = JSON.parse(raw);
    const speed = parsed?.speed === "slow" || parsed?.speed === "fast" ? parsed.speed : "normal";
    return { on: parsed?.on !== false, speed };
  } catch {
    return { on: true, speed: "normal" };
  }
}

function save() {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    /* 存不了就算了，下一次打开还是默认值 */
  }
}
