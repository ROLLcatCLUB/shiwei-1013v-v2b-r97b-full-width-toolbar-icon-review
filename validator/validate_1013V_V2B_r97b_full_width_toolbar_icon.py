from __future__ import annotations

import argparse
import json
from pathlib import Path


STAGE = "1013V_VISUAL_SYSTEM_POLISH_LINE"
PHASE = "V2B_R97B_FULL_WIDTH_TOOLBAR_ICON_POLISH"
BUILD_STAGE = "1013V_V2B_R97B_FULL_WIDTH_TOOLBAR_ICON_POLISH"

REQUIRED_FILES = [
    "README.md",
    "v2b_full_width_toolbar_icon_change_log.md",
    "r97b_v2b_full_width_polish_preview.html",
    "r97b_v2b_full_width_polish_build_result.json",
    "screenshot_manifest.json",
    "visual_smoke_result.json",
    "screenshots/before_v2_2560.png",
    "screenshots/after_v2b_1366.png",
    "screenshots/after_v2b_1600.png",
    "screenshots/after_v2b_1920.png",
    "screenshots/after_v2b_2560.png",
    "tools/build_r97b_v2b_full_width_preview.cjs",
    "tools/capture_r97b_v2b_visual_smoke.cjs",
]

REQUIRED_CASES = {
    "before_v2_2560": (2560, 1440, False),
    "after_v2b_1366": (1366, 768, True),
    "after_v2b_1600": (1600, 1000, True),
    "after_v2b_1920": (1920, 1080, True),
    "after_v2b_2560": (2560, 1440, True),
}

REQUIRED_RENDER_SLOTS = {
    "app_topbar",
    "render_stage",
    "active_render_layer",
    "left_unit_tree",
    "lesson_body",
    "teaching_process",
    "right_rail",
    "bottom_xiaojiao",
}


def read_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def fail(errors: list[str], message: str) -> None:
    errors.append(message)


def num(value: object, default: float = 0) -> float:
    return value if isinstance(value, (int, float)) else default


def validate_base_case(case: dict, errors: list[str]) -> None:
    case_id = case.get("id", "")
    dom = case.get("dom_metrics") or {}
    size = case.get("screenshot_dimensions") or {}
    expected = REQUIRED_CASES.get(case_id)
    if expected and (size.get("width"), size.get("height")) != expected[:2]:
        fail(errors, f"{case_id} screenshot dimensions mismatch: {size}")
    if case.get("pass") is not True:
        fail(errors, f"screenshot case failed: {case_id}")
    if case.get("screenshot_bytes", 0) < 25000:
        fail(errors, f"screenshot too small: {case_id}")
    if dom.get("current_shell") != "R97B":
        fail(errors, f"{case_id} current shell mismatch: {dom.get('current_shell')}")
    if dom.get("r220b_shell_binding") != "true":
        fail(errors, f"{case_id} missing R220B shell binding")
    if dom.get("has_ownership_map") is not True:
        fail(errors, f"{case_id} missing ownership map")
    if dom.get("has_resolve_shell_layer") is not True or dom.get("has_resolve_render_slot") is not True:
        fail(errors, f"{case_id} missing shell/render slot resolver")
    for slot in REQUIRED_RENDER_SLOTS:
        if ((dom.get("render_slots") or {}).get(slot) or {}).get("found") is not True:
            fail(errors, f"{case_id} missing render slot: {slot}")
    if dom.get("forbidden_visible_terms"):
        fail(errors, f"{case_id} leaked forbidden teacher-visible terms: {dom.get('forbidden_visible_terms')}")


def validate_before_case(case: dict, errors: list[str]) -> None:
    dom = case.get("dom_metrics") or {}
    layout = dom.get("layout") or {}
    toolbar = dom.get("v2b_toolbar") or {}
    if dom.get("derived_v2b_polish") is not False or dom.get("v2b_derived_preview") is not False:
        fail(errors, "before_v2_2560 must remain a V2-only comparison screenshot")
    if num((layout.get("lesson_workspace") or {}).get("width")) > 760:
        fail(errors, "before_v2_2560 no longer demonstrates the fixed-width V2 workspace")
    if num(layout.get("internal_green_remainder_px")) < 300:
        fail(errors, "before_v2_2560 no longer demonstrates the 2K green void")
    if toolbar.get("primary_all_single_line") is not False:
        fail(errors, "before_v2_2560 should not expose V2B toolbar evidence")


def validate_v2b_case(case: dict, errors: list[str]) -> None:
    case_id = case.get("id", "")
    dom = case.get("dom_metrics") or {}
    layout = dom.get("layout") or {}
    interactions = dom.get("v2a_interactions") or {}
    toolbar = dom.get("v2b_toolbar") or {}
    viewport = case.get("viewport") or {}
    width = int(viewport.get("width") or 0)

    if dom.get("derived_v2_polish") is not True or dom.get("v2_derived_preview") is not True:
        fail(errors, f"{case_id} lost V2 baseline markers")
    if dom.get("derived_v2a_polish") is not True or dom.get("v2a_derived_preview") is not True:
        fail(errors, f"{case_id} lost V2A baseline markers")
    if dom.get("derived_v2b_polish") is not True or dom.get("v2b_derived_preview") is not True:
        fail(errors, f"{case_id} missing V2B derived markers")
    for key in (
        "tool_rail_overflows_x",
        "right_rail_overflows_x",
        "bottom_xiaojiao_overlaps_lesson_header",
        "bottom_xiaojiao_overlaps_hero_actions",
    ):
        if layout.get(key) is not False:
            fail(errors, f"{case_id} layout check failed: {key}")
    if interactions.get("gutter_resizable") is not True:
        fail(errors, f"{case_id} gutter is not marked resizable")
    if interactions.get("gutter_role") != "separator":
        fail(errors, f"{case_id} gutter role mismatch")
    if interactions.get("gutter_tabindex") != "0":
        fail(errors, f"{case_id} gutter is not keyboard focusable")
    if toolbar.get("primary_all_single_line") is not True:
        fail(errors, f"{case_id} primary toolbar buttons are still wrapping")
    if toolbar.get("primary_all_svg_icons") is not True:
        fail(errors, f"{case_id} primary toolbar icons are not SVG icons")
    if toolbar.get("full_width_scene") is not True:
        fail(errors, f"{case_id} scene is not marked full width")
    if toolbar.get("binder_starts_left") is not True:
        fail(errors, f"{case_id} binder does not start near the left edge")
    if toolbar.get("rail_reaches_right") is not True:
        fail(errors, f"{case_id} right rail does not reach the wide viewport edge")

    if width >= 1800:
        workspace_width = num((layout.get("lesson_workspace") or {}).get("width"))
        green_remainder = num(layout.get("internal_green_remainder_px"))
        gutter_width = num((layout.get("gutter") or {}).get("width"))
        if workspace_width < (1450 if width >= 2400 else 980):
            fail(errors, f"{case_id} workspace width is still too narrow: {workspace_width}")
        if green_remainder > 32:
            fail(errors, f"{case_id} internal green remainder too large: {green_remainder}")
        if gutter_width < 28:
            fail(errors, f"{case_id} gutter does not expose a draggable hit area: {gutter_width}")
        if interactions.get("keyboard_resize_changed") is not True:
            fail(errors, f"{case_id} keyboard resize evidence missing")


def validate(root: Path) -> dict:
    audit_dir = root / "outputs" / STAGE / PHASE
    errors: list[str] = []
    warnings: list[str] = []

    if not audit_dir.exists():
        fail(errors, f"missing V2B audit dir: {audit_dir}")
        return {"ok": False, "errors": errors, "warnings": warnings}

    for rel in REQUIRED_FILES:
        target = audit_dir / rel
        if not target.exists():
            fail(errors, f"missing required file: {rel}")
        elif target.is_file() and target.stat().st_size == 0:
            fail(errors, f"empty required file: {rel}")

    build_path = audit_dir / "r97b_v2b_full_width_polish_build_result.json"
    if build_path.exists():
        build = read_json(build_path)
        if build.get("stage") != BUILD_STAGE:
            fail(errors, "build result stage mismatch")
        if not str(build.get("source", "")).endswith("r97b_v2a_polish_preview.html"):
            fail(errors, "V2B build source must be the V2A derived preview")
        if build.get("source_v2a_modified") is not False:
            fail(errors, "source V2A preview must not be marked modified")
        if build.get("source_r97b_modified") is not False:
            fail(errors, "source R97B must not be marked modified")
        if build.get("derived_preview_created") is not True:
            fail(errors, "derived V2B preview was not created")
        if build.get("formal_apply") != "NOT_READY":
            fail(errors, "formal_apply must be NOT_READY")
        if len(str(build.get("source_sha256", ""))) != 64 or len(str(build.get("target_sha256", ""))) != 64:
            fail(errors, "build result missing source/target SHA256")

    manifest_path = audit_dir / "screenshot_manifest.json"
    if manifest_path.exists():
        manifest = read_json(manifest_path)
        if manifest.get("stage") != STAGE or manifest.get("phase") != PHASE:
            fail(errors, "screenshot manifest stage/phase mismatch")
        if manifest.get("current_visual_baseline") != "R97B":
            fail(errors, "current_visual_baseline must be R97B")
        if manifest.get("formal_apply") != "NOT_READY":
            fail(errors, "manifest formal_apply must be NOT_READY")
        if manifest.get("source_v2a_modified") is not False or manifest.get("source_r97b_modified") is not False:
            fail(errors, "source modified flags must be false")
        if manifest.get("pass") is not True:
            fail(errors, "screenshot manifest did not pass")
        cases = {case.get("id"): case for case in manifest.get("cases", [])}
        for case_id in REQUIRED_CASES:
            if case_id not in cases:
                fail(errors, f"missing screenshot case: {case_id}")
        for case_id, case in cases.items():
            validate_base_case(case, errors)
            if case_id == "before_v2_2560":
                validate_before_case(case, errors)
            elif case_id.startswith("after_v2b_"):
                validate_v2b_case(case, errors)

    smoke_path = audit_dir / "visual_smoke_result.json"
    if smoke_path.exists():
        smoke = read_json(smoke_path)
        if smoke.get("stage") != STAGE or smoke.get("phase") != PHASE:
            fail(errors, "visual smoke stage/phase mismatch")
        if smoke.get("visual_smoke_completed") is not True:
            fail(errors, "visual smoke did not complete")
        if smoke.get("case_count") != len(REQUIRED_CASES):
            fail(errors, f"expected {len(REQUIRED_CASES)} screenshot cases, got {smoke.get('case_count')}")
        if smoke.get("fail_count") != 0:
            fail(errors, f"expected fail_count 0, got {smoke.get('fail_count')}")

    return {
        "stage": STAGE,
        "phase": PHASE,
        "ok": not errors,
        "errors": errors,
        "warnings": warnings,
        "audit_dir": str(audit_dir),
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", default=".", help="repo root")
    args = parser.parse_args()
    root = Path(args.root).resolve()
    result = validate(root)
    out = root / "outputs" / STAGE / PHASE / "validator_result.json"
    out.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
