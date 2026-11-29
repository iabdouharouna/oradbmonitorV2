#!/usr/bin/env python3
"""Port the Deynao help guides (12 sections each) into helpGuideContent.ts.

For each (domain, maquette): split on id="help-section-*", convert each section
with tools/convert_aide_maquette.convert_section, extract section metadata
(num/title/level) from the section h3, then patch helpGuideContent.ts:
  - append `domain: { sid: \`html\`, ... }` entries to HELP_GUIDE_HTML
  - emit/export HELP_META (num/title/level per domain)

Existing entries (performance, capacity) are preserved. Re-runnable: an existing
domain entry is replaced in place.
"""
from __future__ import annotations

import re
import sys

sys.path.insert(0, "tools")
import convert_aide_maquette as conv  # noqa: E402

OUT_TS = "frontend/src/components/monitoring/helpGuideContent.ts"

GUIDES: list[tuple[str, str]] = [
    ("processes", "UI_maquette/04_supervision_view4.htm"),
    ("logging", "UI_maquette/05_supervision_view5.htm"),
    ("waits", "UI_maquette/06_supervision_view5.htm"),
    ("locks", "UI_maquette/07_supervision_view5.htm"),
    ("jobs", "UI_maquette/08_supervision_view5.htm"),
    ("files", "UI_maquette/09_supervision_view4.htm"),
    ("backups", "UI_maquette/11_supervision_view6.htm"),
    ("oracle_alerts", "UI_maquette/12_supervision_view5.htm"),
    ("security", "UI_maquette/13_supervision_view5.htm"),
    ("licences", "UI_maquette/14_supervision_view5.htm"),
    ("recommendations", "UI_maquette/15_supervision_view3.htm"),
]

# Deynao's per-section color/icon grid (same as the performance guide), plus
# variants used by the alerts/recommendations guides.
SID_STYLE: dict[str, tuple[str, str]] = {
    "glossary": ("indigo", "pi-book"),
    "what": ("blue", "pi-info-circle"),
    "why": ("red", "pi-shield"),
    "architecture": ("blue", "pi-server"),
    "best_practices": ("green", "pi-star"),
    "commands": ("purple", "pi-bolt"),
    "strategies": ("teal", "pi-chart-bar"),
    "emergency": ("red", "pi-exclamation-triangle"),
    "urgencies": ("red", "pi-exclamation-triangle"),
    "incident": ("red", "pi-exclamation-triangle"),
    "decision_tree": ("green", "pi-sitemap"),
    "sql_verification": ("blue", "pi-search"),
    "verify": ("blue", "pi-search"),
    "investigate": ("purple", "pi-search"),
    "coverage": ("blue", "pi-check-circle"),
    "checklist": ("emerald", "pi-clipboard"),
    "faq": ("amber", "pi-question-circle"),
}


def tpl(s: str) -> str:
    return s.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${")


def convert_maquette(path: str) -> tuple[dict[str, str], list[dict[str, object]]]:
    seg = open(path, encoding="utf-8").read()
    parts = re.split(r'id="(help-section-[a-z_]+)"', seg)
    raw = {parts[k]: parts[k + 1] for k in range(1, len(parts), 2)}
    sections: dict[str, str] = {}
    meta: list[dict[str, object]] = []
    for key in parts[1::2]:
        sid = key.replace("help-section-", "")
        body_raw = raw[key]
        m = re.search(r'<div class="p-4 pt-4[^"]*">', body_raw)
        if not m:
            print(f"  !! no body div for {sid}")
            continue
        inner, _ = conv.extract_div(body_raw, m.end())
        sections[sid] = conv.convert_section(inner, sid)
        # metadata: h3 inside the section header — "NTitleLevel"
        hm = re.search(r"<h3[^>]*>(.*?)</h3>", body_raw[:3000], re.S)
        title, level = sid, "Débutant"
        if hm:
            txt = re.sub(r"<[^>]+>", "", hm.group(1))
            txt = html_unescape(txt).strip()
            lm = re.search(r"(Débutant|Intermédiaire|Expert)\s*$", txt)
            if lm:
                level = lm.group(1)
                txt = txt[: lm.start()].strip()
            nm = re.match(r"(\d+)\s*(.*)", txt)
            if nm:
                txt = nm.group(2).strip() or txt
            title = txt
        color, icon = SID_STYLE.get(sid, ("blue", "pi-info-circle"))
        meta.append({"id": sid, "title": title, "level": level, "color": color, "icon": icon})
    return sections, meta


def html_unescape(s: str) -> str:
    import html as h
    return h.unescape(s)


def main() -> None:
    src = open(OUT_TS, encoding="utf-8").read()

    guides: dict[str, dict[str, str]] = {}
    metas: dict[str, list[dict[str, object]]] = {}
    for domain, path in GUIDES:
        print(f"porting {domain} ← {path}")
        sections, meta = convert_maquette(path)
        guides[domain] = sections
        metas[domain] = meta
        joined = "\n".join(sections.values())
        print(f"  {len(sections)} sections, {len(joined)} chars, "
              f"leftover-svg={len(re.findall('<svg', joined))}")

    # --- patch HELP_GUIDE_HTML: insert/replace entries before its closing brace
    start = src.index("export const HELP_GUIDE_HTML")
    open_brace = src.index("{", start)
    # find matching close at column0 "}"
    close = src.index("\n}", open_brace)
    body = src[open_brace + 1 : close]
    for domain, sections in guides.items():
        entry = f"\n  {domain}: {{\n"
        for sid, html in sections.items():
            entry += f"    {sid}: `{tpl(html)}`,\n"
        entry += "  },"
        pat = re.compile(rf"\n  {domain}: \{{.*?\n  \}},", re.S)
        if pat.search(body):
            body = pat.sub(entry, body, count=1)
            print(f"  replaced existing HELP_GUIDE_HTML.{domain}")
        else:
            body = body.rstrip() + entry + "\n"
            print(f"  added HELP_GUIDE_HTML.{domain}")
    src = src[: open_brace + 1] + body + src[close:]

    # --- emit HELP_META before HELP_GUIDE_HTML (id/title/level only; color/icon
    # live in SupervisionHelpGuide's SID_STYLE to keep this file data-only)
    meta_lines = ["export const HELP_META: Record<string, Array<{ id: string; title: string; level: string }>> = {"]
    # include performance + capacity metadata (existing guides) via a stable copy:
    for domain, items in metas.items():
        meta_lines.append(f"  {domain}: [")
        for it in items:
            meta_lines.append(
                f"    {{ id: '{it['id']}', title: {json_str(str(it['title']))}, level: '{it['level']}' }},"
            )
        meta_lines.append("  ],")
    meta_lines.append("}\n\n")
    meta_block = "\n".join(meta_lines)
    if "export const HELP_META" in src:
        m0 = src.index("export const HELP_META")
        m1 = src.index("\n}\n", m0) + 3
        src = src[:m0] + meta_block + src[m1:]
    else:
        idx = src.index("export const HELP_GUIDE_HTML")
        src = src[:idx] + meta_block + src[idx:]

    # header comment update
    src = src.replace(
        "// Static help-guide content ported 1:1 from UI_maquette/02_supervision_view5.htm.",
        "// Static help-guide content ported 1:1 from the UI_maquette/*_supervision_view5.htm\n"
        "// (and04_view4/09_view4/11_view6/15_view3) guides — see tools/port_aide_guides.py.",
        1,
    )
    open(OUT_TS, "w", encoding="utf-8").write(src)
    print(f"wrote {OUT_TS} ({len(src)} chars)")


def json_str(s: str) -> str:
    return "'" + s.replace("\\", "\\\\").replace("'", "\\'") + "'"


if __name__ == "__main__":
    main()
