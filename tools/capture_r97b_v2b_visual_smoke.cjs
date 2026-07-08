const fs = require("fs");
const http = require("http");
const net = require("net");
const path = require("path");
const { spawn } = require("child_process");

const ROOT = path.resolve(__dirname, "..", "..", "..", "..");
const OUT_DIR = path.resolve(__dirname, "..");
const SCREENSHOT_DIR = path.join(OUT_DIR, "screenshots");
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const V2_SOURCE = "outputs/1013V_VISUAL_SYSTEM_POLISH_LINE/V2_R97B_COMPONENT_WEIGHT_AND_TEACHER_READABILITY_POLISH/r97b_v2_polish_preview.html";
const V2A_SOURCE = "outputs/1013V_VISUAL_SYSTEM_POLISH_LINE/V2A_R97B_2K_RESPONSIVE_WIDTH_AND_INTERACTION_POLISH/r97b_v2a_polish_preview.html";
const V2B_SOURCE = "outputs/1013V_VISUAL_SYSTEM_POLISH_LINE/V2B_R97B_FULL_WIDTH_TOOLBAR_ICON_POLISH/r97b_v2b_full_width_polish_preview.html";

const CASES = [
  {
    id: "before_v2_2560",
    label: "Before: V2 R97B derived page at 2K",
    source_path: V2_SOURCE,
    screenshot: "screenshots/before_v2_2560.png",
    viewport: { width: 2560, height: 1440, deviceScaleFactor: 1 },
    after_v2a: false
  },
  {
    id: "after_v2b_1366",
    label: "After: V2B R97B full-width toolbar/icon polish at 1366",
    source_path: V2B_SOURCE,
    screenshot: "screenshots/after_v2b_1366.png",
    viewport: { width: 1366, height: 768, deviceScaleFactor: 1 },
    after_v2a: true
  },
  {
    id: "after_v2b_1600",
    label: "After: V2B R97B full-width toolbar/icon polish at 1600",
    source_path: V2B_SOURCE,
    screenshot: "screenshots/after_v2b_1600.png",
    viewport: { width: 1600, height: 1000, deviceScaleFactor: 1 },
    after_v2a: true
  },
  {
    id: "after_v2b_1920",
    label: "After: V2B R97B full-width toolbar/icon polish at 1920",
    source_path: V2B_SOURCE,
    screenshot: "screenshots/after_v2b_1920.png",
    viewport: { width: 1920, height: 1080, deviceScaleFactor: 1 },
    after_v2a: true
  },
  {
    id: "after_v2b_2560",
    label: "After: V2B R97B full-width toolbar/icon polish at 2560",
    source_path: V2B_SOURCE,
    screenshot: "screenshots/after_v2b_2560.png",
    viewport: { width: 2560, height: 1440, deviceScaleFactor: 1 },
    after_v2a: true
  }
];

const FORBIDDEN_VISIBLE_TERMS = [
  "affected_fields",
  "downstream_dirty_fields",
  "preview_delta",
  "static only",
  "preview only",
  "preview_only",
  "formal_apply",
  "小教判断区"
];

const REQUIRED_COPY = [
  "需补充 4 项材料",
  "可生成 4 类课堂材料",
  "确认后再同步"
];

const REPLACED_COPY = [
  "缺口 4",
  "派生对象 4",
  "确认前不生效"
];

const REQUIRED_PLACEHOLDER = "告诉小教：要补材料、改这一段，还是继续生成课堂联动？";

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
    server.on("error", reject);
  });
}

function startStaticServer() {
  const server = http.createServer((req, res) => {
    const rawPath = decodeURIComponent((req.url || "/").split("?")[0]).replace(/^\/+/, "");
    const target = path.resolve(ROOT, path.normalize(rawPath));
    if (!target.startsWith(ROOT)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    fs.readFile(target, (err, data) => {
      if (err) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not found");
        return;
      }
      const ext = path.extname(target).toLowerCase();
      const type = ext === ".html" ? "text/html; charset=utf-8" : ext === ".png" ? "image/png" : "application/octet-stream";
      res.writeHead(200, { "Content-Type": type });
      res.end(data);
    });
  });
  return new Promise((resolve, reject) => {
    server.listen(0, "127.0.0.1", () => resolve(server));
    server.on("error", reject);
  });
}

function requestJson(url, method = "GET") {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { body += chunk; });
      res.on("end", () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`${method} ${url} -> ${res.statusCode}: ${body.slice(0, 160)}`));
          return;
        }
        resolve(body ? JSON.parse(body) : {});
      });
    });
    req.on("error", reject);
    req.end();
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    this.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result || {});
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }
  async open() {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
  }
  send(method, params = {}) {
    const id = this.nextId++;
    const promise = new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
    this.ws.send(JSON.stringify({ id, method, params }));
    return promise;
  }
  waitForEvent(method, timeoutMs = 10000) {
    return new Promise((resolve) => {
      const started = Date.now();
      const timer = setInterval(() => {
        const event = this.events.find((item) => item.method === method);
        if (event || Date.now() - started > timeoutMs) {
          clearInterval(timer);
          resolve(event || null);
        }
      }, 50);
    });
  }
  close() {
    try { this.ws.close(); } catch (_) {}
  }
}

async function waitForDebugger(port) {
  const started = Date.now();
  while (Date.now() - started < 15000) {
    try {
      return await requestJson(`http://127.0.0.1:${port}/json/version`);
    } catch (_) {
      await sleep(200);
    }
  }
  throw new Error("remote debugging endpoint did not start");
}

async function evaluate(client, expression) {
  return client.send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
    timeout: 10000
  });
}

function pngSize(filePath) {
  const buf = fs.readFileSync(filePath);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function browserPath() {
  if (fs.existsSync(EDGE)) return EDGE;
  if (fs.existsSync(CHROME)) return CHROME;
  throw new Error("Neither Microsoft Edge nor Chrome was found for CDP screenshot capture");
}

async function captureCase(client, staticPort, item) {
  await client.send("Emulation.setDeviceMetricsOverride", {
    width: item.viewport.width,
    height: item.viewport.height,
    deviceScaleFactor: item.viewport.deviceScaleFactor,
    mobile: false
  });
  client.events = [];
  const url = `http://127.0.0.1:${staticPort}/${item.source_path}`;
  await client.send("Page.navigate", { url });
  await client.waitForEvent("Page.loadEventFired", 16000);
  await sleep(1700);
  await evaluate(client, "document.fonts && document.fonts.ready ? document.fonts.ready : true").catch(() => {});
  await evaluate(client, "window.scrollTo(0, 0)");
  await sleep(350);

  const metricsResult = await evaluate(client, `(async () => {
    if (typeof window.__R220B_BIND_SHELL_LAYER_MARKERS__ === "function") window.__R220B_BIND_SHELL_LAYER_MARKERS__();
    const rect = (node) => {
      if (!node) return null;
      const r = node.getBoundingClientRect();
      return {
        x: Math.round(r.x),
        y: Math.round(r.y),
        width: Math.round(r.width),
        height: Math.round(r.height),
        right: Math.round(r.right),
        bottom: Math.round(r.bottom)
      };
    };
    const overlaps = (a, b) => Boolean(a && b && a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y);
    const slot = (id) => {
      const node = typeof window.resolveRenderSlot === "function" ? window.resolveRenderSlot(id) : null;
      return node ? {
        found: true,
        tag: node.tagName,
        id: node.id || "",
        className: String(node.className || "").slice(0, 160),
        rect: rect(node),
        text: (node.innerText || "").slice(0, 220)
      } : { found: false };
    };
    const layer = (id) => {
      const node = typeof window.resolveShellLayer === "function" ? window.resolveShellLayer(id) : null;
      return node ? {
        found: true,
        tag: node.tagName,
        id: node.id || "",
        className: String(node.className || "").slice(0, 160),
        rect: rect(node)
      } : { found: false };
    };
    const visibleText = document.body?.innerText || "";
    const forbidden = ${JSON.stringify(FORBIDDEN_VISIBLE_TERMS)}.filter((term) => visibleText.includes(term));
    const requiredCopy = ${JSON.stringify(REQUIRED_COPY)}.filter((term) => visibleText.includes(term));
    const replacedCopyVisible = ${JSON.stringify(REPLACED_COPY)}.filter((term) => visibleText.includes(term));
    const toolRail = document.querySelector("#toolRail");
    const isActuallyVisible = (node) => {
      if (!node) return false;
      const r = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      return style.display !== "none" && style.visibility !== "hidden" && r.width > 0 && r.height > 0;
    };
    const toolGroups = Array.from(document.querySelectorAll("#toolRail .v2-tool-group")).map((group) => ({
      tier: group.getAttribute("data-v2-tier") || "",
      label: group.getAttribute("data-v2-tool-group") || "",
      buttons: Array.from(group.querySelectorAll(".tool-btn")).map((button) => ({
        tool: button.getAttribute("data-tool") || "",
        label: button.getAttribute("data-label") || button.textContent.trim()
      }))
    }));
    const headerChips = Array.from(document.querySelectorAll(".v2-header-chip")).map((node) => node.textContent.trim());
    const rightRail = document.querySelector(".courseware-rail");
    const rightRailMore = document.querySelector(".v2-rail-more");
    const legacyRailMore = document.querySelector(".v2-legacy-rail-more");
    const legacyItems = Array.from(document.querySelectorAll(".courseware-rail .r97a3-episode-rail-item"));
    const bottom = document.querySelector(".xiaobei-chat-entry");
    const hero = document.querySelector(".nb-hero");
    const heroActions = document.querySelector(".nb-hero-actions");
    const toolRailRect = rect(toolRail);
    const rightRailRect = rect(rightRail);
    const bottomRect = rect(bottom);
    const heroRect = rect(hero);
    const heroActionsRect = rect(heroActions);
    const scene = document.querySelector(".nb-scene");
    const binder = document.querySelector(".nb-binder");
    const panel = document.querySelector(".nb-panel");
    const gutter = document.querySelector(".nb-gutter");
    const workspace = document.querySelector(".nb-workspace");
    const beforePanelStyle = panel ? getComputedStyle(panel) : null;
    const beforePanelOpacity = beforePanelStyle?.opacity || "";
    const beforePanelFilter = beforePanelStyle?.filter || "";
    const focusTarget = panel?.querySelector("button, [tabindex], a");
    if (focusTarget) {
      focusTarget.focus();
      await new Promise((resolve) => setTimeout(resolve, 260));
    }
    const focusedPanelStyle = panel ? getComputedStyle(panel) : null;
    const focusedPanelOpacity = focusedPanelStyle?.opacity || "";
    const focusedPanelFilter = focusedPanelStyle?.filter || "";
    if (focusTarget) focusTarget.blur();
    const originalLeftVar = scene?.style.getPropertyValue("--v2a-left") || "";
    const panelWidthBeforeKey = rect(panel)?.width || 0;
      if (gutter) {
        gutter.focus();
        for (let step = 0; step < 4; step += 1) {
          gutter.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
        }
        await new Promise((resolve) => setTimeout(resolve, 120));
      }
    const panelWidthAfterKey = rect(panel)?.width || 0;
    if (scene && originalLeftVar) scene.style.setProperty("--v2a-left", originalLeftVar);
    else if (scene) scene.style.removeProperty("--v2a-left");
    if (gutter) gutter.blur();
    await new Promise((resolve) => setTimeout(resolve, 80));
    const binderRect = rect(binder);
    const panelRect = rect(panel);
    const gutterRect = rect(gutter);
    const workspaceRect = rect(workspace);
    const internalGreenRemainder = binderRect && panelRect && gutterRect && workspaceRect
      ? Math.max(0, binderRect.width - panelRect.width - gutterRect.width - workspaceRect.width)
      : null;
    const primaryToolButtons = Array.from(document.querySelectorAll("#toolRail .v2-tool-group[data-v2-tier='primary'] .tool-btn")).map((button) => {
      const buttonRect = rect(button);
      const label = button.querySelector(".tool-label");
      const labelRect = rect(label);
      return {
        tool: button.getAttribute("data-tool") || "",
        text: label?.textContent.trim() || "",
        button_rect: buttonRect,
        label_rect: labelRect,
        label_nowrap: label ? getComputedStyle(label).whiteSpace === "nowrap" : false,
        has_svg_icon: Boolean(button.querySelector("svg.v2b-tool-svg"))
      };
    });
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight, devicePixelRatio: window.devicePixelRatio },
      title: document.title,
      stage: document.body?.dataset?.stage || "",
      current_shell: document.documentElement.getAttribute("data-r220b-current-shell") || document.body?.getAttribute("data-r220b-current-shell") || "",
      r220b_shell_binding: document.documentElement.getAttribute("data-r220b-shell-layer-slot-ownership-binding") || document.body?.getAttribute("data-r220b-shell-layer-slot-ownership-binding") || "",
      derived_v1_polish: document.documentElement.getAttribute("data-1013v-v1-r97b-polish") === "true",
      derived_v2_polish: document.documentElement.getAttribute("data-1013v-v2-r97b-polish") === "true",
      v2_derived_preview: document.body?.getAttribute("data-1013v-v2-derived-preview") === "true",
      derived_v2a_polish: document.documentElement.getAttribute("data-1013v-v2a-2k-responsive") === "true",
      v2a_derived_preview: document.body?.getAttribute("data-1013v-v2a-derived-preview") === "true",
      derived_v2b_polish: document.documentElement.getAttribute("data-1013v-v2b-full-width-toolbar") === "true",
      v2b_derived_preview: document.body?.getAttribute("data-1013v-v2b-derived-preview") === "true",
      has_ownership_map: Boolean(window.__R220B_SHELL_SLOT_OWNERSHIP_MAP__),
      has_resolve_shell_layer: typeof window.resolveShellLayer === "function",
      has_resolve_render_slot: typeof window.resolveRenderSlot === "function",
      shell_layers: {
        app_shell: layer("app-shell"),
        workspace_shell: layer("workspace-shell"),
        render_surface: layer("render-surface"),
        lesson_content_renderer: layer("lesson-content-renderer"),
        right_rail: layer("right-rail"),
        bottom_xiaojiao: layer("bottom-xiaojiao")
      },
      render_slots: {
        app_topbar: slot("app-topbar"),
        render_stage: slot("render-stage"),
        active_render_layer: slot("active-render-layer"),
        left_unit_tree: slot("left-unit-tree"),
        lesson_body: slot("lesson-body"),
        teaching_process: slot("teaching-process"),
        right_rail: slot("right-rail"),
        bottom_xiaojiao: slot("bottom-xiaojiao")
      },
      v2_components: {
        tool_rail_grouped: toolRail?.getAttribute("data-v2-grouped") === "true",
        tool_groups: toolGroups,
        tool_group_tiers: toolGroups.map((group) => group.tier),
        tool_button_count: toolGroups.reduce((sum, group) => sum + group.buttons.length, 0),
        header_chips: headerChips,
        required_copy_visible: requiredCopy,
        replaced_copy_visible: replacedCopyVisible,
        right_rail_title: document.querySelector(".courseware-rail-title")?.textContent.trim() || "",
        right_rail_summary_present: Boolean(document.querySelector(".v2-impact-summary")),
        right_rail_more_present: Boolean(rightRailMore),
        right_rail_more_open: rightRailMore?.open === true,
        current_impact_count: document.querySelectorAll(".v2-current-impact").length,
        folded_impact_count: document.querySelectorAll("[data-v2-impact-state='folded']").length,
        legacy_rail_more_present: Boolean(legacyRailMore),
        legacy_rail_more_open: legacyRailMore?.open === true,
        legacy_current_impact_count: document.querySelectorAll(".v2-current-legacy-impact").length,
        legacy_folded_impact_count: document.querySelectorAll("[data-v2-legacy-impact-state='folded']").length,
        legacy_visible_impact_count: legacyItems.filter(isActuallyVisible).length,
        current_lesson_markers: document.querySelectorAll("[data-v2-current-lesson='true']").length,
        xiaojiao_placeholder: document.querySelector(".chat-input")?.getAttribute("placeholder") || "",
        xiaojiao_space_aware: document.querySelector(".chat-input")?.getAttribute("data-v2-space-aware") === "true"
      },
      layout: {
        tool_rail: toolRailRect,
        right_rail: rightRailRect,
        bottom_xiaojiao: bottomRect,
        lesson_header: heroRect,
        hero_actions: heroActionsRect,
        scene: rect(scene),
        binder: binderRect,
        left_panel: panelRect,
        gutter: gutterRect,
        lesson_workspace: workspaceRect,
        internal_green_remainder_px: internalGreenRemainder,
        workspace_width_ratio: workspaceRect ? Number((workspaceRect.width / window.innerWidth).toFixed(3)) : null,
        right_rail_width_ratio: rightRailRect ? Number((rightRailRect.width / window.innerWidth).toFixed(3)) : null,
        tool_rail_overflows_x: Boolean(toolRailRect && toolRailRect.right > window.innerWidth + 1),
        right_rail_overflows_x: Boolean(rightRailRect && rightRailRect.right > window.innerWidth + 1),
        bottom_xiaojiao_overlaps_lesson_header: overlaps(bottomRect, heroRect),
        bottom_xiaojiao_overlaps_hero_actions: overlaps(bottomRect, heroActionsRect)
      },
      v2a_interactions: {
        gutter_resizable: gutter?.getAttribute("data-v2a-resizable") === "true",
        gutter_role: gutter?.getAttribute("role") || "",
        gutter_tabindex: gutter?.getAttribute("tabindex") || "",
        gutter_aria_label: gutter?.getAttribute("aria-label") || "",
        panel_opacity_rest: beforePanelOpacity,
        panel_filter_rest: beforePanelFilter,
        panel_opacity_focus: focusedPanelOpacity,
        panel_filter_focus: focusedPanelFilter,
        panel_width_before_key: panelWidthBeforeKey,
        panel_width_after_key: panelWidthAfterKey,
        keyboard_resize_changed: Math.abs(panelWidthAfterKey - panelWidthBeforeKey) >= 8
      },
      v2b_toolbar: {
        primary_buttons: primaryToolButtons,
        primary_button_count: primaryToolButtons.length,
        primary_all_single_line: primaryToolButtons.every((item) => item.label_nowrap && item.button_rect && item.button_rect.height <= 36 && item.label_rect && item.label_rect.height <= 16),
        primary_all_svg_icons: primaryToolButtons.every((item) => item.has_svg_icon),
        full_width_scene: Boolean(rect(scene) && rect(scene).x <= 42 && rect(scene).right >= window.innerWidth - 80),
        binder_starts_left: Boolean(binderRect && binderRect.x <= 64),
        rail_reaches_right: Boolean(rightRailRect && rightRailRect.right >= window.innerWidth - 260)
      },
      forbidden_visible_terms: forbidden,
      body_text_length: visibleText.length,
      body_text_sample: visibleText.slice(0, 1600)
    };
  })()`);
  const metrics = metricsResult.result.value;
  const screenshotResult = await client.send("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
    captureBeyondViewport: false
  });
  const screenshotPath = path.join(OUT_DIR, item.screenshot);
  fs.writeFileSync(screenshotPath, Buffer.from(screenshotResult.data, "base64"));
  const screenshotSize = pngSize(screenshotPath);
  const shellLayersFound = Object.values(metrics.shell_layers).every((entry) => entry.found);
  const renderSlotsFound = Object.values(metrics.render_slots).every((entry) => entry.found);
  const v2 = metrics.v2_components;
  const layout = metrics.layout;
  const wideCase = item.viewport.width >= 1800;
  const v2a = metrics.v2a_interactions || {};
  const v2b = metrics.v2b_toolbar || {};
  const v2aWidePass = !wideCase || (
    metrics.derived_v2a_polish === true &&
    metrics.v2a_derived_preview === true &&
    layout.lesson_workspace &&
    layout.lesson_workspace.width >= (item.viewport.width >= 2400 ? 900 : 780) &&
    layout.right_rail &&
    layout.right_rail.width >= (item.viewport.width >= 2400 ? 390 : 330) &&
    layout.internal_green_remainder_px !== null &&
    layout.internal_green_remainder_px <= 32 &&
    v2a.gutter_resizable === true &&
    v2a.gutter_role === "separator" &&
    v2a.gutter_tabindex === "0" &&
    v2a.keyboard_resize_changed === true &&
    parseFloat(v2a.panel_opacity_focus || "0") > parseFloat(v2a.panel_opacity_rest || "0")
  );
  const v2bPass = !item.after_v2a || (
    metrics.derived_v2b_polish === true &&
    metrics.v2b_derived_preview === true &&
    v2b.primary_button_count >= 3 &&
    v2b.primary_all_single_line === true &&
    v2b.primary_all_svg_icons === true &&
    (!wideCase || (
      v2b.full_width_scene === true &&
      v2b.binder_starts_left === true &&
      v2b.rail_reaches_right === true &&
      layout.lesson_workspace &&
      layout.lesson_workspace.width >= (item.viewport.width >= 2400 ? 1250 : 980)
    ))
  );
  const v2Pass = !item.after_v2a || (
    metrics.derived_v2_polish === true &&
    metrics.v2_derived_preview === true &&
    metrics.derived_v2a_polish === true &&
    metrics.v2a_derived_preview === true &&
    v2.tool_rail_grouped === true &&
    v2.tool_group_tiers.includes("primary") &&
    v2.tool_group_tiers.includes("secondary") &&
    v2.tool_group_tiers.includes("more") &&
    v2.tool_button_count >= 11 &&
    REQUIRED_COPY.every((term) => v2.required_copy_visible.includes(term)) &&
    v2.replaced_copy_visible.length === 0 &&
    v2.right_rail_title === "下游影响预览" &&
    v2.right_rail_summary_present === true &&
    v2.right_rail_more_present === true &&
    v2.current_impact_count >= 1 &&
    v2.folded_impact_count >= 1 &&
    v2.legacy_rail_more_present === true &&
    v2.legacy_current_impact_count >= 1 &&
    v2.legacy_folded_impact_count >= 1 &&
    v2.legacy_visible_impact_count <= 1 &&
    v2.current_lesson_markers >= 1 &&
    v2.xiaojiao_placeholder === REQUIRED_PLACEHOLDER &&
    v2.xiaojiao_space_aware === true &&
    layout.tool_rail_overflows_x === false &&
    layout.right_rail_overflows_x === false &&
    layout.bottom_xiaojiao_overlaps_lesson_header === false &&
    layout.bottom_xiaojiao_overlaps_hero_actions === false &&
    v2aWidePass &&
    v2bPass
  );
  return {
    ...item,
    url,
    screenshot_bytes: fs.statSync(screenshotPath).size,
    screenshot_dimensions: screenshotSize,
    dom_metrics: metrics,
    pass: metrics.current_shell === "R97B" &&
      metrics.r220b_shell_binding === "true" &&
      metrics.has_ownership_map === true &&
      metrics.has_resolve_shell_layer === true &&
      metrics.has_resolve_render_slot === true &&
      shellLayersFound &&
      renderSlotsFound &&
      metrics.forbidden_visible_terms.length === 0 &&
      screenshotSize.width === item.viewport.width &&
      screenshotSize.height === item.viewport.height &&
      fs.statSync(screenshotPath).size > 25000 &&
      v2Pass
  };
}

async function main() {
  ensureDir(SCREENSHOT_DIR);
  const staticServer = await startStaticServer();
  const staticPort = staticServer.address().port;
  const browserPort = await getFreePort();
  const profileDir = path.join(OUT_DIR, ".browser-profile");
  fs.rmSync(profileDir, { recursive: true, force: true });
  const browser = spawn(browserPath(), [
    "--headless=new",
    `--remote-debugging-port=${browserPort}`,
    `--user-data-dir=${profileDir}`,
    "--disable-gpu",
    "--disable-extensions",
    "--no-first-run",
    "about:blank"
  ], { stdio: "ignore" });

  const manifest = {
    stage: "1013V_VISUAL_SYSTEM_POLISH_LINE",
    phase: "V2B_R97B_FULL_WIDTH_TOOLBAR_ICON_POLISH",
    current_visual_baseline: "R97B",
    v1_conclusion: "PASS_WITH_NOTES",
    formal_apply: "NOT_READY",
    source_v2a_modified: false,
    source_r97b_modified: false,
    started_at: new Date().toISOString(),
    cases: []
  };

  let client = null;
  try {
    await waitForDebugger(browserPort);
    const target = await requestJson(`http://127.0.0.1:${browserPort}/json/new?${encodeURIComponent("about:blank")}`, "PUT");
    client = new CDPClient(target.webSocketDebuggerUrl);
    await client.open();
    await client.send("Page.enable");
    await client.send("Runtime.enable");
    for (const item of CASES) {
      manifest.cases.push(await captureCase(client, staticPort, item));
    }
  } finally {
    if (client) client.close();
    staticServer.close();
    try { browser.kill(); } catch (_) {}
    await sleep(700);
    try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (_) {}
  }

  manifest.ended_at = new Date().toISOString();
  manifest.pass = manifest.cases.every((item) => item.pass === true);
  fs.writeFileSync(path.join(OUT_DIR, "screenshot_manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
  fs.writeFileSync(path.join(OUT_DIR, "visual_smoke_result.json"), JSON.stringify({
    stage: manifest.stage,
    phase: manifest.phase,
    current_visual_baseline: manifest.current_visual_baseline,
    visual_smoke_completed: true,
    case_count: manifest.cases.length,
    fail_count: manifest.cases.filter((item) => item.pass !== true).length,
    generated_files: manifest.cases.map((item) => item.screenshot)
  }, null, 2), "utf8");
  console.log(JSON.stringify(manifest, null, 2));
  if (!manifest.pass) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
