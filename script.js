(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  const SCENARIO_INDICATORS = {
    baseline: { confidence: 55, transparency: 20, rumourActivity: 75, retentionRisk: 70 },
    silence: { confidence: 35, transparency: 15, rumourActivity: 90, retentionRisk: 85 },
    transparency: { confidence: 78, transparency: 90, rumourActivity: 20, retentionRisk: 35 },
  };

  const INDICATOR_META = [
    { key: "confidence", label: "Employee confidence", polarity: "higher-better", note: "Illustrative morale index" },
    { key: "transparency", label: "Information transparency", polarity: "higher-better", note: "Clarity of official updates" },
    { key: "rumourActivity", label: "Rumour activity", polarity: "lower-better", note: "Peer-to-peer speculation volume" },
    { key: "retentionRisk", label: "Retention risk", polarity: "lower-better", note: "Projected exit pressure" },
  ];

  const BASELINE_EVENTS = [
    { id: "base-1", time: "09:02", message: "Acquisition announcement received.", category: "neutral", scenario: "baseline" },
    { id: "base-2", time: "09:14", message: "Employees request clarification.", category: "neutral", scenario: "baseline" },
    { id: "base-3", time: "09:28", message: "Unverified restructuring rumour circulating.", category: "alert", scenario: "baseline" },
    { id: "base-4", time: "09:41", message: "Employees discuss potential job changes.", category: "alert", scenario: "baseline" },
    { id: "base-5", time: "09:55", message: "Management response pending.", category: "neutral", scenario: "baseline" },
  ];

  const SILENCE_EVENTS = [
    { id: "sil-1", time: "10:05", message: "Employee concerns remain unanswered.", category: "alert", scenario: "silence" },
    { id: "sil-2", time: "10:12", message: "Unverified information spreads across teams.", category: "alert", scenario: "silence" },
    { id: "sil-3", time: "10:21", message: "Employees express uncertainty about their roles.", category: "alert", scenario: "silence" },
    { id: "sil-4", time: "10:34", message: "Retention concerns intensify.", category: "alert", scenario: "silence" },
  ];

  const TRANSPARENCY_EVENTS = [
    { id: "trn-1", time: "10:05", message: "Management publishes an official acquisition update.", category: "official", scenario: "transparency" },
    { id: "trn-2", time: "10:12", message: "Employee roles and reporting lines clarified.", category: "official", scenario: "transparency" },
    { id: "trn-3", time: "10:21", message: "Anonymous employee feedback channel activated.", category: "official", scenario: "transparency" },
    { id: "trn-4", time: "10:34", message: "Regular communication schedule established.", category: "official", scenario: "transparency" },
  ];

  const PREVIEW_NODES = [
    { id: "mgmt", label: "Management", role: "management", x: 260, y: 54 },
    { id: "eng", label: "Engineering", role: "team", x: 76, y: 212 },
    { id: "del", label: "Delivery", role: "team", x: 202, y: 244 },
    { id: "ops", label: "Client Ops", role: "team", x: 326, y: 244 },
    { id: "prd", label: "Product", role: "team", x: 448, y: 212 },
  ];

  const SIMULATION_NODES = [
    {
      id: "mgmt",
      label: "Management",
      role: "management",
      x: 420,
      y: 88,
      status: {
        baseline: { headline: "Response pending", note: "No follow-up briefing issued after the initial announcement." },
        silence: { headline: "Information vacuum", note: "Silence leaves staff to fill gaps through peer speculation." },
        transparency: { headline: "Broadcasting updates", note: "Direct fortnightly briefings, role guides, and open Q&A active." },
      },
    },
    {
      id: "eng",
      label: "Engineering",
      role: "team",
      x: 112,
      y: 268,
      status: {
        baseline: { headline: "Speculating on roadmap", note: "Unclear whether existing product teams stay intact." },
        silence: { headline: "Heavy rumour traffic", note: "Unverified merger overlap claims circulate between peers." },
        transparency: { headline: "Roadmap confirmed", note: "Direct reporting line and sprint scope clarified." },
      },
    },
    {
      id: "product",
      label: "Product",
      role: "team",
      x: 248,
      y: 350,
      status: {
        baseline: { headline: "Awaiting priority brief", note: "Team questioning long-term ownership of core modules." },
        silence: { headline: "Role ambiguity rising", note: "Staff comparing external roles while awaiting clarity." },
        transparency: { headline: "Ownership documented", note: "Product charter updated with transition milestones." },
      },
    },
    {
      id: "delivery",
      label: "Delivery",
      role: "team",
      x: 420,
      y: 378,
      status: {
        baseline: { headline: "Client Q&A friction", note: "Consultants fielding acquisition questions without a script." },
        silence: { headline: "Retention risk elevated", note: "Repeated peer discussions around account reassignments." },
        transparency: { headline: "Briefing kit shared", note: "Teams equipped with confirmed client-facing facts." },
      },
    },
    {
      id: "ops",
      label: "Client Ops",
      role: "team",
      x: 592,
      y: 350,
      status: {
        baseline: { headline: "Process questions open", note: "Uncertainty around reporting cadence and escalation paths." },
        silence: { headline: "Cross-team rumours active", note: "Informal threads outpace official internal memos." },
        transparency: { headline: "Escalation path clear", note: "Named leads confirmed across GoSaaS and Argano handoffs." },
      },
    },
    {
      id: "sales",
      label: "Sales",
      role: "team",
      x: 728,
      y: 268,
      status: {
        baseline: { headline: "Pipeline uncertainty", note: "Account managers unsure about territory boundaries." },
        silence: { headline: "Withdrawal signals rising", note: "Peers exchanging unverified compensation speculation." },
        transparency: { headline: "Feedback channel live", note: "Open questions escalated directly before each update." },
      },
    },
  ];

  // App state
  let currentScreen = "overview";
  let currentMode = "baseline";
  let selectedNodeId = "mgmt";
  let isStreaming = false;
  let showConsequences = false;
  let streamTimers = [];
  let countUpStarted = false;
  let indicatorValues = { ...SCENARIO_INDICATORS.baseline };
  let indicatorRaf = null;

  const prefersReduced = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function buildQuadraticPath(from, to, curveOffset = 0) {
    if (curveOffset === 0) return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
    const midX = (from.x + to.x) / 2;
    const midY = (from.y + to.y) / 2 + curveOffset;
    return `M ${from.x} ${from.y} Q ${midX} ${midY} ${to.x} ${to.y}`;
  }

  function addMovingParticle(parent, pathId, radius, fill, dur, keyPoints, begin) {
    const circle = svgEl("circle", { r: radius, fill });
    const animAttrs = {
      dur: `${dur}s`,
      repeatCount: "indefinite",
    };
    if (begin) animAttrs.begin = `${begin}s`;
    if (keyPoints) {
      animAttrs.keyPoints = keyPoints;
      animAttrs.keyTimes = "0;1";
      animAttrs.calcMode = "linear";
    }
    const animateMotion = svgEl("animateMotion", animAttrs);
    const mpath = svgEl("mpath", { href: `#${pathId}` });
    animateMotion.appendChild(mpath);
    circle.appendChild(animateMotion);
    parent.appendChild(circle);
  }

  /* ---------- Screen 1: Opening Preview SVG & Count-Up ---------- */
  function renderPreviewNetwork() {
    const svg = document.getElementById("preview-network-svg");
    if (!svg) return;
    svg.innerHTML = "";

    const defs = svgEl("defs");
    const grad = svgEl("radialGradient", { id: "previewGlowAmber", cx: "50%", cy: "50%", r: "50%" });
    grad.appendChild(svgEl("stop", { offset: "0%", "stop-color": "#fbbf24", "stop-opacity": "0.16" }));
    grad.appendChild(svgEl("stop", { offset: "100%", "stop-color": "#fbbf24", "stop-opacity": "0" }));
    defs.appendChild(grad);
    svg.appendChild(defs);

    svg.appendChild(svgEl("ellipse", { cx: 264, cy: 228, rx: 185, ry: 48, fill: "url(#previewGlowAmber)" }));

    const mgmt = PREVIEW_NODES[0];
    const teams = PREVIEW_NODES.slice(1);

    teams.forEach((node) => {
      svg.appendChild(
        svgEl("path", {
          d: buildQuadraticPath(mgmt, node, 0),
          fill: "none",
          stroke: "#475569",
          "stroke-width": 1.25,
          "stroke-dasharray": "4 7",
          "stroke-opacity": 0.65,
        })
      );
    });

    teams.slice(0, -1).forEach((node, idx) => {
      const next = teams[idx + 1];
      const pathId = `prev-peer-${idx}`;
      svg.appendChild(
        svgEl("path", {
          id: pathId,
          d: buildQuadraticPath(node, next, idx === 1 ? 18 : 12),
          fill: "none",
          stroke: idx === 1 ? "#f87171" : "#fbbf24",
          "stroke-width": 1.6,
          "stroke-opacity": 0.72,
        })
      );
      if (!prefersReduced()) {
        addMovingParticle(
          svg,
          pathId,
          3,
          idx === 1 ? "#f87171" : "#fbbf24",
          2.6 + idx * 0.45,
          idx % 2 === 0 ? "0;1" : "1;0"
        );
      }
    });

    svg.appendChild(
      svgEl("path", {
        id: "prev-arc",
        d: buildQuadraticPath(teams[0], teams[3], -48),
        fill: "none",
        stroke: "#f87171",
        "stroke-width": 1.2,
        "stroke-dasharray": "5 5",
        "stroke-opacity": 0.52,
      })
    );
    if (!prefersReduced()) {
      addMovingParticle(svg, "prev-arc", 2.75, "#f87171", 3.6);
    }

    const callout = svgEl("g", { transform: "translate(260, 128)" });
    callout.appendChild(
      svgEl("rect", { x: -76, y: -12, width: 152, height: 24, rx: 4, fill: "#111c2e", stroke: "#293a52", "stroke-width": 1 })
    );
    const calloutText = svgEl("text", {
      x: 0,
      y: 4,
      "text-anchor": "middle",
      fill: "#fbbf24",
      "font-size": 10.5,
      "font-family": "IBM Plex Mono, monospace",
    });
    calloutText.textContent = "NO DIRECT BRIEFING";
    callout.appendChild(calloutText);
    svg.appendChild(callout);

    const mgmtGroup = svgEl("g", { transform: `translate(${mgmt.x}, ${mgmt.y})` });
    mgmtGroup.appendChild(svgEl("circle", { r: 24, fill: "#17253a", stroke: "#60a5fa", "stroke-width": 1.75 }));
    mgmtGroup.appendChild(svgEl("circle", { r: 6, fill: "#60a5fa" }));
    const mgmtLabel = svgEl("text", {
      x: 0,
      y: -34,
      "text-anchor": "middle",
      fill: "#f1f5f9",
      "font-size": 12,
      "font-weight": 600,
      "font-family": "Plus Jakarta Sans, sans-serif",
    });
    mgmtLabel.textContent = mgmt.label;
    mgmtGroup.appendChild(mgmtLabel);
    svg.appendChild(mgmtGroup);

    teams.forEach((node, idx) => {
      const color = idx === 1 || idx === 2 ? "#f87171" : "#fbbf24";
      const g = svgEl("g", { transform: `translate(${node.x}, ${node.y})` });
      const pulse = svgEl("circle", {
        r: 18,
        fill: "none",
        stroke: color,
        "stroke-opacity": 0.55,
        "stroke-width": 1.25,
        class: "network-pulse-ring",
        style: `animation-delay: ${idx * 0.4}s`,
      });
      g.appendChild(pulse);
      g.appendChild(svgEl("circle", { r: 17, fill: "#17253a", stroke: color, "stroke-width": 1.5 }));
      g.appendChild(svgEl("circle", { r: 4.5, fill: color }));
      const label = svgEl("text", {
        x: 0,
        y: 36,
        "text-anchor": "middle",
        fill: "#cbd5e1",
        "font-size": 11.5,
        "font-weight": 500,
        "font-family": "Plus Jakarta Sans, sans-serif",
      });
      label.textContent = node.label;
      g.appendChild(label);
      svg.appendChild(g);
    });
  }

  function runSurveyCountUp() {
    if (countUpStarted) return;
    countUpStarted = true;
    const nodes = document.querySelectorAll("[data-count-target]");
    if (prefersReduced()) {
      nodes.forEach((el) => {
        const target = parseFloat(el.dataset.countTarget);
        const decimals = parseInt(el.dataset.decimals || "0", 10);
        el.textContent = decimals > 0 ? target.toFixed(decimals) : Math.round(target);
      });
      return;
    }

    const duration = 760;
    const startTime = performance.now();

    function step(now) {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      nodes.forEach((el) => {
        const target = parseFloat(el.dataset.countTarget);
        const decimals = parseInt(el.dataset.decimals || "0", 10);
        const val = target * eased;
        el.textContent = decimals > 0 ? val.toFixed(decimals) : Math.round(val);
      });
      if (t < 1) requestAnimationFrame(step);
    }

    requestAnimationFrame(step);
  }

  /* ---------- Screen 2: Simulation Indicators ---------- */
  function getBarClasses(value, polarity) {
    const isGood = polarity === "higher-better" ? value >= 65 : value <= 40;
    const isBad = polarity === "higher-better" ? value <= 40 : value >= 70;
    if (isGood) return { fill: "fill-success", text: "text-success" };
    if (isBad) return { fill: "fill-danger", text: "text-danger" };
    return { fill: "fill-warning", text: "text-warning" };
  }

  function renderIndicatorsDOM(values) {
    const container = document.getElementById("indicators-list");
    if (!container) return;

    const targetSet = SCENARIO_INDICATORS[currentMode];
    const baseSet = SCENARIO_INDICATORS.baseline;

    if (container.children.length === 0) {
      INDICATOR_META.forEach((meta) => {
        const row = document.createElement("div");
        row.className = "indicator-row";
        row.dataset.key = meta.key;
        row.innerHTML = `
          <div class="indicator-top">
            <span class="type-step-1 fw-500 text-ink">${meta.label}</span>
            <div class="indicator-val-wrap">
              <span class="type-step-0 font-mono js-delta"></span>
              <span class="type-step-2 fw-600 num-tabular js-val"><span class="js-num"></span><span class="text-muted type-step-0 fw-400">/100</span></span>
            </div>
          </div>
          <div class="indicator-track">
            <div class="indicator-fill js-fill"></div>
          </div>
          <p class="indicator-note type-step-0 text-muted">${meta.note}</p>
        `;
        container.appendChild(row);
      });
    }

    INDICATOR_META.forEach((meta) => {
      const row = container.querySelector(`[data-key="${meta.key}"]`);
      const numVal = values[meta.key];
      const delta = targetSet[meta.key] - baseSet[meta.key];
      const cls = getBarClasses(targetSet[meta.key], meta.polarity);

      row.querySelector(".js-num").textContent = Math.round(numVal);

      const valWrap = row.querySelector(".js-val");
      valWrap.className = `type-step-2 fw-600 num-tabular js-val ${cls.text}`;

      const fill = row.querySelector(".js-fill");
      fill.className = `indicator-fill js-fill ${cls.fill}`;
      const scale = Math.max(0.02, Math.min(1, numVal / 100));
      fill.style.transform = `scaleX(${scale})`;

      const deltaEl = row.querySelector(".js-delta");
      if (currentMode === "baseline" || delta === 0) {
        deltaEl.textContent = "";
      } else {
        const positive = meta.polarity === "higher-better" ? delta > 0 : delta < 0;
        deltaEl.textContent = delta > 0 ? `+${delta}` : `${delta}`;
        deltaEl.className = `type-step-0 font-mono js-delta ${positive ? "text-success" : "text-danger"}`;
      }
    });

    const stateLabel = document.getElementById("sim-state-label");
    if (stateLabel) {
      if (currentMode === "baseline") {
        stateLabel.textContent = "Baseline";
        stateLabel.className = "type-step-0 font-mono fw-500 text-warning";
      } else if (currentMode === "silence") {
        stateLabel.textContent = "Scenario A";
        stateLabel.className = "type-step-0 font-mono fw-500 text-danger";
      } else {
        stateLabel.textContent = "Scenario B";
        stateLabel.className = "type-step-0 font-mono fw-500 text-success";
      }
    }
  }

  function animateIndicatorsTo(mode) {
    if (indicatorRaf) cancelAnimationFrame(indicatorRaf);
    const target = SCENARIO_INDICATORS[mode];
    const start = { ...indicatorValues };

    if (prefersReduced()) {
      indicatorValues = { ...target };
      renderIndicatorsDOM(indicatorValues);
      return;
    }

    const duration = 720;
    const startTime = performance.now();

    function tick(now) {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      INDICATOR_META.forEach((meta) => {
        const from = start[meta.key];
        const to = target[meta.key];
        indicatorValues[meta.key] = from + (to - from) * eased;
      });
      renderIndicatorsDOM(indicatorValues);
      if (t < 1) {
        indicatorRaf = requestAnimationFrame(tick);
      } else {
        indicatorValues = { ...target };
        renderIndicatorsDOM(indicatorValues);
      }
    }

    indicatorRaf = requestAnimationFrame(tick);
  }

  /* ---------- Screen 2: Interactive Network SVG ---------- */
  function updateNodeInspector() {
    const node = SIMULATION_NODES.find((n) => n.id === selectedNodeId) || SIMULATION_NODES[0];
    const info = node.status[currentMode];
    const nameEl = document.getElementById("inspector-name");
    const statusEl = document.getElementById("inspector-status");
    const noteEl = document.getElementById("inspector-note");

    if (nameEl) nameEl.textContent = node.label;
    if (statusEl) {
      statusEl.textContent = info.headline;
      statusEl.className = `type-step-0 fw-500 ${
        currentMode === "transparency"
          ? "text-success"
          : currentMode === "silence"
          ? "text-danger"
          : "text-warning"
      }`;
    }
    if (noteEl) noteEl.textContent = info.note;
  }

  function renderSimulationNetwork() {
    const svg = document.getElementById("sim-network-svg");
    if (!svg) return;
    svg.innerHTML = "";

    const subtitleEl = document.getElementById("network-status-subtitle");
    const badgeEl = document.getElementById("network-status-label");

    if (currentMode === "silence") {
      subtitleEl.textContent = "Lateral speculation increasing across teams";
      badgeEl.textContent = "Information vacuum active";
      badgeEl.className = "type-step-0 font-mono fw-500 text-danger";
    } else if (currentMode === "transparency") {
      subtitleEl.textContent = "Confirmed updates flowing from management";
      badgeEl.textContent = "Direct channels established";
      badgeEl.className = "type-step-0 font-mono fw-500 text-success";
    } else {
      subtitleEl.textContent = "Management response pending; peer channels active";
      badgeEl.textContent = "Fragmented baseline";
      badgeEl.className = "type-step-0 font-mono fw-500 text-warning";
    }

    const defs = svgEl("defs");
    const pool = svgEl("radialGradient", { id: "stagePool", cx: "50%", cy: "22%", r: "48%" });
    const poolColor =
      currentMode === "transparency" ? "#34d399" : currentMode === "silence" ? "#f87171" : "#fbbf24";
    pool.appendChild(
      svgEl("stop", { offset: "0%", "stop-color": poolColor, "stop-opacity": currentMode === "transparency" ? 0.14 : 0.09 })
    );
    pool.appendChild(svgEl("stop", { offset: "100%", "stop-color": "#0b1220", "stop-opacity": 0 }));
    defs.appendChild(pool);

    const grid = svgEl("pattern", { id: "subtleGrid", width: 40, height: 40, patternUnits: "userSpaceOnUse" });
    grid.appendChild(
      svgEl("path", { d: "M 40 0 L 0 0 0 40", fill: "none", stroke: "#1e2d44", "stroke-width": 0.6, "stroke-opacity": 0.45 })
    );
    defs.appendChild(grid);
    svg.appendChild(defs);

    svg.appendChild(svgEl("rect", { x: 0, y: 0, width: 840, height: 440, fill: "url(#subtleGrid)", opacity: 0.6 }));
    svg.appendChild(svgEl("rect", { x: 0, y: 0, width: 840, height: 440, fill: "url(#stagePool)" }));

    const mgmt = SIMULATION_NODES[0];
    const teams = SIMULATION_NODES.slice(1);

    // Management -> team links
    teams.forEach((team, idx) => {
      const pathId = `sim-mgmt-${team.id}`;
      const stroke =
        currentMode === "transparency"
          ? idx % 2 === 0
            ? "#60a5fa"
            : "#34d399"
          : currentMode === "silence"
          ? "#7f1d1d"
          : "#475569";

      const pathAttrs = {
        id: pathId,
        d: buildQuadraticPath(mgmt, team, 0),
        fill: "none",
        stroke,
        "stroke-width": currentMode === "transparency" ? 2.4 : 1.3,
        "stroke-opacity": currentMode === "transparency" ? 0.92 : currentMode === "silence" ? 0.42 : 0.62,
      };
      if (currentMode !== "transparency") pathAttrs["stroke-dasharray"] = "5 8";
      svg.appendChild(svgEl("path", pathAttrs));

      if (currentMode === "transparency" && !prefersReduced()) {
        const dur = isStreaming ? 1.55 : 2.15;
        addMovingParticle(svg, pathId, 4.2, idx % 2 === 0 ? "#60a5fa" : "#34d399", dur, null, idx * 0.22);
        addMovingParticle(svg, pathId, 2.8, "#f1f5f9", dur, null, idx * 0.22 + 0.95);
      }
    });

    // Adjacent peer links
    teams.slice(0, -1).forEach((team, idx) => {
      const next = teams[idx + 1];
      const pathId = `sim-peer-${idx}`;
      const stroke =
        currentMode === "transparency"
          ? "#293a52"
          : currentMode === "silence"
          ? idx % 2 === 0
            ? "#f87171"
            : "#fbbf24"
          : "#fbbf24";
      svg.appendChild(
        svgEl("path", {
          id: pathId,
          d: buildQuadraticPath(team, next, idx === 1 || idx === 2 ? 18 : 10),
          fill: "none",
          stroke,
          "stroke-width": currentMode === "silence" ? 2.2 : currentMode === "baseline" ? 1.55 : 1.1,
          "stroke-opacity": currentMode === "transparency" ? 0.45 : currentMode === "silence" ? 0.9 : 0.72,
        })
      );

      if (currentMode !== "transparency" && !prefersReduced()) {
        addMovingParticle(
          svg,
          pathId,
          currentMode === "silence" ? 4 : 3.1,
          currentMode === "silence" ? (idx % 2 === 0 ? "#f87171" : "#fbbf24") : "#fbbf24",
          currentMode === "silence" ? 1.25 + (idx % 2) * 0.28 : 2.6 + idx * 0.2,
          idx % 2 === 0 ? "0;1" : "1;0"
        );
      }
    });

    // Cross-network rumour arcs
    const crossRumours = [
      { from: teams[0], to: teams[2], offset: -36 },
      { from: teams[1], to: teams[3], offset: -42 },
      { from: teams[2], to: teams[4], offset: -36 },
      { from: teams[0], to: teams[4], offset: -72 },
      { from: teams[1], to: teams[4], offset: -20 },
    ];
    if (currentMode !== "transparency") {
      crossRumours.forEach((edge, idx) => {
        const pathId = `sim-rumour-${idx}`;
        const isSilence = currentMode === "silence";
        const attrs = {
          id: pathId,
          d: buildQuadraticPath(edge.from, edge.to, edge.offset),
          fill: "none",
          stroke: idx % 2 === 0 ? "#f87171" : "#fbbf24",
          "stroke-width": isSilence ? 1.75 : 1,
          "stroke-opacity": isSilence ? 0.72 : 0.22,
        };
        if (!isSilence) attrs["stroke-dasharray"] = "4 7";
        svg.appendChild(svgEl("path", attrs));

        if (isSilence && !prefersReduced()) {
          addMovingParticle(
            svg,
            pathId,
            3.4,
            idx % 2 === 0 ? "#f87171" : "#fbbf24",
            1.5 + (idx % 3) * 0.35,
            idx % 2 === 0 ? "1;0" : "0;1",
            idx * 0.18
          );
        }
      });
    }

    // Center badge
    const centerY = currentMode === "transparency" ? 184 : 178;
    const badgeW = currentMode === "transparency" ? 212 : 196;
    const badgeStroke =
      currentMode === "transparency" ? "#34d399" : currentMode === "silence" ? "#f87171" : "#293a52";
    const badgeTextStr =
      currentMode === "transparency"
        ? "VERIFIED UPDATES ACTIVE"
        : currentMode === "silence"
        ? "COMMUNICATION GAP WIDENING"
        : "MANAGEMENT UPDATE PENDING";
    const badgeTextColor =
      currentMode === "transparency" ? "#34d399" : currentMode === "silence" ? "#f87171" : "#fbbf24";

    const badge = svgEl("g", { transform: `translate(420, ${centerY})` });
    badge.appendChild(
      svgEl("rect", {
        x: -badgeW / 2,
        y: -14,
        width: badgeW,
        height: 28,
        rx: 4,
        fill: "#111c2e",
        stroke: badgeStroke,
        "stroke-width": 1,
      })
    );
    const badgeText = svgEl("text", {
      x: 0,
      y: 4,
      "text-anchor": "middle",
      fill: badgeTextColor,
      "font-size": 10.5,
      "font-family": "IBM Plex Mono, monospace",
      "font-weight": 500,
    });
    badgeText.textContent = badgeTextStr;
    badge.appendChild(badgeText);
    svg.appendChild(badge);

    // Nodes
    SIMULATION_NODES.forEach((node, idx) => {
      const isMgmt = node.role === "management";
      const isSelected = node.id === selectedNodeId;
      const radius = isMgmt ? 30 : 22;

      const stroke = isMgmt
        ? currentMode === "transparency"
          ? "#34d399"
          : currentMode === "silence"
          ? "#f87171"
          : "#60a5fa"
        : currentMode === "transparency"
        ? "#60a5fa"
        : currentMode === "silence"
        ? idx % 2 === 0
          ? "#f87171"
          : "#fbbf24"
        : "#fbbf24";

      const g = svgEl("g", {
        transform: `translate(${node.x}, ${node.y})`,
        class: "network-node-hit",
        role: "button",
        tabindex: 0,
        "aria-label": `Inspect ${node.label} status`,
      });

      const shouldPulse =
        (currentMode === "silence" && !isMgmt) ||
        (currentMode === "transparency" && isMgmt) ||
        (currentMode === "baseline" && !isMgmt && idx % 2 === 1);

      if (shouldPulse) {
        g.appendChild(
          svgEl("circle", {
            r: radius + 2,
            fill: "none",
            stroke,
            "stroke-width": 1.5,
            "stroke-opacity": 0.65,
            class: currentMode === "silence" ? "network-pulse-ring-fast" : "network-pulse-ring",
            style: `animation-delay: ${idx * 0.25}s`,
          })
        );
      }

      if (isSelected) {
        g.appendChild(
          svgEl("circle", {
            r: radius + 8,
            fill: "none",
            stroke: "#f1f5f9",
            "stroke-width": 1,
            "stroke-dasharray": "3 4",
            "stroke-opacity": 0.65,
          })
        );
      }

      g.appendChild(
        svgEl("circle", { r: radius, fill: "#17253a", stroke, "stroke-width": isSelected ? 2.5 : 1.75 })
      );
      g.appendChild(svgEl("circle", { r: isMgmt ? 7.5 : 5, fill: stroke }));

      const label = svgEl("text", {
        x: 0,
        y: isMgmt ? -42 : 41,
        "text-anchor": "middle",
        fill: "#f1f5f9",
        "font-size": isMgmt ? 13.5 : 12.5,
        "font-weight": isMgmt ? 700 : 600,
        "font-family": "Plus Jakarta Sans, sans-serif",
      });
      label.textContent = node.label;
      g.appendChild(label);

      const select = () => {
        selectedNodeId = node.id;
        renderSimulationNetwork();
        updateNodeInspector();
      };
      g.addEventListener("click", select);
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          select();
        }
      });

      svg.appendChild(g);
    });

    updateNodeInspector();
  }

  /* ---------- Screen 2: Activity Feed ---------- */
  function clearStreamTimers() {
    streamTimers.forEach((id) => window.clearTimeout(id));
    streamTimers = [];
  }

  function appendActivityItem(evt) {
    const list = document.getElementById("activity-feed");
    if (!list) return;
    if (list.querySelector(`[data-event-id="${evt.id}"]`)) return;

    const li = document.createElement("li");
    li.className = "activity-item";
    li.dataset.eventId = evt.id;

    const timeColor =
      evt.category === "official" ? "text-success" : evt.category === "alert" ? "text-danger" : "text-muted";
    const msgColor = evt.scenario === "baseline" ? "text-ink-85" : "text-ink";

    li.innerHTML = `<span class="type-step-0 font-mono activity-time ${timeColor}">${evt.time}</span><span class="type-step-0 ${msgColor}">${evt.message}</span>`;
    list.appendChild(li);
    list.scrollTop = list.scrollHeight;
  }

  function resetFeedToBaseline() {
    clearStreamTimers();
    isStreaming = false;
    document.getElementById("feed-updating-label").classList.add("is-hidden");
    const list = document.getElementById("activity-feed");
    list.innerHTML = "";
    BASELINE_EVENTS.forEach(appendActivityItem);
  }

  function streamScenarioEvents(mode) {
    resetFeedToBaseline();
    const events = mode === "silence" ? SILENCE_EVENTS : TRANSPARENCY_EVENTS;
    isStreaming = true;
    document.getElementById("feed-updating-label").classList.remove("is-hidden");

    events.forEach((evt, index) => {
      const id = window.setTimeout(() => {
        appendActivityItem(evt);
        if (index === events.length - 1) {
          isStreaming = false;
          document.getElementById("feed-updating-label").classList.add("is-hidden");
          renderSimulationNetwork();
        }
      }, 360 + index * 440);
      streamTimers.push(id);
    });
  }

  /* ---------- Controls & Navigation ---------- */
  function syncControlsUI() {
    const locked = currentMode !== "baseline";
    const btnA = document.getElementById("btn-scenario-a");
    const btnB = document.getElementById("btn-scenario-b");
    const tagA = document.getElementById("active-tag-a");
    const tagB = document.getElementById("active-tag-b");
    const helper = document.getElementById("controls-helper-text");
    const postActions = document.getElementById("post-scenario-actions");
    const panelA = document.getElementById("panel-silence");
    const panelB = document.getElementById("panel-transparency");

    btnA.disabled = locked && currentMode !== "silence";
    btnB.disabled = locked && currentMode !== "transparency";
    btnA.classList.toggle("is-selected", currentMode === "silence");
    btnB.classList.toggle("is-selected", currentMode === "transparency");
    tagA.classList.toggle("is-hidden", currentMode !== "silence");
    tagB.classList.toggle("is-hidden", currentMode !== "transparency");

    helper.textContent = locked
      ? "Scenario active. Restart the simulation to test the alternative response."
      : "Select one approach to run the organisational response live. Shortcuts: A or B.";

    postActions.classList.toggle("is-hidden", !locked);
    panelA.classList.toggle("is-hidden", currentMode !== "silence");
    panelB.classList.toggle("is-hidden", currentMode !== "transparency");

    const box = document.getElementById("consequences-box");
    const toggleBtn = document.getElementById("btn-toggle-consequences");
    box.classList.toggle("is-hidden", !(currentMode === "silence" && showConsequences));
    toggleBtn.textContent = showConsequences ? "Hide consequences" : "View consequences";
  }

  function selectScenario(mode) {
    if (currentMode !== "baseline") return;
    currentMode = mode;
    showConsequences = false;
    syncControlsUI();
    streamScenarioEvents(mode);
    animateIndicatorsTo(mode);
    renderSimulationNetwork();
  }

  function restartSimulation() {
    currentMode = "baseline";
    showConsequences = false;
    selectedNodeId = "mgmt";
    resetFeedToBaseline();
    syncControlsUI();
    animateIndicatorsTo("baseline");
    renderSimulationNetwork();
    navigate("simulation");
  }

  function navigate(nextScreen) {
    currentScreen = nextScreen;
    document.querySelectorAll(".screen").forEach((el) => {
      el.classList.toggle("is-active", el.id === `screen-${nextScreen}`);
    });
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.nav === nextScreen);
    });

    const headerBtn = document.getElementById("header-action-btn");
    if (nextScreen === "overview") {
      headerBtn.textContent = "Run simulation";
      headerBtn.className = "btn-header btn-header--primary type-step-0";
    } else {
      headerBtn.textContent = "Restart";
      headerBtn.className = "btn-header btn-header--secondary type-step-0";
    }

    if (nextScreen === "simulation") {
      renderSimulationNetwork();
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------- Wire Events ---------- */
  function init() {
    renderPreviewNetwork();
    renderIndicatorsDOM(indicatorValues);
    resetFeedToBaseline();
    syncControlsUI();
    renderSimulationNetwork();
    runSurveyCountUp();

    document.getElementById("brand-reset-btn").addEventListener("click", () => {
      currentMode = "baseline";
      showConsequences = false;
      resetFeedToBaseline();
      syncControlsUI();
      animateIndicatorsTo("baseline");
      navigate("overview");
    });

    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => navigate(btn.dataset.nav));
    });

    document.getElementById("header-action-btn").addEventListener("click", () => {
      if (currentScreen === "overview") navigate("simulation");
      else restartSimulation();
    });

    document.getElementById("btn-start-sim").addEventListener("click", () => navigate("simulation"));
    document.getElementById("btn-scenario-a").addEventListener("click", () => selectScenario("silence"));
    document.getElementById("btn-scenario-b").addEventListener("click", () => selectScenario("transparency"));
    document.getElementById("btn-sim-restart").addEventListener("click", restartSimulation);
    document.getElementById("btn-sim-compare").addEventListener("click", () => navigate("outcomes"));
    document.getElementById("btn-back-sim").addEventListener("click", () => navigate("simulation"));
    document.getElementById("btn-outcomes-restart").addEventListener("click", restartSimulation);

    document.getElementById("btn-toggle-consequences").addEventListener("click", () => {
      showConsequences = !showConsequences;
      syncControlsUI();
    });

    document.getElementById("btn-dismiss-consequences").addEventListener("click", () => {
      showConsequences = false;
      syncControlsUI();
    });

    document.addEventListener("keydown", (event) => {
      const key = event.key.toLowerCase();
      if (key === "1") navigate("overview");
      if (key === "2") navigate("simulation");
      if (key === "3") navigate("outcomes");
      if (key === "r") restartSimulation();

      if (currentScreen === "simulation" && currentMode === "baseline") {
        if (key === "a") selectScenario("silence");
        if (key === "b") selectScenario("transparency");
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
