"""
LombokAnimate Python — Test suite
Run: python3 tests/test_lombok_animate.py
"""

import sys
import json
import unittest

sys.path.insert(0, 'src')
from lombok_animate import (
    EFFECTS, DURATIONS_MS, _resolve_effect, _escape_attr, _camel_to_kebab,
    CSSGenerator, HtmlHelper, LombokAnimate,
)


class TestEffects(unittest.TestCase):

    def test_eleven_effects_defined(self):
        self.assertEqual(len(EFFECTS), 11)

    def test_every_effect_has_hidden_and_visible(self):
        for name, pair in EFFECTS.items():
            with self.subTest(effect=name):
                self.assertEqual(len(pair), 2, f"{name} must have [hidden, visible]")

    def test_no_unresolved_placeholders(self):
        for name in EFFECTS:
            with self.subTest(effect=name):
                resolved = _resolve_effect(name)
                serialized = json.dumps(resolved)
                self.assertNotIn("{d}", serialized, f"{name}: {{d}} still present")
                self.assertNotIn("{s}", serialized, f"{name}: {{s}} still present")
                self.assertNotIn("{s2}", serialized, f"{name}: {{s2}} still present")

    def test_zoom_out_scale_factor(self):
        resolved = _resolve_effect("zoom-out", scale=0.85)
        transform = resolved["hidden"].get("transform", "")
        # 1/0.85 ≈ 1.176
        self.assertIn("1.176", transform, f"zoom-out s2 should be ~1.176, got: {transform}")

    def test_custom_distance(self):
        resolved = _resolve_effect("fade-up", distance=80)
        transform = resolved["hidden"].get("transform", "")
        self.assertIn("80px", transform)

    def test_fade_has_only_opacity(self):
        resolved = _resolve_effect("fade")
        hidden = resolved["hidden"]
        self.assertEqual(hidden.get("opacity"), "0")
        self.assertNotIn("transform", hidden)

    def test_visible_state_has_opacity_or_transform(self):
        """Each effect's visible state must clear either opacity or transform."""
        for name in EFFECTS:
            with self.subTest(effect=name):
                resolved = _resolve_effect(name)
                visible = resolved["visible"]
                hidden  = resolved["hidden"]
                # If hidden has opacity:0, visible must restore it to 1
                if hidden.get("opacity") == "0":
                    self.assertEqual(visible.get("opacity"), "1",
                                     f"{name}: hidden has opacity:0 so visible must have opacity:1")
                # slide-up has no opacity change — only transform resets, which is valid
                else:
                    self.assertIn("transform", visible,
                                  f"{name}: no opacity change, must at least reset transform")


class TestHelpers(unittest.TestCase):

    def test_camel_to_kebab(self):
        self.assertEqual(_camel_to_kebab("transformOrigin"), "transform-origin")
        self.assertEqual(_camel_to_kebab("backgroundColor"), "background-color")
        self.assertEqual(_camel_to_kebab("opacity"), "opacity")

    def test_escape_attr_xss(self):
        dangerous = '<script>alert(1)</script>'
        escaped = _escape_attr(dangerous)
        self.assertNotIn("<script>", escaped)
        self.assertIn("&lt;script&gt;", escaped)

    def test_escape_attr_quotes(self):
        s = 'He said "hello" & \'bye\''
        escaped = _escape_attr(s)
        self.assertNotIn('"', escaped)
        self.assertNotIn("'", escaped)
        self.assertIn("&quot;", escaped)
        self.assertIn("&#039;", escaped)


class TestCSSGenerator(unittest.TestCase):

    def setUp(self):
        self.gen = CSSGenerator()
        self.css = self.gen.generate()

    def test_output_is_substantial(self):
        self.assertGreater(len(self.css), 500)

    def test_includes_version_comment(self):
        self.assertIn("LombokAnimate", self.css)

    def test_includes_reduced_motion(self):
        self.assertIn("prefers-reduced-motion", self.css)

    def test_includes_transition(self):
        self.assertIn("transition:", self.css)

    def test_includes_opacity_hidden(self):
        self.assertIn("opacity:0", self.css.replace(" ", ""))

    def test_durations_in_seconds(self):
        self.assertIn("0.2s", self.css)
        self.assertIn("1.5s", self.css)
        self.assertIn("2s", self.css)

    def test_delay_utilities(self):
        self.assertIn("transition-delay", self.css)

    def test_easing_utilities(self):
        self.assertIn("transition-timing-function", self.css)

    def test_all_11_effects_in_css(self):
        for name in EFFECTS:
            with self.subTest(effect=name):
                self.assertIn(f'data-la-effect="{name}"', self.css)


class TestHtmlHelper(unittest.TestCase):

    def setUp(self):
        self.h = HtmlHelper()

    # reveal()
    def test_reveal_basic(self):
        attr = self.h.reveal("fade-up", duration=600)
        self.assertIn('data-la="reveal"', attr)
        self.assertIn('data-la-effect="fade-up"', attr)
        self.assertIn('data-la-duration="600"', attr)

    def test_reveal_delay_emitted(self):
        attr = self.h.reveal(delay=200)
        self.assertIn('data-la-delay="200"', attr)

    def test_reveal_delay_zero_not_emitted(self):
        attr = self.h.reveal(delay=0)
        self.assertNotIn("data-la-delay", attr)

    def test_reveal_stagger(self):
        attr = self.h.reveal(stagger=80)
        self.assertIn('data-la-stagger="80"', attr)

    def test_reveal_once_false(self):
        attr = self.h.reveal(once=False)
        self.assertIn('data-la-once="false"', attr)

    # counter()
    def test_counter_basic(self):
        attr = self.h.counter(1250)
        self.assertIn('data-la="counter"', attr)
        self.assertIn('data-la-to="1250"', attr)

    def test_counter_from_zero_not_emitted(self):
        attr = self.h.counter(100, from_=0)
        self.assertNotIn("data-la-from", attr)

    def test_counter_suffix_xss(self):
        attr = self.h.counter(100, suffix='<script>alert(1)</script>')
        self.assertNotIn("<script>", attr)

    def test_counter_prefix(self):
        attr = self.h.counter(100, prefix="$")
        self.assertIn('data-la-prefix="$"', attr)

    def test_counter_decimals(self):
        attr = self.h.counter(9.5, decimals=1)
        self.assertIn('data-la-decimals="1"', attr)

    # typewriter()
    def test_typewriter_strings(self):
        attr = self.h.typewriter(["Hello", "World"])
        self.assertIn("data-la-strings", attr)
        self.assertIn("Hello", attr)
        self.assertIn("World", attr)

    def test_typewriter_xss_in_strings(self):
        attr = self.h.typewriter(["<script>alert(1)</script>"])
        self.assertNotIn("<script>", attr)

    def test_typewriter_loop_false(self):
        attr = self.h.typewriter(["A"], loop=False)
        self.assertIn('data-la-loop="false"', attr)

    # slider()
    def test_slider_basic(self):
        attr = self.h.slider()
        self.assertIn('data-la="slider"', attr)

    def test_slider_autoplay(self):
        attr = self.h.slider(autoplay=4000)
        self.assertIn('data-la-autoplay="4000"', attr)

    def test_slider_default_effect_not_emitted(self):
        attr = self.h.slider()
        self.assertNotIn('data-la-effect="slide"', attr)

    def test_slider_fade_effect_emitted(self):
        attr = self.h.slider(effect="fade")
        self.assertIn('data-la-effect="fade"', attr)

    # parallax()
    def test_parallax_basic(self):
        attr = self.h.parallax()
        self.assertIn('data-la="parallax"', attr)
        self.assertIn('data-la-speed="0.3"', attr)

    def test_parallax_negative_speed(self):
        attr = self.h.parallax(speed=-0.3)
        self.assertIn('data-la-speed="-0.3"', attr)

    def test_parallax_axis_x(self):
        attr = self.h.parallax(axis="x")
        self.assertIn('data-la-axis="x"', attr)

    def test_parallax_rotate(self):
        attr = self.h.parallax(rotate=15.0)
        self.assertIn('data-la-rotate="15.0"', attr)

    # critical_css()
    def test_critical_css_has_style_attr(self):
        attr = self.h.critical_css("fade-up")
        self.assertTrue(attr.startswith('style="'))
        self.assertIn("opacity:0", attr.replace(" ", ""))
        self.assertIn("transition:", attr)

    # text_split()
    def test_text_split(self):
        attr = self.h.text_split("chars", "wave", 60)
        self.assertIn('data-la="text-split"', attr)
        self.assertIn('data-la-by="chars"', attr)
        self.assertIn('data-la-effect="wave"', attr)
        self.assertIn('data-la-stagger="60"', attr)

    # scroll_progress()
    def test_scroll_progress(self):
        attr = self.h.scroll_progress("bottom")
        self.assertIn('data-la="scroll-progress"', attr)
        self.assertIn('data-la-position="bottom"', attr)

    # magnet()
    def test_magnet(self):
        attr = self.h.magnet(0.5, 120)
        self.assertIn('data-la="magnet"', attr)
        self.assertIn('data-la-strength="0.5"', attr)
        self.assertIn('data-la-radius="120"', attr)


class TestFacade(unittest.TestCase):

    def setUp(self):
        self.la = LombokAnimate()

    def test_style_tag(self):
        tag = self.la.style_tag()
        self.assertTrue(tag.startswith("<style"))
        self.assertTrue(tag.endswith("</style>"))

    def test_style_tag_minified_smaller(self):
        full = self.la.style_tag()
        mini = self.la.style_tag(minify=True)
        self.assertLess(len(mini), len(full))

    def test_style_tag_minified_no_double_newlines(self):
        mini = self.la.style_tag(minify=True)
        self.assertNotIn("\n\n", mini)

    def test_facade_reveal(self):
        self.assertIn("zoom-in", self.la.reveal("zoom-in"))

    def test_facade_counter(self):
        self.assertIn("500", self.la.counter(500, suffix="K"))

    def test_facade_slider(self):
        self.assertIn("3000", self.la.slider(autoplay=3000))

    def test_facade_parallax(self):
        self.assertIn("0.5", self.la.parallax(0.5))

    def test_facade_typewriter(self):
        result = self.la.typewriter(["Hello", "World"])
        self.assertIn("Hello", result)

    def test_facade_text_split(self):
        self.assertIn("chars", self.la.text_split("chars"))

    def test_facade_magnet(self):
        self.assertIn("0.6", self.la.magnet(0.6))

    def test_facade_critical_css(self):
        result = self.la.critical_css("blur-in")
        self.assertIn("blur", result)

    def test_custom_prefix(self):
        la = LombokAnimate(prefix="an")
        attr = la.reveal()
        self.assertIn('data-an="reveal"', attr)
        self.assertNotIn('data-la', attr)


if __name__ == "__main__":
    loader = unittest.TestLoader()
    suite  = unittest.TestSuite()
    for cls in [TestEffects, TestHelpers, TestCSSGenerator, TestHtmlHelper, TestFacade]:
        suite.addTests(loader.loadTestsFromTestCase(cls))

    runner = unittest.TextTestRunner(verbosity=2)
    result = runner.run(suite)
    sys.exit(0 if result.wasSuccessful() else 1)
