#!/usr/bin/env python3
"""Convert the maquette guide (02_supervision_view5.htm) into a static TS module.

Emits frontend/src/components/monitoring/helpGuideContent.ts with one cleaned
HTML string per help section (Tailwind stripped, semantic classes applied,
SQL blocks converted to the copy-button pattern).
"""
from __future__ import annotations

import html as htmllib
import json
import re

MAQ = "/tmp/opencode/maquette_aide_seg.html"
OUT_TS = "frontend/src/components/monitoring/helpGuideContent.ts"

SECTION_IDS = [
    "glossary", "what", "why", "architecture", "best_practices", "commands",
    "strategies", "emergency", "decision_tree", "sql_verification",
    "checklist", "faq",
]

SQL_WRAPPER = re.compile(
    r'<div class="relative group mb-3">\s*'
    r'(?:<h5[^>]*>(?P<title>.*?)</h5>\s*)?'
    r'<div class="relative">\s*<pre[^>]*>(?P<pre>.*?)</pre>\s*'
    r'(?:<button[^>]*>.*?</button>\s*)?'
    r'</div>'                                   # close .relative
    r'(?:\s*<p\b[^>]*>.*?</p>)*'                # trailing note (e.g. Conseil SGA)
    r'\s*</div>',                               # close wrapper
    re.S,
)
LIGHT_PRE = re.compile(r'<pre[^>]*>(?P<pre>.*?)</pre>', re.S)
GLOSSARY_GRID = re.compile(
    r'<div class="grid md:grid-cols-2 gap-4">(?P<inner>.*?)</div>\s*</div>',
    re.S,
)
GLOSSARY_CARD = re.compile(
    r'<div class="p-3 bg-white rounded-lg border border-indigo-200[^"]*">'
    r'<p class="font-bold[^"]*">(?P<term>.*?)</p>'
    r'<p class="text-xs[^"]*">(?P<def>.*?)</p></div>',
    re.S,
)
INFO_CARD = re.compile(
    r'<div class="p-4 bg-(?P<color>[a-z]+)-50 rounded-lg border border-(?P=color)-200">'
    r'<h5 class="[^"]*">(?P<title>[^<]*)</h5>'
    r'<p class="[^"]*">(?P<desc>.*?)</p>(?P<mid>.*?)</div>',
    re.S,
)
BP_ITEM = re.compile(
    r'<li class="flex items-start gap-3 p-4 bg-white rounded-lg border-2 border-green-200">'
    r'<div class="[^"]*bg-green-600[^"]*">(?P<num>\d+)</div>'
    r'<div><strong[^>]*>(?P<title>.*?)</strong><p[^>]*>(?P<desc>.*?)</p></div></li>',
    re.S,
)
FAQ_CARD = re.compile(
    r'<div class="p-4 bg-white rounded-lg border border-amber-200[^"]*">'
    r'<div class="flex items-start gap-3">'
    r'<div class="[^"]*bg-amber-500[^"]*">(?P<num>\d+)</div>'
    r'<div><p class="font-semibold[^"]*">(?P<q>.*?)</p>'
    r'<p class="text-sm[^"]*">(?P<a>.*?)</p></div></div></div>',
    re.S,
)
CHECK_HEAD = re.compile(
    r'<h4[^>]*text-(?P<color>[a-z]+)-800[^>]*>(?P<h4>.*?)</h4>', re.S
)
CHECK_SUB = re.compile(r'<p class="text-xs[^"]*italic">(?P<sub>.*?)</p>', re.S)
CHECK_ROW = re.compile(
    r'<div class="flex items-start gap-3 p-2 bg-[a-z]+-50 rounded-lg">'
    r'<div class="[^"]*">(?P<num>\d+)</div>'
    r'<p class="text-sm[^"]*">(?P<text>.*?)</p></div>',
    re.S,
)
H4 = re.compile(r'<h4 class="([^"]*)">(.*?)</h4>', re.S)
H5 = re.compile(r'<h5 class="([^"]*)">(.*?)</h5>', re.S)
ITALIC_P = re.compile(r'<p class="[^"]*italic[^"]*">(.*?)</p>', re.S)
P = re.compile(r'<p class="([^"]*)">(.*?)</p>', re.S)
STRONG = re.compile(r'<strong class="([^"]*)">(.*?)</strong>', re.S)
UL = re.compile(r'<ul class="([^"]*)">', re.S)
CFG_OPEN = re.compile(
    r'<div class="p-4 bg-([a-z]+)-50 rounded-lg border-2 border-[a-z]+-\d00">'
)

# Classes emitted by this converter — the generic remaps must never rewrite them.
OUR_CLASSES = {
    "gh4", "gh5", "gp", "note", "glist", "gstrong", "sql-block", "sql-title",
    "sql-copy", "sql-h5", "sql-pre-wrap", "gpre-wrap", "glossary-grid",
    "gterm-card", "gterm-t", "gterm-d", "ginfo", "gbp-item", "gbp-num",
    "gbp-t", "gbp-list", "faq-item", "faq-num", "faq-body", "faq-q",
    "gcheck-grp", "gcheck-rows", "gcheck-row", "gcheck-num", "gcheck-tips",
    "gcard", "strong",
    # spacing utilities kept from tailwind wrappers
    "sy1", "sy2", "sy3", "sy4", "sy6",
    "mb1", "mb2", "mb3", "mb4", "mt1", "mt2", "mt3", "mt4",
}

# Surviving tailwind spacing tokens → our utility classes.
SPACING_MAP = {
    "mb-1": "mb1", "mb-2": "mb2", "mb-3": "mb3", "mb-4": "mb4",
    "mt-1": "mt1", "mt-2": "mt2", "mt-3": "mt3", "mt-4": "mt4",
}
CHECK_ICONS = {"blue": "pi-clock", "orange": "pi-wave-pulse", "purple": "pi-chart-line", "emerald": "pi-star"}


def is_our_class(value: str) -> bool:
    return bool(value) and value.split()[0] in OUR_CLASSES


def color_suffix(value: str) -> str:
    """Map a tailwind text-{color}-800 class to our c-{color} helper."""
    m = re.search(r"text-([a-z]+)-800", value)
    return f" c-{m.group(1)}" if m else ""


def strip_tags(text: str) -> str:
    return htmllib.unescape(re.sub(r"<[^>]+>", "", text))


def pre_text(text: str) -> str:
    # Syntax spans carry no whitespace between tokens; spaces live in their own
    # spans, so plain tag removal yields the original SQL text.
    return htmllib.unescape(re.sub(r"<[^>]+>", "", text)).strip("\n")


def extract_div(text: str, open_end: int) -> tuple[str, int]:
    """Return inner content of the div whose opening tag ends at open_end."""
    depth = 1
    for m in re.finditer(r"<(/?)div\b[^>]*>", text[open_end:]):
        depth += -1 if m.group(1) else 1
        if depth == 0:
            return text[open_end:open_end + m.start()], open_end + m.end()
    return text[open_end:], len(text)


def sql_block(title: str | None, pre: str, copy: bool = True) -> str:
    """Light h5 title above a dark pre with a floating copy button.

    Mirrors the maquette: the title is plain text (not a dark bar) and the
    copy button floats at the top-right of the code block. ASCII diagrams
    (copy=False) keep the pre alone.
    """
    body = pre_text(pre)
    title_html = htmllib.unescape(re.sub(r"<[^>]+>", "", title)).strip() if title else ""
    title_el = f'<h5 class="sql-h5">{title_html}</h5>' if title_html else ""
    copy_btn = (
        '<button type="button" class="sql-copy" aria-label="Copier le SQL" '
        'title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button>'
    ) if copy else ""
    # button first so delegation (parentElement.nextElementSibling) finds the pre
    inner = f"{copy_btn}<pre>{htmllib.escape(body)}</pre>"
    return f'<div class="sql-block">{title_el}<div class="sql-pre-wrap">{inner}</div></div>'


def convert_section(body: str, sid: str) -> str:
    # 1. drop svg icons
    content = re.sub(r"<svg.*?</svg>", "", body, flags=re.S)

    # 2. SQL wrappers (dark pre, with or without h5 title)
    def repl_sql(m: re.Match) -> str:
        return sql_block(m.group("title"), m.group("pre"))
    content = SQL_WRAPPER.sub(repl_sql, content)

    # 3. remaining standalone light pre (architecture, decision_tree) — match
    # only the original bg-gray-50 style so step 2 output is never re-wrapped
    content = re.sub(
        r'<pre class="[^"]*bg-gray-50[^"]*">(.*?)</pre>',
        lambda m: f'<div class="gpre-wrap">{sql_block(None, m.group(1), copy=False)}</div>',
        content,
        flags=re.S,
    )

    # 4. glossary grid — depth-based extraction (lazy regex truncated card 12)
    grid_open = '<div class="grid md:grid-cols-2 gap-4">'
    idx = content.find(grid_open)
    if idx >= 0:
        open_end = content.index(">", idx) + 1
        grid_inner, grid_end = extract_div(content, open_end)
        items = "".join(
            f'<div class="gterm-card"><p class="gterm-t">{t}</p><p class="gterm-d">{d}</p></div>'
            for t, d in GLOSSARY_CARD.findall(grid_inner)
        )
        content = content[:idx] + f'<div class="glossary-grid">{items}</div>' + content[grid_end:]

    # 5. info cards (what / why) — may carry an extra <ul> after the paragraph
    def repl_info(m: re.Match) -> str:
        return (
            f'<div class="ginfo {m.group("color")}">'
            f'<h5 class="gh5">{m.group("title").strip()}</h5>'
            f'<p class="gp">{m.group("desc")}</p>{m.group("mid")}</div>'
        )
    content = INFO_CARD.sub(repl_info, content)

    # 6. best-practice items
    def repl_bp(m: re.Match) -> str:
        return (
            f'<li class="gbp-item"><span class="gbp-num">{m.group("num")}</span>'
            f'<div><strong class="gbp-t">{m.group("title")}</strong>'
            f'<p class="gp">{m.group("desc")}</p></div></li>'
        )
    content = BP_ITEM.sub(repl_bp, content)

    # 7. faq cards
    def repl_faq(m: re.Match) -> str:
        return (
            f'<div class="faq-item"><span class="faq-num">{m.group("num")}</span>'
            f'<div class="faq-body"><p class="faq-q">{m.group("q")}</p>'
            f'<p class="gp">{m.group("a")}</p></div></div>'
        )
    content = FAQ_CARD.sub(repl_faq, content)

    # 8. checklist groups — region-based (rows contain nested divs);
    # only for the checklist section (commands uses text-*-800 h4 too)
    def convert_checklist(text: str) -> str:
        heads = list(CHECK_HEAD.finditer(text))
        if not heads:
            return text
        out = text[: heads[0].start()]
        for idx, h in enumerate(heads):
            start = h.end()
            end = heads[idx + 1].start() if idx + 1 < len(heads) else len(text)
            region = text[start:end]
            row_pairs = CHECK_ROW.findall(region)
            head = strip_tags(h.group("h4"))
            icon = CHECK_ICONS.get(h.group("color"), "")
            head_prefix = f'<i class="pi {icon}" aria-hidden="true"></i>' if icon else ""
            head_html = f'<h4 class="gh4 c-{h.group("color")}">{head_prefix}{head}</h4>'
            if not row_pairs:
                # e.g. "Conseils de Pro" is a <ul> of tips — keep it for the
                # generic list conversion instead of dropping the content.
                out += head_html + f'<div class="gcheck-tips">{region}</div>'
                continue
            sub_m = CHECK_SUB.search(region)
            sub = f'<p class="gp note">{sub_m.group("sub")}</p>' if sub_m else ""
            rows = ""
            for num, row_text in row_pairs:
                rows += (
                    f'<div class="gcheck-row {h.group("color")}">'
                    f'<span class="gcheck-num">{num}</span>'
                    f'<p class="gp">{row_text}</p></div>'
                )
            out += (
                f'<div class="gcheck-grp">{head_html}{sub}'
                f'<div class="gcheck-rows">{rows}</div></div>'
            )
        return out
    if sid == "checklist":
        content = convert_checklist(content)

    # 9. strategy/emergency colored cards — rename opening tag only
    content = CFG_OPEN.sub(lambda m: f'<div class="gcard {m.group(1)}">', content)

    # 10. generic element remap (do AFTER specific handlers); never rewrite
    # classes this converter already emitted
    def repl_h4(m: re.Match) -> str:
        if is_our_class(m.group(1)):
            return m.group(0)
        return f'<h4 class="gh4{color_suffix(m.group(1))}">{m.group(2)}</h4>'

    def repl_h5(m: re.Match) -> str:
        if is_our_class(m.group(1)):
            return m.group(0)
        return f'<h5 class="gh5{color_suffix(m.group(1))}">{m.group(2)}</h5>'

    def repl_p(m: re.Match) -> str:
        if is_our_class(m.group(1)):
            return m.group(0)
        strong = " strong" if ("font-semibold" in m.group(1) or "font-bold" in m.group(1)) else ""
        return f'<p class="gp{strong}{color_suffix(m.group(1))}">{m.group(2)}</p>'

    content = H4.sub(repl_h4, content)
    content = ITALIC_P.sub(lambda m: f'<p class="gp note">{m.group(1)}</p>', content)
    content = H5.sub(repl_h5, content)
    content = STRONG.sub(
        lambda m: m.group(0) if is_our_class(m.group(1)) else f'<strong class="gstrong">{m.group(2)}</strong>',
        content,
    )
    content = P.sub(repl_p, content)
    content = UL.sub(
        lambda m: m.group(0) if is_our_class(m.group(1)) else '<ul class="glist">',
        content,
    )

    # 10b. best-practices list: no bullet padding around the numbered cards
    if sid == "best_practices":
        content = content.replace('<ul class="glist">', '<ul class="gbp-list">', 1)

    # 11. strip tailwind classes, keep only our semantic classes
    def strip_cls(m: re.Match) -> str:
        tokens = m.group(1).split()
        if not tokens:
            return ""
        if tokens[0] in OUR_CLASSES:
            # keep the whole value (color/tone suffixes: "ginfo blue", "gp note")
            return f' class="{" ".join(tokens)}"'
        out: list[str] = []
        for token in tokens:
            if token.startswith("space-y-"):
                out.append(f"sy{token.split('-')[-1]}")
            elif token in SPACING_MAP:
                out.append(SPACING_MAP[token])
        out += [t for t in tokens if t == "pi" or t.startswith("pi-")]
        if out:
            return f' class="{" ".join(dict.fromkeys(out))}"'
        return ""

    content = re.sub(r'\s+class="([^"]*)"', strip_cls, content)
    # unwrap now-classless pure layout divs? keep them (harmless block flow)
    # tidy whitespace
    content = re.sub(r"\n{3,}", "\n\n", content)
    return content.strip()


def main() -> None:
    seg = open(MAQ, encoding="utf-8").read()
    parts = re.split(r'id="(help-section-[a-z_]+)"', seg)
    raw = {parts[k]: parts[k + 1] for k in range(1, len(parts), 2)}

    converted: dict[str, str] = {}
    for sid in SECTION_IDS:
        body_raw = raw[f"help-section-{sid}"]
        # body = content of the div after the clickable header
        m = re.search(r'<div class="p-4 pt-4[^"]*">', body_raw)
        if not m:
            raise SystemExit(f"no body div for {sid}")
        inner, _ = extract_div(body_raw, m.end())
        converted[sid] = convert_section(inner, sid)

    # verification counts
    joined = "\n".join(converted.values())
    counts = {
        "sql-block": len(re.findall(r'class="sql-block"', joined)),
        "gpre-wrap": len(re.findall(r'class="gpre-wrap"', joined)),
        "gterm-card": len(re.findall(r'class="gterm-card"', joined)),
        "faq-item": len(re.findall(r'class="faq-item"', joined)),
        "gcheck-row": len(re.findall(r'class="gcheck-row', joined)),
        "gbp-item": len(re.findall(r'class="gbp-item"', joined)),
        "ginfo": len(re.findall(r'class="ginfo', joined)),
        "gh4": len(re.findall(r'class="gh4"', joined)),
        "gh5": len(re.findall(r'class="gh5"', joined)),
        "gcard": len(re.findall(r'class="gcard', joined)),
        "leftover-svg": len(re.findall(r"<svg", joined)),
        "leftover-tailwind": len(re.findall(r'class="(?:flex|grid|text-sm|p-4|bg-)', joined)),
        "chars": len(joined),
    }
    print("counts:", json.dumps(counts, indent=2))

    # emit TS module (template literals; escape backticks / ${ )
    def tpl(s: str) -> str:
        return s.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${")

    lines = [
        "// Static help-guide content ported 1:1 from UI_maquette/02_supervision_view5.htm.",
        "// Trusted repository content only (no user input) — rendered via v-html.",
        "// GENERATED FILE — regenerate with tools/convert_aide_maquette.py if the maquette changes.",
        "",
        "export const HELP_SECTION_HTML: Record<string, string> = {",
    ]
    for sid in SECTION_IDS:
        lines.append(f"  {sid}: `{tpl(converted[sid])}`,")
    lines.append("}")
    lines.append("")
    open(OUT_TS, "w", encoding="utf-8").write("\n".join(lines))
    print(f"wrote {OUT_TS} ({sum(len(v) for v in converted.values())} chars of content)")


if __name__ == "__main__":
    main()
