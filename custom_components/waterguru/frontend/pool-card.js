(() => {
  const tag = "waterguru-pool-card";
  if (customElements.get(tag)) return;

  const CHEM = [
    { key: "free_chlorine", suffixes: ["_free_chlorine"], label: "Free chlorine", unit: "ppm", digits: 1, scale: [0, 10] },
    { key: "ph", suffixes: ["_ph"], label: "pH", unit: "", digits: 1, scale: [6.5, 8.5] },
    { key: "total_alkalinity", suffixes: ["_total_alkalinity"], label: "Alkalinity", unit: "ppm", digits: 0 },
    { key: "calcium_hardness", suffixes: ["_calcium_hardness"], label: "Calcium", unit: "ppm", digits: 0 },
    { key: "cyanuric_acid", suffixes: ["_cyanuric_acid_stabilizer", "_cyanuric_acid"], label: "CYA", unit: "ppm", digits: 0 },
    { key: "total_hardness", suffixes: ["_total_hardness", "_th"], label: "Hardness", unit: "ppm", digits: 0 },
  ];

  const STATUS_COLOR = {
    GREEN: "#3ee0a2",
    BLUE: "#5ec8ff",
    YELLOW: "#f5c542",
    ORANGE: "#ff9f43",
    RED: "#ff6b7a",
  };

  const template = document.createElement("template");
  template.innerHTML = `
    <style>
      :host { display: block; }
      ha-card {
        --wg-bg: #071820;
        --wg-panel: #0d2833;
        --wg-line: #1d4654;
        --wg-text: #e8f7fb;
        --wg-muted: #8fb4c0;
        --wg-accent: #3ee0c5;
        background:
          radial-gradient(ellipse at 0 0, #134556 0, transparent 52%),
          radial-gradient(ellipse at 100% 0, #0b3a4a 0, transparent 46%),
          var(--wg-bg);
        color: var(--wg-text);
        border: 1px solid var(--wg-line);
        border-radius: 20px;
        padding: 18px 18px 16px;
        overflow: hidden;
        font: inherit;
      }
      * { box-sizing: border-box; }
      header, .meta, .foot, .legend, .alert { display: flex; align-items: center; gap: 10px; }
      header { justify-content: space-between; }
      .heading { display: flex; align-items: center; gap: 10px; min-width: 0; }
      h2 { margin: 0; font-size: 19px; font-weight: 650; letter-spacing: -.02em; }
      select.pool {
        max-width: 160px; min-height: 32px; border-radius: 10px; padding: 0 8px;
        border: 1px solid var(--wg-line); background: #123642; color: var(--wg-text); font: inherit;
      }
      .pill {
        display: inline-flex; align-items: center; gap: 6px;
        min-height: 28px; padding: 0 10px; border-radius: 999px;
        background: #123642; border: 1px solid var(--wg-line);
        font-size: 12px; font-weight: 700; letter-spacing: .04em;
      }
      .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--wg-accent); }
      .meta { margin: 10px 0 8px; color: var(--wg-muted); font-size: 13px; flex-wrap: wrap; }
      .meta b { color: var(--wg-text); font-weight: 650; font-variant-numeric: tabular-nums; }
      .legend { margin: 0 0 14px; color: var(--wg-muted); font-size: 11px; gap: 14px; flex-wrap: wrap; }
      .legend i { display: inline-block; width: 10px; height: 10px; margin-right: 5px; vertical-align: -1px; }
      .legend .now { border-radius: 50%; background: #fff; }
      .legend .tgt {
        width: 0; height: 0; border-radius: 0; background: transparent;
        border-left: 5px solid transparent; border-right: 5px solid transparent;
        border-bottom: 8px solid var(--wg-accent);
      }
      .legend .band { width: 16px; height: 8px; border-radius: 999px; background: rgba(62, 224, 197, .45); }
      .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
      button.tile {
        appearance: none; width: 100%; text-align: left; cursor: pointer;
        background: var(--wg-panel); color: inherit; border: 1px solid var(--wg-line);
        border-radius: 14px; padding: 11px 12px 10px; min-width: 0;
      }
      button.tile:hover { border-color: var(--wg-accent); }
      button.tile:focus-visible, button.refresh:focus-visible { outline: 2px solid var(--wg-accent); outline-offset: 2px; }
      .label, .kicker { display: block; color: var(--wg-muted); font-size: 12px; }
      .kicker { margin-bottom: 3px; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
      .pair { display: flex; justify-content: space-between; align-items: flex-end; gap: 10px; margin: 8px 0 0; }
      .goalbox { text-align: right; }
      .value, .goalval { display: block; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; }
      .value { margin: 0; font-size: clamp(26px, 4.4vw, 34px); }
      .goalval { color: var(--wg-accent); font-size: clamp(22px, 3.6vw, 28px); }
      .unit { font-size: 12px; font-weight: 650; margin-left: 3px; }
      .now-unit { color: var(--wg-muted); }
      .goal-unit { color: #9ee7da; }
      .note { display: block; margin-top: 8px; color: #f0c9cf; font-size: 11px; line-height: 1.35; }
      .bar { display: block; position: relative; height: 8px; margin: 14px 8px 6px; border-radius: 999px; background: #163844; }
      .good { position: absolute; top: 0; bottom: 0; background: rgba(62, 224, 197, .42); border-radius: 999px; }
      .mark {
        position: absolute; top: 50%; width: 12px; height: 12px; border-radius: 50%;
        transform: translate(-50%, -50%); border: 2px solid #071820;
        box-shadow: 0 0 0 1px rgba(255,255,255,.4);
      }
      .goal {
        position: absolute; top: -8px; width: 0; height: 0; background: transparent;
        border-left: 6px solid transparent; border-right: 6px solid transparent;
        border-bottom: 8px solid var(--wg-accent); transform: translateX(-50%);
      }
      .alerts { display: grid; gap: 8px; margin-top: 12px; }
      .alert {
        align-items: flex-start; padding: 10px 12px; border-radius: 12px;
        background: #2a1b22; border: 1px solid #5a3140;
      }
      .alert strong { display: block; font-size: 13px; }
      .alert span { display: block; margin-top: 3px; color: #f0c9cf; font-size: 12px; }
      .alert.info { background: #12303a; border-color: #1d4654; }
      .alert.info span { color: var(--wg-muted); }
      .foot { align-items: stretch; margin-top: 12px; flex-wrap: wrap; }
      .stats { display: flex; flex-wrap: wrap; align-items: stretch; gap: 8px; margin-right: auto; }
      .stat, .notify {
        min-width: 92px; padding: 8px 10px; border-radius: 12px;
        background: #0b222c; border: 1px solid var(--wg-line);
      }
      .stat b { display: block; margin-top: 2px; font-variant-numeric: tabular-nums; }
      .stat .sub { display: block; margin-top: 2px; color: var(--wg-accent); font-size: 12px; font-weight: 700; }
      button.refresh {
        min-height: 36px; padding: 0 12px; border-radius: 10px; cursor: pointer;
        align-self: center; border: 1px solid var(--wg-line); background: #123642; color: var(--wg-text); font: inherit;
      }
      button.refresh:hover { border-color: var(--wg-accent); }
      .notify { min-width: 180px; }
      select.notify-phone {
        display: block; width: 100%; margin-top: 2px; padding: 0; min-height: 22px;
        border: 0; background: transparent; color: var(--wg-text); font: inherit; font-weight: 700;
      }
      select.notify-phone:focus-visible { outline: 2px solid var(--wg-accent); outline-offset: 2px; }
      .empty { color: var(--wg-muted); padding: 18px 4px; }
      [hidden] { display: none !important; }
      @media (max-width: 720px) {
        .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
    </style>
    <ha-card>
      <header>
        <div class="heading">
          <h2 id="title">Pool chemistry</h2>
          <select class="pool" id="pool" hidden aria-label="Pool"></select>
        </div>
        <div class="pill"><span class="dot" id="dot"></span><span id="status">—</span></div>
      </header>
      <div class="meta">
        <span>Water <b id="temp">—</b></span>
        <span>Measured <b id="when">—</b></span>
      </div>
      <div class="legend">
        <span><i class="now"></i>Now</span>
        <span><i class="tgt"></i>Target</span>
        <span><i class="band"></i>Good range</span>
      </div>
      <div class="grid" id="grid"></div>
      <div class="alerts" id="alerts"></div>
      <div class="foot">
        <div class="stats">
          <div class="stat"><span class="label">Flow</span><b id="flow">—</b><span class="sub" id="flow-target"></span></div>
          <div class="stat"><span class="label">Cassette</span><b id="cassette">—</b></div>
          <div class="stat"><span class="label">Battery</span><b id="battery">—</b></div>
          <div class="notify" id="notify" hidden>
            <label class="label" for="notify-phone">Notify phone</label>
            <select class="notify-phone" id="notify-phone" aria-label="Notify phone"></select>
          </div>
        </div>
        <button type="button" class="refresh" id="refresh">Refresh</button>
      </div>
      <div class="empty" id="empty" hidden>Waiting for WaterGuru readings.</div>
    </ha-card>`;

  function num(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  function fmt(value, digits) {
    const n = num(value);
    if (n == null) return "—";
    return n.toFixed(digits);
  }

  function findBySuffixes(hass, suffixes, prefix) {
    const ids = Object.keys(hass.states);
    for (const suffix of suffixes) {
      const match = ids.find((id) => {
        if (!id.startsWith("sensor.") || !id.endsWith(suffix)) return false;
        return !prefix || id.startsWith(prefix);
      });
      if (match) return hass.states[match];
    }
    return null;
  }

  function listPrefixes(hass) {
    const ids = Object.keys(hass.states).filter((id) => id.startsWith("sensor.") && id.endsWith("_free_chlorine"));
    const preferred = ids.filter((id) => hass.states[id].attributes?.target !== undefined);
    return (preferred.length ? preferred : ids)
      .map((id) => id.slice(0, -"_free_chlorine".length))
      .sort();
  }

  function bodyPrefix(hass, config, selected) {
    if (config?.entity_prefix) return config.entity_prefix;
    const prefixes = listPrefixes(hass);
    if (selected && prefixes.includes(selected)) return selected;
    return prefixes[0] || null;
  }

  function bodyState(hass, prefix, suffixes) {
    if (prefix) {
      for (const suffix of suffixes) {
        const state = hass.states[prefix + suffix];
        if (state) return state;
      }
    }
    return findBySuffixes(hass, suffixes, prefix);
  }

  function findRefill(hass, suffix) {
    const ids = Object.keys(hass.states).filter((id) => id.startsWith("sensor.") && id.endsWith(suffix));
    const preferred = ids.find((id) => id.includes("waterguru"))
      || ids.find((id) => hass.states[id].attributes?.time_left);
    return preferred ? hass.states[preferred] : null;
  }

  function scaleFor(item, value, target, goodMin, goodMax) {
    if (item.scale) {
      const hi = Math.max(item.scale[1], value ?? 0, target ?? 0, goodMax ?? 0);
      return [item.scale[0], hi];
    }
    const hi = Math.max(goodMax ?? 0, value ?? 0, target ?? 0, 1) * 1.2;
    return [0, hi];
  }

  function pct(value, min, max) {
    if (value == null || max <= min) return 0;
    return Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  }

  function whenText(last) {
    const raw = last?.state;
    if (!raw || raw === "unknown" || raw === "unavailable") return "—";
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return raw;
    const minutes = Math.max(0, Math.round((Date.now() - date.getTime()) / 60000));
    if (minutes < 1) return "just now";
    if (minutes < 60) return minutes + (minutes === 1 ? " minute ago" : " minutes ago");
    const hours = Math.round(minutes / 60);
    if (hours < 24) return hours + (hours === 1 ? " hour ago" : " hours ago");
    const days = Math.round(hours / 24);
    if (days < 7) return days + (days === 1 ? " day ago" : " days ago");
    return date.toLocaleString();
  }

  class WaterGuruPoolCard extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" }).append(template.content.cloneNode(true));
      this.root = this.shadowRoot;
      this.tiles = new Map();
      this.selectedPrefix = null;
      this.root.getElementById("refresh").addEventListener("click", () => this.refreshNow());
      this.root.getElementById("pool").addEventListener("change", (event) => {
        this.selectedPrefix = event.target.value;
        this.refresh();
      });
      this.root.getElementById("notify-phone").addEventListener("change", (event) => {
        this.setNotifyPhone(event.target.value);
      });
      this.root.getElementById("grid").addEventListener("click", (event) => {
        const tile = event.target.closest("button.tile");
        if (!tile?.dataset.entity) return;
        this.dispatchEvent(new CustomEvent("hass-more-info", {
          detail: { entityId: tile.dataset.entity },
          bubbles: true,
          composed: true,
        }));
      });
    }

    static getStubConfig() { return { title: "Pool chemistry" }; }
    getCardSize() { return 8; }
    getGridOptions() { return { columns: "full", rows: "auto" }; }

    connectedCallback() {
      this.whenTimer = setInterval(() => this.refresh(), 30000);
    }

    disconnectedCallback() {
      clearInterval(this.whenTimer);
    }

    setConfig(config) {
      this.config = config || {};
      this.refresh();
    }

    set hass(hass) {
      this.home = hass;
      this.refresh();
    }

    refreshNow() {
      if (!this.home) return;
      this.home.callService("waterguru", "refresh", {});
    }

    setNotifyPhone(option) {
      const entityId = this.config?.notify_entity;
      if (!this.home || !entityId || !option) return;
      this.home.callService("input_select", "select_option", {
        entity_id: entityId,
        option,
      });
    }

    phoneLabel(hass, option) {
      return hass.states[option]?.attributes?.friendly_name
        || option.replace(/^notify\./, "").replaceAll("_", " ");
    }

    refreshNotify(hass) {
      const row = this.root.getElementById("notify");
      const select = this.root.getElementById("notify-phone");
      const entityId = this.config?.notify_entity;
      const state = entityId ? hass.states[entityId] : null;
      const options = state?.attributes?.options || [];
      if (!state || !options.length) {
        row.hidden = true;
        return;
      }
      row.hidden = false;
      if (select === this.root.activeElement) return;
      const current = state.state;
      const same = select.options.length === options.length
        && options.every((option, index) => select.options[index].value === option)
        && select.value === current;
      if (same) return;
      select.replaceChildren();
      for (const option of options) {
        const item = document.createElement("option");
        item.value = option;
        item.textContent = this.phoneLabel(hass, option);
        select.append(item);
      }
      select.value = current;
    }

    ensureTile(item) {
      if (this.tiles.has(item.key)) return this.tiles.get(item.key);
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "tile";
      tile.innerHTML = `
        <span class="label"></span>
        <span class="pair">
          <span class="now">
            <span class="kicker">Now</span>
            <span class="value"><span class="reading"></span><span class="unit now-unit"></span></span>
          </span>
          <span class="goalbox">
            <span class="kicker">Target</span>
            <span class="goalval"><span class="target-num"></span><span class="unit goal-unit"></span></span>
          </span>
        </span>
        <span class="bar"><span class="good"></span><span class="goal"></span><span class="mark"></span></span>
        <span class="note" hidden></span>`;
      tile.querySelector(".label").textContent = item.label;
      this.root.getElementById("grid").append(tile);
      this.tiles.set(item.key, tile);
      return tile;
    }

    refresh() {
      if (!this.root || !this.home) return;
      const hass = this.home;
      const prefixes = listPrefixes(hass);
      const picker = this.root.getElementById("pool");
      const showPicker = !this.config?.entity_prefix && prefixes.length > 1;
      picker.hidden = !showPicker;
      if (showPicker) {
        const current = bodyPrefix(hass, this.config, this.selectedPrefix);
        picker.replaceChildren();
        for (const prefix of prefixes) {
          const option = document.createElement("option");
          option.value = prefix;
          const status = hass.states[prefix + "_status"];
          option.textContent = status?.attributes?.friendly_name?.replace(/ Status$/, "") || prefix.replace(/^sensor\./, "");
          picker.append(option);
        }
        picker.value = current;
        this.selectedPrefix = current;
      }
      const prefix = bodyPrefix(hass, this.config, this.selectedPrefix);
      this.root.getElementById("title").textContent = this.config?.title || "Pool chemistry";

      const status = bodyState(hass, prefix, ["_status"]);
      const statusValue = (status?.state || "—").toUpperCase();
      const color = STATUS_COLOR[statusValue] || "#8fb4c0";
      this.root.getElementById("status").textContent = statusValue;
      this.root.getElementById("dot").style.background = color;

      const temp = bodyState(hass, prefix, ["_water_temperature"]);
      const tempUnit = temp?.attributes?.unit_of_measurement || "";
      this.root.getElementById("temp").textContent = temp && temp.state !== "unknown"
        ? `${temp.state}${tempUnit}`
        : "—";
      this.root.getElementById("when").textContent = whenText(
        bodyState(hass, prefix, ["_last_measurement"]),
      );

      let found = 0;
      for (const item of CHEM) {
        const state = bodyState(hass, prefix, item.suffixes);
        const tile = this.ensureTile(item);
        if (!state) {
          tile.hidden = true;
          continue;
        }
        found += 1;
        tile.hidden = false;
        tile.dataset.entity = state.entity_id;
        const attrs = state.attributes || {};
        const value = num(state.state);
        const target = num(attrs.target);
        const goodMin = num(attrs.good_min);
        const goodMax = num(attrs.good_max);
        const [min, max] = scaleFor(item, value, target, goodMin, goodMax);
        const unit = item.unit || attrs.unit_of_measurement || "";
        const reading = tile.querySelector(".reading");
        reading.textContent = fmt(state.state, item.digits);
        reading.style.color = STATUS_COLOR[(attrs.status || "").toUpperCase()] || "";
        tile.querySelector(".now-unit").textContent = unit;
        const targetNum = tile.querySelector(".target-num");
        targetNum.textContent = target == null ? "—" : fmt(target, item.digits);
        tile.querySelector(".goal-unit").textContent = target == null ? "" : unit;
        const good = tile.querySelector(".good");
        if (goodMin != null && goodMax != null) {
          good.hidden = false;
          good.style.left = pct(goodMin, min, max) + "%";
          good.style.width = Math.max(0, pct(goodMax, min, max) - pct(goodMin, min, max)) + "%";
        } else {
          good.hidden = true;
        }
        const goal = tile.querySelector(".goal");
        goal.hidden = target == null;
        goal.style.left = pct(target, min, max) + "%";
        const mark = tile.querySelector(".mark");
        mark.style.left = pct(value, min, max) + "%";
        mark.style.background = STATUS_COLOR[(attrs.status || "").toUpperCase()] || "#fff";
        const note = tile.querySelector(".note");
        if (attrs.alert) {
          note.hidden = false;
          note.textContent = attrs.alert;
        } else {
          note.hidden = true;
          note.textContent = "";
        }
      }

      const alerts = this.root.getElementById("alerts");
      alerts.replaceChildren();
      const statusAlerts = status?.attributes?.alerts || [];
      const advice = status?.attributes?.advice || [];
      statusAlerts.forEach((text, index) => {
        const row = document.createElement("div");
        row.className = advice[index] ? "alert" : "alert info";
        const body = document.createElement("div");
        const strong = document.createElement("strong");
        strong.textContent = text;
        body.append(strong);
        if (advice[index]) {
          const span = document.createElement("span");
          span.textContent = advice[index];
          body.append(span);
        }
        row.append(body);
        alerts.append(row);
      });

      const flow = bodyState(hass, prefix, ["_skimmer_flow"]);
      const flowTarget = num(flow?.attributes?.target);
      this.root.getElementById("flow").textContent = flow ? `${fmt(flow.state, 0)} gpm` : "—";
      this.root.getElementById("flow-target").textContent = flowTarget == null
        ? ""
        : `Target ${fmt(flowTarget, 0)}`;
      const cassette = findRefill(hass, "_cassette");
      this.root.getElementById("cassette").textContent = cassette
        ? `${fmt(cassette.state, 0)}%${cassette.attributes?.time_left ? " · " + cassette.attributes.time_left : ""}`
        : "—";
      const battery = findRefill(hass, "_battery");
      this.root.getElementById("battery").textContent = battery
        ? `${fmt(battery.state, 0)}%${battery.attributes?.time_left ? " · " + battery.attributes.time_left : ""}`
        : "—";

      this.refreshNotify(hass);
      this.root.getElementById("empty").hidden = found > 0;
      this.root.getElementById("grid").hidden = found === 0;
    }
  }

  customElements.define(tag, WaterGuruPoolCard);
  window.customCards ??= [];
  window.customCards.push({
    type: tag,
    name: "WaterGuru Pool Chemistry",
    description: "Pool chemistry readings with targets, ranges, and advice",
  });
})();
