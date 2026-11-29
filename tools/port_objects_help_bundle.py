#!/usr/bin/env python3
"""Extract the Objects help guide from the Deynao bundle (compiled React JSX).

The Objets page has no UI_maquette help file — its guide lives only inside
index-DtNPSR5Q.js as compiled JSX (FR branch of rt ? "…" : "…").

For each of the12 help-section-* ids of the objects guide:
  1. locate the id, back up to the enclosing e.jsx/e.jsxs call
  2. parse the JSX call tree recursively into HTML
     - className → class, strings → text (JSON-decoded)
     - rt?"FR":"EN" → FR branch, n(key, fb) → fb fallback
     - .map over array literals → known list motifs (checklist rows, li items)
     - icon components without children → dropped; with children → div
  3. emit HELP_GUIDE_HTML.objects + HELP_META.objects
"""
from __future__ import annotations

import json
import re

BUNDLE = "../Deynao-Portable-1.0.3/app/frontend/dist/assets/index-DtNPSR5Q.js"
OUT_TS = "frontend/src/components/monitoring/helpGuideContent.ts"

ICON_DROP = {"mt", "dt", "ya", "ba", "mr", "si", "ln", "sl", "pi", "po"}
WRAPPER_HINT = {"Vs", "Gs", "Bs", "Qs", "Ws", "Zs", "Ys", "Xs"}




def _find_top(expr: str, op: str) -> int:
    """Index of `op` at paren/bracket depth0 outside strings, or None."""
    depth = 0
    i = 0
    while i < len(expr):
        c = expr[i]
        if c in "\"'`":
            q = c
            i += 1
            while i < len(expr):
                if expr[i] == "\\":
                    i += 2
                    continue
                if expr[i] == q:
                    break
                i += 1
        elif c in "([{":
            depth += 1
        elif c in ")]}":
            depth -= 1
        elif depth == 0 and expr.startswith(op, i):
            return i
        i += 1
    return None


def _true_branch(expr: str, qidx: int) -> str:
    """True branch of `cond ? a : b` (a spans until top-level ':')."""
    depth = 0
    i = qidx + 1
    start = i
    while i < len(expr):
        c = expr[i]
        if c in "\"'`":
            q = c
            i += 1
            while i < len(expr):
                if expr[i] == "\\":
                    i += 2
                    continue
                if expr[i] == q:
                    break
                i += 1
        elif c in "([{":
            depth += 1
        elif c in ")]}":
            depth -= 1
        elif c == ":" and depth == 0:
            return expr[start:i].strip()
        i += 1
    return expr[start:].strip()


class ParseError(Exception):
    pass


class JSXParser:
    def __init__(self, src: str, i: int, name_map: dict[str, str] | None = None):
        self.s = src
        self.i = i
        self.name_map = name_map or {}

    def _resolve_class(self, expr: str) -> str:
        """Class expressions are state ternaries (w.has? open : closed) — take
        the open/first branch, which holds the real color classes."""
        e = expr.strip()
        idx = _find_top(e, "?")
        if idx is not None:
            e = _true_branch(e, idx)
        # template literal? take as-is minus ${}
        e = re.sub(r"\$\{[^}]*\}", "", e)
        if e.startswith('"') or e.startswith("'"):
            try:
                return json.loads(e if e[0] != "'" else '"' + e[1:-1] + '"')
            except Exception:
                return e[1:-1]
        return ""

    def ws(self) -> None:
        while self.i < len(self.s) and self.s[self.i] in " \n\t\r":
            self.i += 1

    def _lookahead_top(self, op: str) -> int | None:
        """Find `op` at depth0 from self.i (relative index), skipping strings."""
        depth = 0
        i = self.i
        s = self.s
        while i < len(s):
            c = s[i]
            if c in "\"'`":
                q = c
                i += 1
                while i < len(s):
                    if s[i] == "\\":
                        i += 2
                        continue
                    if s[i] == q:
                        break
                    i += 1
            elif c in "([{":
                depth += 1
            elif c in ")]}":
                if depth == 0:
                    return None
                depth -= 1
            elif c == "," and depth == 0:
                return None
            elif depth == 0 and s.startswith(op, i):
                return i
            i += 1
        return None

    def parse(self) -> str:
        """Parse one expression, return HTML."""
        self.ws()
        s, i = self.s, self.i
        if i >= len(s):
            raise ParseError("eof")
        if s.startswith("e.jsx(", i) or s.startswith("e.jsxs(", i):
            return self.call()
        if s[i] in "\"'":
            return self.js_string()
        if s[i] == "`":
            return self.template()
        if s[i].isdigit() or (s[i] == "-" and s[i + 1].isdigit()):
            return self.number()
        return self.ternary_or_ident()

    def js_string(self) -> str:
        q = self.s[self.i]
        j = self.i + 1
        buf: list[str] = []
        while j < len(self.s):
            c = self.s[j]
            if c == "\\":
                buf.append(self.s[j : j + 2])
                j += 2
                continue
            if c == q:
                j += 1
                break
            buf.append(c)
            j += 1
        content = "".join(buf)
        try:
            val = json.loads(q + content + q)
        except Exception:
            val = content
        self.i = j
        return str(val)

    def template(self) -> str:
        # `text ${expr} text` — evaluate simple ${T.NAME} / ${expr} fallbacks as ''
        assert self.s[self.i] == "`"
        j = self.i + 1
        depth = 0
        parts: list[str] = []
        cur: list[str] = []
        while j < len(self.s):
            c = self.s[j]
            if c == "\\":
                cur.append(self.s[j : j + 2])
                j += 2
                continue
            if c == "`" and depth == 0:
                j += 1
                break
            if c == "$" and j + 1 < len(self.s) and self.s[j + 1] == "{":
                parts.append("".join(cur))
                cur = []
                # capture expression text
                j += 2
                depth = 1
                expr: list[str] = []
                while j < len(self.s) and depth:
                    ch = self.s[j]
                    if ch == "{":
                        depth += 1
                    elif ch == "}":
                        depth -= 1
                        if depth == 0:
                            j += 1
                            break
                    expr.append(ch)
                    j += 1
                e = "".join(expr).strip()
                # resolve T.NAME / simple identifiers
                m = re.fullmatch(r"T\.NAME", e)
                if m:
                    parts.append("oradbmon")
                else:
                    # unknown expression — drop it (content-only)
                    parts.append("")
                continue
            cur.append(c)
            j += 1
        parts.append("".join(cur))
        self.i = j
        return "".join(parts)

    def number(self) -> str:
        m = re.match(r"-?\d+(\.\d+)?", self.s[self.i :])
        assert m
        self.i += m.end()
        return m.group(0)

    def ident(self) -> str:
        m = re.match(r"[A-Za-z_$][A-Za-z0-9_$.]*", self.s[self.i :])
        assert m, self.s[self.i : self.i + 40]
        self.i += m.end()
        return m.group(0)

    def ternary_or_ident(self) -> str:
        # skip leading ! / !! / ( prefixes — content lives on the right side
        while self.i < len(self.s) and self.s[self.i] in "!(":
            if self.s[self.i] == "(":
                depth = 0
                while self.i < len(self.s):
                    c = self.s[self.i]
                    if c == "(":
                        depth += 1
                    elif c == ")":
                        depth -= 1
                        if depth == 0:
                            self.i += 1
                            break
                    self.i += 1
                continue
            self.i += 1  # skip '!'
        self.ws()
        # cond && content  → parse only the content side
        la = self._lookahead_top("&&")
        if la is not None:
            self.i = la + 2
            self.ws()
            return self.parse()
        # condition ? a : b
        start = self.i
        # read until '?' at depth0 (skip strings/parens)
        depth = 0
        j = self.i
        cond_end = None
        while j < len(self.s):
            c = self.s[j]
            if c in "\"'`":
                # skip string
                q = c
                j += 1
                while j < len(self.s):
                    if self.s[j] == "\\":
                        j += 2
                        continue
                    if self.s[j] == q:
                        break
                    j += 1
            elif c in "([":
                depth += 1
            elif c in ")]":
                depth -= 1
            elif c == "?" and depth == 0:
                cond_end = j
                break
            elif c in ",;)}]" and depth == 0 and j > start:
                break
            j += 1
        if cond_end is None:
            # not a ternary — plain identifier / member / call
            ident = self.ident()
            # function call? i18n n("k","fb") / other(x)
            if self.i < len(self.s) and self.s[self.i] == "(":
                args, self.i = self.parse_args(self.i + 1)
                if ident.endswith(".map"):
                    return ""  # handled by caller motif usually
                # i18n helper n(key, fb) → fb (2nd string arg)
                strs = [a for a in args if isinstance(a, str) and a and not a.startswith("<")]
                if len(strs) >= 2 and re.match(r"^[a-z_]+\.", strs[0] or ""):
                    return strs[1]
                if len(strs) >= 1 and re.match(r"^(common|objects|supervision)\.", strs[0] or ""):
                    return strs[-1]
                return ""
            if ident in ("rt", "true", "false"):
                return ""
            return ""
        cond = self.s[start:cond_end].strip()
        self.i = cond_end + 1  # skip '?'
        # parse true branch
        true_html = self.parse()
        self.ws()
        if self.s[self.i] == ":":
            self.i += 1
            # false branch — parse and discard (keep FR)
            false_parser = JSXParser(self.s, self.i)
            try:
                false_parser.parse()
            except ParseError:
                pass
            # choose branch
            if cond in ("rt", "true"):
                self.i = false_parser.i
                return true_html
            # !rt → EN branch is true_html; re-parse FR? we discarded — handle: if cond == '!rt', FR = false branch
            # simpler: we always want FR: for !rt conditions the FR text is the false branch
            # but we already returned true_html above only for rt. Re-do:
        # no false branch
        return true_html if cond in ("rt", "true") else ""

    def parse_args(self, i: int) -> tuple[list, int]:
        """Parse comma-separated args of a call starting at '(' index i (i points at '(')."""
        assert self.s[i] == "("
        p = JSXParser(self.s, i + 1)
        args = []
        p.ws()
        if p.s[p.i] == ")":
            return [], p.i + 1
        while True:
            p.ws()
            if p.s[p.i] == ")":
                p.i += 1
                break
            args.append(p.parse_arg())
            p.ws()
            if p.s[p.i] == ",":
                p.i += 1
                continue
            if p.s[p.i] == ")":
                p.i += 1
                break
            # unexpected — bail
            break
        return args, p.i

    def parse_arg(self):
        """Parse one call argument: string | object literal | expression | array."""
        self.ws()
        s = self.s
        i = self.i
        if s[i] in "\"'":
            return self.js_string()
        if s[i] == "`":
            return self.template()
        if s[i] == "{":
            return self.object_literal()
        if s[i] == "[":
            return self.array_literal()
        if s.startswith("e.jsx", i) or s.startswith("e.jsxs", i):
            return self.call()
        # i18n helper call: n("key","fb") / n(`key${x}`,fb) → fallback text
        cm = re.match(r"([A-Za-z_$][\w$]*)\(", s[i:])
        if cm and cm.group(1) not in ("rt", "true", "false"):
            args, ni = self.parse_args(i + cm.end() - 1)
            self.i = ni
            strs = [a for a in args if isinstance(a, str) and a and not a.startswith("<")]
            if len(strs) >= 2:
                return strs[1]
            if len(strs) == 1:
                return strs[0]
            return ""
        # identifier / ternary / number — return marker
        if s[i].isdigit() or (s[i] == "-" and i + 1 < len(s) and s[i + 1].isdigit()):
            return self.number()
        # plain expression up to top-level , or )
        start = i
        depth = 0
        while i < len(s):
            c = s[i]
            if c in "\"'`":
                q = c
                i += 1
                while i < len(s):
                    if s[i] == "\\":
                        i += 2
                        continue
                    if s[i] == q:
                        break
                    i += 1
            elif c in "([{":
                depth += 1
            elif c in ")]}":
                if depth == 0:
                    break
                depth -= 1
            elif c == "," and depth == 0:
                break
            i += 1
        expr = s[start:i].strip()
        self.i = i
        return ("EXPR", expr)

    def object_literal(self) -> dict:
        assert self.s[self.i] == "{"
        self.i += 1
        obj: dict = {}
        while True:
            self.ws()
            if self.i >= len(self.s):
                break
            if self.s[self.i] == "}":
                self.i += 1
                break
            # key
            if self.s[self.i] in "\"'":
                key = self.js_string()
            else:
                m = re.match(r"[A-Za-z_$][A-Za-z0-9_$]*", self.s[self.i :])
                if not m:
                    # spread or weird — skip one char
                    self.i += 1
                    continue
                key = m.group(0)
                self.i += m.end()
            self.ws()
            if self.s[self.i] == ":":
                self.i += 1
            val = self.parse_arg()
            obj[key] = val
            self.ws()
            if self.s[self.i] == ",":
                self.i += 1
                continue
        return obj

    def array_literal(self):
        assert self.s[self.i] == "["
        self.i += 1
        arr: list = []
        while True:
            self.ws()
            if self.i >= len(self.s):
                break
            if self.s[self.i] == "]":
                self.i += 1
                break
            arr.append(self.parse_arg())
            self.ws()
            if self.s[self.i] == ",":
                self.i += 1
                continue
        # suffix .map((p, i) => EXPR) — render each item by substitution
        self.ws()
        if self.s.startswith(".map(", self.i):
            self.i += len(".map(")
            self.ws()
            # callback params
            m = re.match(r"(?:\((\w+)(?:\s*,\s*(\w+))?\)|(\w+))\s*=>\s*", self.s[self.i :])
            if m:
                p1 = m.group(1) or m.group(3)
                p2 = m.group(2)
                self.i += m.end()
                cb_start = self.i
                # callback body: one expression up to the closing ')' of .map(
                depth = 0
                j = self.i
                while j < len(self.s):
                    c = self.s[j]
                    if c in "\"'`":
                        q = c
                        j += 1
                        while j < len(self.s):
                            if self.s[j] == "\\":
                                j += 2
                                continue
                            if self.s[j] == q:
                                break
                            j += 1
                    elif c in "([{":
                        depth += 1
                    elif c in ")]}":
                        if depth == 0:
                            break
                        depth -= 1
                    j += 1
                cb_src = self.s[cb_start:j]
                self.i = j
                if self.s[self.i] == ")":
                    self.i += 1
                rendered = []
                for idx, item in enumerate(arr):
                    src = cb_src
                    if isinstance(item, dict):
                        for k, v in item.items():
                            # resolve leftover EXPR tuples (ternary values)
                            if isinstance(v, tuple) and len(v) == 2 and v[0] == "EXPR":
                                ev = v[1].strip()
                                qi = _find_top(ev, "?")
                                if qi is not None:
                                    ev = _true_branch(ev, qi)
                                if ev and ev[0] in "\"'":
                                    try:
                                        ev = json.loads(ev if ev[0] == '"' else '"' + ev[1:-1] + '"')
                                    except Exception:
                                        ev = ev[1:-1]
                                v = ev
                            # member call: Q.key.replace("rule","") → strip prefix
                            call_pat = rf"\b{re.escape(p1)}\.{re.escape(k)}\.replace\(\"([^\"]*)\",\"\"\)"
                            cm = re.search(call_pat, src)
                            if cm and isinstance(v, str):
                                v2 = v.replace(cm.group(1), "")
                                src = re.sub(call_pat, lambda _m, _r=json.dumps(v2): _r, src)
                                continue
                            if not isinstance(v, (str, int, float, bool)):
                                v = str(v)
                            repl = json.dumps(v)
                            src = re.sub(
                                rf"\b{re.escape(p1)}\.{re.escape(k)}\b",
                                lambda _m, _r=repl: _r,
                                src,
                            )
                    if p2:
                        src = re.sub(rf"\b{re.escape(p2)}\s*\+\s*1", str(idx + 1), src)
                    else:
                        # single-param callbacks often use index via second arg absent — skip
                        pass
                    src = re.sub(rf"\b{re.escape(p1)}\s*\+\s*1", str(idx + 1), src)
                    try:
                        pp = JSXParser(src, 0)
                        rendered.append(pp.call())
                    except Exception:
                        # fallback: try as plain text expression
                        if isinstance(item, dict):
                            txt = item.get("text") or item.get("q") or item.get("title") or ""
                            rendered.append(f"<p class=\"gp\">{txt}</p>")
                        else:
                            rendered.append("")
                return "".join(rendered)
        return arr

    def call(self) -> str:
        if self.s.startswith("e.jsxs(", self.i):
            self.i += len("e.jsxs(")
        else:
            self.i += len("e.jsx(")
        self.ws()
        # first arg: tag string or identifier
        if self.s[self.i] in "\"'":
            tag = self.js_string()
        else:
            tag = self.ident()  # component (e.Fragment, Comp…)
        self.ws()
        if self.s[self.i] == ",":
            self.i += 1
        props = {}
        self.ws()
        if self.s[self.i] == "{":
            props = self.object_literal()
        # expect ')'
        self.ws()
        if self.s[self.i] == ")":
            self.i += 1
        return self.render(tag, props)

    def render(self, tag: str, props: dict) -> str:
        cls = props.get("className") or props.get("class") or ""
        if isinstance(cls, tuple) and len(cls) == 2 and cls[0] == "EXPR":
            cls = self._resolve_class(cls[1])
        if isinstance(cls, (list, tuple)):
            cls = " ".join(str(x) for x in cls if x if not (isinstance(x, tuple)))
        children = props.get("children")
        # SQL block component (title + code props, no children) — same markup
        # as the ported guides' sql-block pattern
        if isinstance(props.get("code"), str) and "children" not in props:
            title = props.get("title") or ""
            if isinstance(title, tuple) and len(title) == 2 and title[0] == "EXPR":
                te = title[1].strip()
                qi = _find_top(te, "?")
                if qi is not None:
                    te = _true_branch(te, qi)
                if te and te[0] == "`":
                    te = re.sub(r"\$\{[^}]*\}", "oradbmon", te.strip("`"))
                elif te and te[0] in "\"'":
                    try:
                        te = json.loads(te if te[0] == '"' else '"' + te[1:-1] + '"')
                    except Exception:
                        te = te[1:-1]
                title = te
            code = props["code"]
            esc = code.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            return (
                f'<div class="sql-block"><h5 class="sql-h5">{title}</h5>'
                f'<div class="sql-pre-wrap"><button type="button" class="sql-copy" '
                f'aria-label="Copier le SQL" title="Copier le SQL">'
                f'<i class="pi pi-copy" aria-hidden="true"></i></button>'
                f'<pre>{esc}</pre></div></div>'
            )
        # icon component without children → drop
        if tag not in (
            "div", "span", "p", "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6",
            "strong", "em", "pre", "code", "button", "a", "table", "thead", "tbody",
            "tr", "td", "th", "section", "blockquote", "br", "hr", "img", "Fragment",
        ):
            if children in (None, [], ""):
                return ""  # icon
            tag = "div"  # wrapper component
        if tag == "Fragment":
            return self.render_children(children)
        # attrs
        attrs = []
        if cls:
            attrs.append(f' class="{cls}"')
        for k in ("id", "role", "title", "aria-label", "aria-hidden", "href", "type"):
            if k in props and isinstance(props[k], str):
                attrs.append(f' {k}="{props[k]}"')
        if tag == "br":
            return "<br>"
        inner = self.render_children(children)
        return f"<{tag}{''.join(attrs)}>{inner}</{tag}>"

    def render_children(self, children) -> str:
        if children is None:
            return ""
        if isinstance(children, str):
            return children
        if isinstance(children, (int, float)):
            return str(children)
        if isinstance(children, tuple) and len(children) == 2 and children[0] == "EXPR":
            return self.resolve_expr(children[1])
        if isinstance(children, tuple):
            children = list(children)
        if isinstance(children, list):
            out = []
            for c in children:
                out.append(self.render_children(c))
            return "".join(out)
        if isinstance(children, dict):
            # literal item without .map — render text fields as a card
            txt = children.get("text") or children.get("q") or children.get("title") or ""
            ans = children.get("a") or children.get("desc") or children.get("answer") or ""
            if txt and ans:
                return (f'<div class="faq-item"><span class="faq-num">?</span>'
                        f'<div class="faq-body"><p class="faq-q">{txt}</p>'
                        f'<p class="gp">{ans}</p></div></div>')
            if txt:
                return f'<p class="gp">{txt}</p>'
            return ""
        if isinstance(children, tuple) and len(children) == 2 and children[0] == "EXPR":
            return self.resolve_expr(children[1])
        return str(children)

    def resolve_expr(self, expr: str) -> str:
        """Resolve a leftover expression: prefer the content branch of
        `cond && JSX`, `cond ? JSX_a : JSX_b`, or bare JSX."""
        e = expr.strip()
        # strip leading ! / !! / parens
        while e.startswith("!"):
            e = e[1:].lstrip()
        # cond && content  (content is what we want)
        # find top-level && (skip strings)
        idx = _find_top(e, "&&")
        if idx is not None:
            e = e[idx + 2 :].strip()
        # cond ? a : b → a
        idx = _find_top(e, "?")
        if idx is not None:
            e = e[:idx].strip() if False else _true_branch(e, idx)
        # now should be JSX or identifier
        e = e.strip()
        if e.startswith("e.jsx(") or e.startswith("e.jsxs("):
            try:
                pp = JSXParser(e, 0)
                return pp.call()
            except Exception:
                return ""
        # template literal (backticks) — strip and resolve ${T.NAME}
        if e and e[0] == "`":
            inner = e.strip("`")
            inner = re.sub(r"\$\{[^}]*\}", "oradbmon", inner)
            return inner
        # string literal (titles like rt?"…" : "…")
        if e and e[0] in "\"'":
            try:
                return json.loads(e if e[0] == '"' else '"' + e[1:-1] + '"')
            except Exception:
                return e[1:-1]
        # numeric / simple
        m = re.fullmatch(r"(\w+)\s*\+\s*1", e)
        if m:
            return "{IDX}"
        return ""


def find_call_start(src: str, pos: int) -> int:
    """Back up from pos to the nearest e.jsx(/e.jsxs( whose call encloses pos."""
    cands = [m.start() for m in re.finditer(r"e\.jsx[s]?\(", src[:pos])]
    for start in reversed(cands):
        p = JSXParser(src, start)
        try:
            html = p.call()
        except Exception:
            continue
        if p.i > pos:
            return start, p.i, html
    raise ParseError(f"no enclosing call for {pos}")


def extract_objects_sections() -> dict[str, str]:
    data = open(BUNDLE, encoding="utf-8").read()
    ids = [(m.start(), m.group(1).replace("help-section-", ""))
           for m in re.finditer(r'id:"(help-section-[a-z_]+)"', data)]
    cluster = [(p, s) for p, s in ids if 5642323 <= p <= 5707000]
    assert len(cluster) == 12, cluster
    sections: dict[str, str] = {}
    for idx, (pos, sid) in enumerate(cluster):
        start, end, html = find_call_start(data, pos)
        # keep the opened body: try every positive `w.has("SID") && e.jsx…`
        # match (subtitle blocks come first; the body Ie block is the largest).
        best = ""
        for body_m in re.finditer(
            r'(?<!!)w\.has\("' + re.escape(sid) + r'"\)\s*&&\s*e\.jsx[s]?\(',
            data[pos:end],
        ):
            tok = data[pos + body_m.start():pos + body_m.end()]
            body_start = pos + body_m.start() + tok.rfind("e.jsx")
            bp = JSXParser(data, body_start)
            try:
                cand = bp.call()
            except Exception:
                continue
            if len(cand) > len(best):
                best = cand
        if best:
            html = best
        else:
            # strip the header prefix: cut everything before the first
            # className:"pt-4" body marker if present
            pt = html.find('className="pt-4"')
            if pt != -1:
                # back up to the opening tag before it
                ot = html.rfind("<", 0, pt)
                # find enclosing: use the sibling approach — cut to the inner grid
                gi = html.find("<div class=\"grid", pt)
                if gi != -1:
                    html = html[gi:]
        # trim to this section only (end may overshoot into next — cap at next id)
        if idx + 1 < len(cluster):
            next_pos = cluster[idx + 1][0]
            # re-parse with cap: if end > next section's call start, cut html at next id
            if end > next_pos:
                # find next call start and cap
                nstart, nend, _ = find_call_start(data, next_pos)
                # re-extract: parse from our start but the children cut — simplest:
                # re-render by slicing raw and re-parsing is complex; instead cap raw:
                pass
        sections[sid] = html
        print(f"  {sid}: {len(html)} chars (call {start}-{end})")
    return sections


if __name__ == "__main__":
    secs = extract_objects_sections()
    total = sum(len(v) for v in secs.values())
    print(f"total {total} chars")
