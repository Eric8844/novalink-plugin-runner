/// <reference path="../host.d.ts" />

// 「奔跑吧，角色」1.1：让主页上的方块小人一直跑。
//
// 1.1 起它不再往「外观」里塞一张卡，而是用 host.addSettingsSection 在设置页里
// 占一整栏（设置 → 奔跑）：开关、跑法（游戏内跑法 / 生动奔跑）、快慢都在那儿。
// 动画本身仍然是 ui.css 的活：插件样式全局注入，直接作用在 .avatar-stage 上。

const STORE_KEY = "nl.runner";
const STEP = { slow: 0.86, normal: 0.62, fast: 0.42 };

/** @typedef {"default" | "vivid"} RunStyle */
/** @typedef {{ on: boolean, style: RunStyle, speed: "slow" | "normal" | "fast" }} RunState */

/** @type {RunState} */
let state = { on: true, style: "vivid", speed: "normal" };

/** @type {MutationObserver | null} */
let watcher = null;
/** @type {number} */
let pending = 0;

/**
 * @param {PluginHost} host
 * @returns {Promise<PluginApi>}
 */
export async function init(host) {
  state = load();
  host.log(`奔跑吧，角色：${state.on ? "开" : "关"} · ${state.style} · ${state.speed}`);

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
        host.addSettingsSection({
          id: "runner",
          label: "奔跑",
          mount: (el) => buildSection(host, el),
        });
      },
    },
    dispose() {
      watcher?.disconnect();
      watcher = null;
      if (pending) window.clearTimeout(pending);
      clearStage();
    },
  };
}

/** 把当前设置贴到主页的人物模型上；关掉或换成游戏内跑法都不用额外样式。 */
function apply() {
  const stages = document.querySelectorAll(".avatar-stage");
  for (const stage of stages) {
    if (!(stage instanceof HTMLElement)) continue;
    if (!state.on) {
      delete stage.dataset.nlRunner;
      delete stage.dataset.nlRunnerStyle;
      stage.style.removeProperty("--nl-runner-step");
      continue;
    }
    stage.dataset.nlRunner = "on";
    stage.dataset.nlRunnerStyle = state.style;
    stage.style.setProperty("--nl-runner-step", `${STEP[state.speed]}s`);
  }
}

function clearStage() {
  for (const stage of document.querySelectorAll(".avatar-stage")) {
    if (!(stage instanceof HTMLElement)) continue;
    delete stage.dataset.nlRunner;
    delete stage.dataset.nlRunnerStyle;
    stage.style.removeProperty("--nl-runner-step");
  }
}

/**
 * 设置 → 奔跑这一栏的内容：跟启动器自己的行一样朴素。
 * @param {PluginHost} host
 * @param {HTMLElement} el
 */
function buildSection(host, el) {
  el.replaceChildren();

  const wrap = document.createElement("div");
  wrap.className = "nl-runner-section";
  wrap.dataset.nlRunnerCard = "1";

  // 开关
  const row = document.createElement("div");
  row.className = "nl-runner-row";

  const text = document.createElement("div");
  text.className = "nl-runner-text";
  const title = document.createElement("b");
  title.textContent = "让角色奔跑";
  const hint = document.createElement("span");
  hint.textContent = "主页上的方块小人会一直跑，切到别的页面再回来也还在跑。";
  text.append(title, hint);

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "nl-runner-switch";
  toggle.dataset.nlRunnerToggle = "1";
  toggle.setAttribute("role", "switch");
  toggle.addEventListener("click", () => {
    state.on = !state.on;
    save();
    apply();
    sync();
    host.log(`奔跑：${state.on ? "开" : "关"}`);
  });

  row.append(text, toggle);

  // 跑法：两张可点的说明卡
  const styles = document.createElement("div");
  styles.className = "nl-runner-styles";
  const STYLES = [
    {
      key: "default",
      name: "游戏内跑法",
      desc: "跟游戏里一样：身体和头不动，只有四肢前后摆动。",
    },
    {
      key: "vivid",
      name: "生动奔跑",
      desc: "身体前倾、上下起伏，影子跟着呼吸，更像真的在跑。",
    },
  ];
  for (const item of STYLES) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "nl-runner-style";
    card.dataset.nlRunnerStyleChoice = item.key;

    const name = document.createElement("b");
    name.textContent = item.name;
    const desc = document.createElement("span");
    desc.textContent = item.desc;
    const mark = document.createElement("i");
    mark.className = "nl-runner-mark";
    card.append(name, desc, mark);

    card.addEventListener("click", () => {
      state.style = /** @type {RunStyle} */ (item.key);
      save();
      apply();
      sync();
      host.log(`跑法：${state.style}`);
    });
    styles.append(card);
  }

  // 快慢
  const speedRow = document.createElement("div");
  speedRow.className = "nl-runner-row";
  const speedLabel = document.createElement("span");
  speedLabel.className = "nl-runner-label";
  speedLabel.textContent = "步频";
  const speeds = document.createElement("div");
  speeds.className = "nl-runner-speeds";
  for (const [key, label] of [
    ["slow", "慢跑"],
    ["normal", "正常"],
    ["fast", "冲刺"],
  ]) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "nl-runner-chip";
    chip.dataset.nlRunnerSpeed = key;
    chip.textContent = label;
    chip.addEventListener("click", () => {
      state.speed = /** @type {"slow" | "normal" | "fast"} */ (key);
      save();
      apply();
      sync();
    });
    speeds.append(chip);
  }
  speedRow.append(speedLabel, speeds);

  wrap.append(row, styles, speedRow);
  el.append(wrap);
  sync();
}

/** 把界面上的开关、跑法、步频对齐到当前 state。 */
function sync() {
  const card = document.querySelector("[data-nl-runner-card]");
  if (!card) return;
  const toggle = card.querySelector("[data-nl-runner-toggle]");
  if (toggle instanceof HTMLElement) {
    toggle.classList.toggle("is-on", state.on);
    toggle.setAttribute("aria-checked", state.on ? "true" : "false");
    toggle.textContent = state.on ? "开" : "关";
  }
  for (const choice of card.querySelectorAll("[data-nl-runner-style-choice]")) {
    if (!(choice instanceof HTMLElement)) continue;
    choice.classList.toggle("is-on", choice.dataset.nlRunnerStyleChoice === state.style);
  }
  // 关掉奔跑时，跑法与步频就没有意义了：灰掉但不藏，用户一眼看得出为什么点不动
  card.dataset.nlRunnerOff = state.on ? "" : "1";
  for (const chip of card.querySelectorAll("[data-nl-runner-speed]")) {
    if (!(chip instanceof HTMLElement)) continue;
    chip.classList.toggle("is-on", chip.dataset.nlRunnerSpeed === state.speed);
  }
}

/** 设置放在本地：插件被停用再启用时不用重新挑一遍。 */
function load() {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return { on: true, style: "vivid", speed: "normal" };
    const parsed = JSON.parse(raw);
    const style = parsed?.style === "default" ? "default" : "vivid";
    const speed = parsed?.speed === "slow" || parsed?.speed === "fast" ? parsed.speed : "normal";
    return { on: parsed?.on !== false, style, speed };
  } catch {
    return { on: true, style: "vivid", speed: "normal" };
  }
}

function save() {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    /* 存不了就算了，下一次打开还是默认值 */
  }
}
