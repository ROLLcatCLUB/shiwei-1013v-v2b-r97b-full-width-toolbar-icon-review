const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.resolve(__dirname, "..", "..", "..", "..");
const SOURCE_REL = "outputs/1013V_VISUAL_SYSTEM_POLISH_LINE/V2A_R97B_2K_RESPONSIVE_WIDTH_AND_INTERACTION_POLISH/r97b_v2a_polish_preview.html";
const TARGET_REL = "r97b_v2b_full_width_polish_preview.html";

const V2B_CSS = `
<style id="style-1013V-V2B-r97b-full-width-toolbar-icon-polish">
  html[data-1013v-v2b-full-width-toolbar="true"] {
    --v2b-left: clamp(300px, 15vw, 388px);
    --v2b-gutter: clamp(30px, 1.55vw, 42px);
    --v2b-rail: clamp(360px, 17vw, 440px);
    --v2b-wide-gap: clamp(18px, 1.35vw, 30px);
  }

  html[data-1013v-v2b-full-width-toolbar="true"] .ai-tool-strip {
    min-height: 54px;
    padding-inline: 18px;
    overflow: hidden;
  }

  html[data-1013v-v2b-full-width-toolbar="true"] .tool-rail {
    flex-wrap: nowrap;
    align-items: center;
    overflow-x: auto;
    overflow-y: hidden;
  }

  html[data-1013v-v2b-full-width-toolbar="true"] .v2-tool-group[data-v2-tier="primary"] {
    min-width: max-content;
    flex: 0 0 auto;
  }

  html[data-1013v-v2b-full-width-toolbar="true"] .v2-tool-group[data-v2-tier="primary"] .tool-btn {
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    width: auto;
    min-width: 118px;
    height: 34px;
    min-height: 34px;
    padding: 0 13px;
    gap: 7px;
    line-height: 1;
    white-space: nowrap;
  }

  html[data-1013v-v2b-full-width-toolbar="true"] .v2-tool-group[data-v2-tier="primary"] .tool-label {
    display: inline-block;
    white-space: nowrap;
    word-break: keep-all;
    line-height: 1;
  }

  html[data-1013v-v2b-full-width-toolbar="true"] .tool-btn .tool-icon,
  html[data-1013v-v2b-full-width-toolbar="true"] .tool-btn .icon {
    display: inline-grid;
    place-items: center;
    flex: 0 0 auto;
    width: 16px;
    height: 16px;
    line-height: 0;
  }

  html[data-1013v-v2b-full-width-toolbar="true"] .v2b-tool-svg {
    width: 16px;
    height: 16px;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
    fill: none;
    vector-effect: non-scaling-stroke;
  }

  html[data-1013v-v2b-full-width-toolbar="true"] .v2-tool-group[data-v2-tier="secondary"] .tool-btn,
  html[data-1013v-v2b-full-width-toolbar="true"] .v2-tool-group[data-v2-tier="more"] .tool-btn {
    display: inline-grid;
    place-items: center;
  }

  @media (min-width: 1800px) {
    html[data-1013v-v2b-full-width-toolbar="true"] .canvas-stage {
      padding-inline: clamp(14px, 0.8vw, 24px);
    }
  }
</style>
`;

const V2B_LATE_CSS = `
<style id="style-1013V-V2B-r97b-full-width-late-overrides">
  @media (min-width: 1800px) {
    html[data-1013v-v2b-full-width-toolbar="true"][data-1013r-r21-internal-bound="true"][data-1013l-r36-independent-scroll="true"] body[data-active-view="prepNotebook"] .nb-scene:not(.courseware-expanded-scene) {
      width: 100% !important;
      max-width: none !important;
      grid-template-columns:
        minmax(0, 1fr)
        minmax(360px, var(--v2b-rail)) !important;
      justify-content: stretch !important;
      align-items: start !important;
      gap: var(--v2b-wide-gap) !important;
      padding-inline: 0 !important;
    }

    html[data-1013v-v2b-full-width-toolbar="true"][data-1013r-r21-internal-bound="true"][data-1013l-r36-independent-scroll="true"] body[data-active-view="prepNotebook"] .nb-scene:not(.courseware-expanded-scene) > .nb-binder {
      width: 100% !important;
      max-width: none !important;
      grid-template-columns: var(--v2b-left) var(--v2b-gutter) minmax(0, 1fr) !important;
    }

    html[data-1013v-v2b-full-width-toolbar="true"][data-1013r-r21-internal-bound="true"][data-1013l-r36-independent-scroll="true"] body[data-active-view="prepNotebook"] .nb-scene:not(.courseware-expanded-scene) .nb-gutter {
      min-width: var(--v2b-gutter) !important;
    }

    html[data-1013v-v2b-full-width-toolbar="true"][data-1013r-r21-internal-bound="true"][data-1013l-r36-independent-scroll="true"] body[data-active-view="prepNotebook"] .nb-scene:not(.courseware-expanded-scene) .nb-workspace {
      max-width: none !important;
      width: 100% !important;
      padding-inline: clamp(54px, 3vw, 78px) clamp(54px, 3vw, 78px) !important;
    }

    html[data-1013v-v2b-full-width-toolbar="true"] .courseware-rail.is-light-preview {
      max-width: none !important;
      width: 100% !important;
    }
  }
</style>
`;

const V2B_JS = `
<script id="script-1013V-V2B-r97b-full-width-toolbar-icon-polish">
(function () {
  const SVG = {
    book: '<svg class="v2b-tool-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H7a3 3 0 0 0-3 3V5.5Z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20"/></svg>',
    edit: '<svg class="v2b-tool-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4 11.5-11.5Z"/></svg>',
    route: '<svg class="v2b-tool-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h4a4 4 0 0 0 0-8h-1a4 4 0 0 1 0-8h5"/></svg>',
    layers: '<svg class="v2b-tool-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/></svg>',
    scissors: '<svg class="v2b-tool-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.6 8.6 19 19"/><path d="M8.6 15.4 19 5"/></svg>',
    calendar: '<svg class="v2b-tool-svg" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></svg>',
    flow: '<svg class="v2b-tool-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v6a3 3 0 0 0 3 3h9"/><path d="M18 6v12"/><circle cx="6" cy="3" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="18" cy="18" r="2"/></svg>',
    file: '<svg class="v2b-tool-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Z"/><path d="M14 3v6h6M8 13h8M8 17h6"/></svg>',
    refresh: '<svg class="v2b-tool-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 0 1-13.7 5.7L4 15"/><path d="M4 20v-5h5"/><path d="M4 12A8 8 0 0 1 17.7 6.3L20 9"/><path d="M20 4v5h-5"/></svg>',
    search: '<svg class="v2b-tool-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    wand: '<svg class="v2b-tool-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 4 5 5-11 11H4v-5L15 4Z"/><path d="m13 6 5 5"/><path d="M5 3v4M3 5h4M19 15v4M17 17h4"/></svg>',
    star: '<svg class="v2b-tool-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z"/></svg>',
    archive: '<svg class="v2b-tool-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v4H3z"/><path d="M5 9v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/></svg>'
  };

  const ICON_BY_TOOL = {
    textbook: SVG.book,
    edit: SVG.edit,
    xiaojiao: SVG.route,
    unit: SVG.layers,
    split: SVG.scissors,
    weekly: SVG.calendar,
    flow: SVG.flow,
    worksheet: SVG.file,
    reschedule: SVG.refresh,
    search: SVG.search,
    xiaomei: SVG.wand,
    xiaoping: SVG.star,
    xiaoguan: SVG.archive
  };

  function labelOf(button) {
    return button.getAttribute("data-label") || button.getAttribute("aria-label") || button.getAttribute("title") || "";
  }

  function polishToolIcons() {
    const rail = document.querySelector("#toolRail");
    if (!rail) return;
    rail.querySelectorAll(".tool-btn").forEach((button) => {
      const id = button.getAttribute("data-tool");
      const label = labelOf(button);
      const icon = ICON_BY_TOOL[id];
      if (!icon || button.dataset.v2bIconReady === "true") return;
      button.innerHTML = '<span class="tool-icon v2b-tool-icon">' + icon + '</span><span class="tool-label">' + label + '</span>';
      button.dataset.v2bIconReady = "true";
    });
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function setupV2BGutter() {
    const scene = document.querySelector(".nb-scene");
    const binder = document.querySelector(".nb-binder");
    const panel = document.querySelector(".nb-panel");
    const gutter = binder?.querySelector(".nb-gutter");
    if (!scene || !binder || !panel || !gutter || gutter.dataset.v2bResizable === "true") return;
    gutter.dataset.v2bResizable = "true";
    let pointerId = null;
    const update = (clientX) => {
      const rect = binder.getBoundingClientRect();
      const next = clamp(Math.round(clientX - rect.left), 280, 480);
      scene.style.setProperty("--v2b-left", next + "px");
      scene.style.setProperty("--v2a-left", next + "px");
      try { window.localStorage?.setItem("shiwei_v2b_left_width_px", String(next)); } catch (_) {}
    };
    const stop = () => {
      gutter.dataset.v2bDragging = "false";
      if (pointerId !== null) {
        try { gutter.releasePointerCapture(pointerId); } catch (_) {}
      }
      pointerId = null;
    };
    gutter.addEventListener("pointerdown", (event) => {
      pointerId = event.pointerId;
      gutter.dataset.v2bDragging = "true";
      try { gutter.setPointerCapture(pointerId); } catch (_) {}
      update(event.clientX);
      event.preventDefault();
    });
    gutter.addEventListener("pointermove", (event) => {
      if (pointerId === event.pointerId) update(event.clientX);
    });
    gutter.addEventListener("pointerup", stop);
    gutter.addEventListener("pointercancel", stop);
    gutter.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const current = parseInt(getComputedStyle(scene).getPropertyValue("--v2b-left"), 10) || panel.getBoundingClientRect().width;
      const delta = event.key === "ArrowLeft" ? -16 : 16;
      const next = clamp(current + delta, 280, 480);
      scene.style.setProperty("--v2b-left", next + "px");
      scene.style.setProperty("--v2a-left", next + "px");
      try { window.localStorage?.setItem("shiwei_v2b_left_width_px", String(next)); } catch (_) {}
      event.preventDefault();
    });
  }

  function markV2B() {
    document.documentElement.setAttribute("data-1013v-v2b-full-width-toolbar", "true");
    document.body.setAttribute("data-1013v-v2b-derived-preview", "true");
    polishToolIcons();
    setupV2BGutter();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", markV2B, { once: true });
  else markV2B();
  window.setTimeout(markV2B, 50);
  window.setTimeout(markV2B, 400);
  window.setTimeout(markV2B, 1000);
})();
</script>
`;

function sha256(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").toUpperCase();
}

function main() {
  const source = path.join(ROOT, SOURCE_REL);
  const outDir = path.resolve(__dirname, "..");
  const target = path.join(outDir, TARGET_REL);
  if (!fs.existsSync(source)) throw new Error(`missing V2A source: ${source}`);
  let html = fs.readFileSync(source, "utf8");
  html = html.replace("</head>", `${V2B_CSS}\n</head>`);
  html = html.replace("</body>", `${V2B_LATE_CSS}\n${V2B_JS}\n</body>`);
  html = html.replace("<html", '<html data-1013v-v2b-full-width-toolbar="true"');
  html = html.replace("<body", '<body data-1013v-v2b-derived-preview="true"');
  fs.writeFileSync(target, html, "utf8");
  const result = {
    stage: "1013V_V2B_R97B_FULL_WIDTH_TOOLBAR_ICON_POLISH",
    source: SOURCE_REL,
    target: path.relative(ROOT, target).replace(/\\\\/g, "/"),
    source_v2a_modified: false,
    source_r97b_modified: false,
    derived_preview_created: true,
    feedback_addressed: [
      "2K workbench should expand across the render layer instead of staying centered",
      "primary toolbar buttons should stay on one line",
      "toolbar icons should move toward an external line-icon-library language without CDN dependency"
    ],
    icon_language: "Lucide/Tabler-style inline SVG mapping",
    formal_apply: "NOT_READY",
    source_sha256: sha256(source),
    target_sha256: sha256(target),
    bytes: fs.statSync(target).size
  };
  fs.writeFileSync(path.join(outDir, "r97b_v2b_full_width_polish_build_result.json"), JSON.stringify(result, null, 2), "utf8");
  console.log(JSON.stringify(result, null, 2));
}

main();
