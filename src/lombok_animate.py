"""
LombokAnimate Python Port
=========================
Server-side CSS generation and HTML attribute helpers.
Mirror of the PHP port — same API, Pythonic naming conventions.

Usage::

    from lombok_animate import LombokAnimate

    la = LombokAnimate()

    # In your template engine:
    # <div {{ la.reveal('fade-up', delay=200) }}>
    # <style>{{ la.css(minify=True) }}</style>

Integrations:
    - Django: use la.css() in your template CSS block
    - Flask/Jinja2: pass la as a template global
    - FastAPI: use la.style_tag() in your HTML response
    - Any framework: la.reveal(), la.counter(), etc. return attribute strings
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from typing import Optional


# ─── Effect definitions ───────────────────────────────────────────────────────

EFFECTS: dict[str, list[dict[str, str]]] = {
    "fade":       [{"opacity": "0"},                                    {"opacity": "1"}],
    "fade-up":    [{"opacity": "0", "transform": "translateY({d}px)"}, {"opacity": "1", "transform": "translateY(0)"}],
    "fade-down":  [{"opacity": "0", "transform": "translateY(-{d}px)"},{"opacity": "1", "transform": "translateY(0)"}],
    "fade-left":  [{"opacity": "0", "transform": "translateX({d}px)"}, {"opacity": "1", "transform": "translateX(0)"}],
    "fade-right": [{"opacity": "0", "transform": "translateX(-{d}px)"},{"opacity": "1", "transform": "translateX(0)"}],
    "zoom-in":    [{"opacity": "0", "transform": "scale({s})"},        {"opacity": "1", "transform": "scale(1)"}],
    "zoom-out":   [{"opacity": "0", "transform": "scale({s2})"},       {"opacity": "1", "transform": "scale(1)"}],
    "flip-x":     [{"opacity": "0", "transform": "perspective(600px) rotateX(45deg)"}, {"opacity": "1", "transform": "perspective(600px) rotateX(0deg)"}],
    "flip-y":     [{"opacity": "0", "transform": "perspective(600px) rotateY(45deg)"}, {"opacity": "1", "transform": "perspective(600px) rotateY(0deg)"}],
    "blur-in":    [{"opacity": "0", "filter": "blur(12px)"},           {"opacity": "1", "filter": "blur(0px)"}],
    "slide-up":   [{"transform": "translateY(100%)", "overflow": "hidden"}, {"transform": "translateY(0)"}],
}

EASING_PRESETS: dict[str, str] = {
    "ease-out":    "cubic-bezier(0.4, 0, 0.2, 1)",
    "ease-spring": "cubic-bezier(0.34, 1.56, 0.64, 1)",
    "ease-back":   "cubic-bezier(0.34, 1.56, 0.64, 1)",
    "linear":      "linear",
    "default":     "cubic-bezier(0.16, 1, 0.3, 1)",
}

DURATIONS_MS = [200, 300, 400, 500, 600, 700, 800, 900, 1000, 1200, 1500, 2000]
DELAYS_MS    = [0, 100, 200, 300, 400, 500, 600, 800, 1000]


def _camel_to_kebab(name: str) -> str:
    """Convert camelCase to kebab-case."""
    return re.sub(r"([A-Z])", r"-\1", name).lower()


def _resolve_effect(
    name: str,
    distance: float = 40.0,
    scale: float = 0.85,
) -> dict[str, dict[str, str]]:
    """Resolve an effect by substituting template placeholders."""
    pair = EFFECTS.get(name, EFFECTS["fade-up"])
    s2 = f"{1.0 / scale:.3f}"

    def sub(styles: dict[str, str]) -> dict[str, str]:
        return {
            k: v.replace("{d}", str(int(distance)))
                .replace("{s}", str(scale))
                .replace("{s2}", s2)
            for k, v in styles.items()
        }

    return {"hidden": sub(pair[0]), "visible": sub(pair[1])}


def _styles_to_inline(styles: dict[str, str]) -> str:
    """Convert a dict of CSS properties to an inline style string."""
    return " ".join(f"{_camel_to_kebab(k)}:{v};" for k, v in styles.items())


def _escape_attr(value: str) -> str:
    """Minimal HTML attribute escaping."""
    return (
        value.replace("&", "&amp;")
             .replace('"', "&quot;")
             .replace("'", "&#039;")
             .replace("<", "&lt;")
             .replace(">", "&gt;")
    )


# ─── CSS Generator ────────────────────────────────────────────────────────────

class CSSGenerator:
    def __init__(
        self,
        prefix: str = "la",
        default_duration: float = 0.6,
        default_easing: str = "cubic-bezier(0.16, 1, 0.3, 1)",
    ) -> None:
        self.prefix = prefix
        self.default_duration = default_duration
        self.default_easing = default_easing

    def generate(self) -> str:
        return "\n".join([
            self._base(),
            self._effects(),
            self._utilities(),
        ])

    def _base(self) -> str:
        p = self.prefix
        dur = self.default_duration
        ease = self.default_easing
        return f"""/* LombokAnimate v0.1.0 — Generated CSS */

[data-{p}] {{
  transition:
    opacity {dur}s {ease},
    transform {dur}s {ease},
    filter {dur}s {ease};
}}

[data-{p}][data-{p}-revealed] {{
  opacity: 1 !important;
  transform: none !important;
  filter: none !important;
}}

@media (prefers-reduced-motion: reduce) {{
  [data-{p}],
  [data-{p}] * {{
    transition: none !important;
    animation: none !important;
  }}
}}
"""

    def _effects(self) -> str:
        p = self.prefix
        lines = ["/* Effect hidden states */"]
        for name in EFFECTS:
            resolved = _resolve_effect(name)
            inline = _styles_to_inline(resolved["hidden"])
            lines.append(f'[data-{p}-effect="{name}"] {{ {inline} }}')
        return "\n".join(lines) + "\n"

    def _utilities(self) -> str:
        p = self.prefix
        lines = ["\n/* Duration utilities */"]
        for ms in DURATIONS_MS:
            s = ms / 1000
            lines.append(f'[data-{p}-duration="{ms}"] {{ transition-duration: {s}s; }}')

        lines.append("\n/* Delay utilities */")
        for ms in DELAYS_MS:
            s = ms / 1000
            lines.append(f'[data-{p}-delay="{ms}"] {{ transition-delay: {s}s; }}')

        lines.append("\n/* Easing utilities */")
        for name, value in EASING_PRESETS.items():
            if name == "default":
                continue
            lines.append(f'[data-{p}-easing="{name}"] {{ transition-timing-function: {value}; }}')

        return "\n".join(lines) + "\n"


# ─── HTML helpers ─────────────────────────────────────────────────────────────

class HtmlHelper:
    def __init__(self, prefix: str = "la") -> None:
        self.prefix = prefix

    def reveal(
        self,
        effect: str = "fade-up",
        duration: int = 600,
        delay: int = 0,
        distance: float = 40.0,
        scale: float = 0.85,
        once: bool = True,
        stagger: int = 0,
    ) -> str:
        p = self.prefix
        attrs = [f'data-{p}="reveal"', f'data-{p}-effect="{effect}"',
                 f'data-{p}-duration="{duration}"']
        if delay:          attrs.append(f'data-{p}-delay="{delay}"')
        if stagger:        attrs.append(f'data-{p}-stagger="{stagger}"')
        if not once:       attrs.append(f'data-{p}-once="false"')
        if distance != 40: attrs.append(f'data-{p}-distance="{distance}"')
        if scale != 0.85:  attrs.append(f'data-{p}-scale="{scale}"')
        return " ".join(attrs)

    def counter(
        self,
        to: int,
        from_: int = 0,
        duration: int = 1500,
        prefix: str = "",
        suffix: str = "",
        decimals: int = 0,
        separator: str = ",",
    ) -> str:
        p = self.prefix
        attrs = [f'data-{p}="counter"', f'data-{p}-to="{to}"']
        if from_:            attrs.append(f'data-{p}-from="{from_}"')
        if duration != 1500: attrs.append(f'data-{p}-duration="{duration}"')
        if prefix:           attrs.append(f'data-{p}-prefix="{_escape_attr(prefix)}"')
        if suffix:           attrs.append(f'data-{p}-suffix="{_escape_attr(suffix)}"')
        if decimals:         attrs.append(f'data-{p}-decimals="{decimals}"')
        if separator != ",": attrs.append(f'data-{p}-separator="{_escape_attr(separator)}"')
        return " ".join(attrs)

    def typewriter(
        self,
        strings: list[str],
        speed: int = 60,
        delete_speed: int = 30,
        pause: int = 2000,
        cursor: str = "|",
        loop: bool = True,
    ) -> str:
        p = self.prefix
        json_strings = _escape_attr(json.dumps(strings, ensure_ascii=False))
        attrs = [f'data-{p}="typewriter"', f"data-{p}-strings='{json_strings}'",
                 f'data-{p}-speed="{speed}"']
        if delete_speed != 30: attrs.append(f'data-{p}-delete-speed="{delete_speed}"')
        if pause != 2000:      attrs.append(f'data-{p}-pause="{pause}"')
        if cursor != "|":      attrs.append(f'data-{p}-cursor="{_escape_attr(cursor)}"')
        if not loop:           attrs.append(f'data-{p}-loop="false"')
        return " ".join(attrs)

    def slider(
        self,
        autoplay: int = 0,
        effect: str = "slide",
        dots: bool = True,
        arrows: bool = True,
        loop: bool = True,
        duration: int = 500,
    ) -> str:
        p = self.prefix
        attrs = [f'data-{p}="slider"']
        if autoplay:          attrs.append(f'data-{p}-autoplay="{autoplay}"')
        if effect != "slide": attrs.append(f'data-{p}-effect="{effect}"')
        if not dots:          attrs.append(f'data-{p}-dots="false"')
        if not arrows:        attrs.append(f'data-{p}-arrows="false"')
        if not loop:          attrs.append(f'data-{p}-loop="false"')
        if duration != 500:   attrs.append(f'data-{p}-duration="{duration}"')
        return " ".join(attrs)

    def parallax(
        self,
        speed: float = 0.3,
        axis: str = "y",
        rotate: Optional[float] = None,
    ) -> str:
        p = self.prefix
        attrs = [f'data-{p}="parallax"', f'data-{p}-speed="{speed}"']
        if axis != "y":       attrs.append(f'data-{p}-axis="{axis}"')
        if rotate is not None: attrs.append(f'data-{p}-rotate="{rotate}"')
        return " ".join(attrs)

    def text_split(
        self,
        by: str = "words",
        effect: str = "fade-up",
        stagger: int = 40,
    ) -> str:
        p = self.prefix
        return " ".join([
            f'data-{p}="text-split"',
            f'data-{p}-by="{by}"',
            f'data-{p}-effect="{effect}"',
            f'data-{p}-stagger="{stagger}"',
        ])

    def scroll_progress(
        self,
        position: str = "top",
        color: str = "var(--la-accent, #5D8EFF)",
        height: int = 3,
    ) -> str:
        p = self.prefix
        return " ".join([
            f'data-{p}="scroll-progress"',
            f'data-{p}-position="{position}"',
            f'data-{p}-color="{_escape_attr(color)}"',
            f'data-{p}-height="{height}"',
        ])

    def magnet(self, strength: float = 0.4, radius: int = 80) -> str:
        p = self.prefix
        return f'data-{p}="magnet" data-{p}-strength="{strength}" data-{p}-radius="{radius}"'

    def critical_css(self, effect: str = "fade-up", duration: float = 0.6) -> str:
        """Generate inline style= attribute for above-the-fold critical CSS."""
        resolved = _resolve_effect(effect)
        inline = _styles_to_inline(resolved["hidden"])
        easing = "cubic-bezier(0.16,1,0.3,1)"
        return f'style="{inline} transition:all {duration}s {easing};"'


# ─── Facade ───────────────────────────────────────────────────────────────────

class LombokAnimate:
    """
    Main facade. Instantiate once, reuse everywhere.

    Example (Flask/Jinja2)::

        la = LombokAnimate()
        app.jinja_env.globals['la'] = la

    Example (Django context)::

        context = {'la': LombokAnimate()}

    Template usage::

        <style>{{ la.css(minify=True) }}</style>
        <div {{ la.reveal('fade-up', delay=200) }}>Hello</div>
        <span {{ la.counter(1250, suffix='+') }}>1250+</span>
    """

    def __init__(self, prefix: str = "la") -> None:
        self._css  = CSSGenerator(prefix)
        self._html = HtmlHelper(prefix)

    def css(self, minify: bool = False) -> str:
        """Generate the full LombokAnimate CSS."""
        result = self._css.generate()
        if minify:
            result = re.sub(r"\s+", " ", result)
            result = re.sub(r"\s*([{}:;,])\s*", r"\1", result)
            result = result.strip()
        return result

    def style_tag(self, minify: bool = False) -> str:
        """Return a complete <style> tag with generated CSS."""
        return f'<style id="lombokanimate-css">{self.css(minify)}</style>'

    # Proxy all HTML helper methods
    def reveal(self, effect: str = "fade-up", duration: int = 600, delay: int = 0,
               distance: float = 40.0, scale: float = 0.85, once: bool = True,
               stagger: int = 0) -> str:
        return self._html.reveal(effect, duration, delay, distance, scale, once, stagger)

    def counter(self, to: int, from_: int = 0, duration: int = 1500, prefix: str = "",
                suffix: str = "", decimals: int = 0, separator: str = ",") -> str:
        return self._html.counter(to, from_, duration, prefix, suffix, decimals, separator)

    def typewriter(self, strings: list[str], speed: int = 60, delete_speed: int = 30,
                   pause: int = 2000, cursor: str = "|", loop: bool = True) -> str:
        return self._html.typewriter(strings, speed, delete_speed, pause, cursor, loop)

    def slider(self, autoplay: int = 0, effect: str = "slide", dots: bool = True,
               arrows: bool = True, loop: bool = True, duration: int = 500) -> str:
        return self._html.slider(autoplay, effect, dots, arrows, loop, duration)

    def parallax(self, speed: float = 0.3, axis: str = "y",
                 rotate: Optional[float] = None) -> str:
        return self._html.parallax(speed, axis, rotate)

    def text_split(self, by: str = "words", effect: str = "fade-up", stagger: int = 40) -> str:
        return self._html.text_split(by, effect, stagger)

    def scroll_progress(self, position: str = "top",
                        color: str = "var(--la-accent, #5D8EFF)", height: int = 3) -> str:
        return self._html.scroll_progress(position, color, height)

    def magnet(self, strength: float = 0.4, radius: int = 80) -> str:
        return self._html.magnet(strength, radius)

    def critical_css(self, effect: str = "fade-up", duration: float = 0.6) -> str:
        return self._html.critical_css(effect, duration)
