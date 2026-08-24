<?php
/**
 * LombokAnimate PHP — Test suite
 * Run: php tests/LombokAnimateTest.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../src/LombokAnimate.php';

use Lombok\Animate\Effects;
use Lombok\Animate\CSSGenerator;
use Lombok\Animate\HtmlHelper;
use Lombok\Animate\LombokAnimate;

// ─── Minimal test runner ──────────────────────────────────────────────────────

$pass = 0;
$fail = 0;
$errors = [];

function ok(bool $condition, string $label): void {
    global $pass, $fail, $errors;
    if ($condition) {
        $pass++;
        echo "  ✓ {$label}\n";
    } else {
        $fail++;
        $errors[] = $label;
        echo "  ✗ {$label}\n";
    }
}

function section(string $title): void {
    echo "\n=== {$title} ===\n";
}

// ─── Effects tests ────────────────────────────────────────────────────────────

section('Effects::resolve()');

// 1. All 11 effects exist
ok(count(Effects::EFFECTS) === 11, '11 effects defined');

// 2. Every effect has hidden and visible keys (2 entries)
foreach (Effects::EFFECTS as $name => $pair) {
    ok(count($pair) === 2, "effect '{$name}' has [hidden, visible]");
}

// 3. Template substitution — no raw placeholders remain
foreach (Effects::EFFECTS as $name => $_) {
    $resolved = Effects::resolve($name, 40, 0.85);
    $serialized = json_encode($resolved);
    ok(
        !str_contains($serialized, '{d}') && !str_contains($serialized, '{s}') && !str_contains($serialized, '{s2}'),
        "effect '{$name}' — all placeholders resolved"
    );
}

// 4. zoom-out scale factor (s2 = 1/0.85 ≈ 1.176)
$zoomOut = Effects::resolve('zoom-out', 40, 0.85);
$transform = $zoomOut['hidden']['transform'] ?? '';
ok(str_contains($transform, '1.176'), "zoom-out s2 ≈ 1.176, got: {$transform}");

// 5. Custom distance and scale
$custom = Effects::resolve('fade-up', 80, 0.9);
ok(str_contains($custom['hidden']['transform'] ?? '', '80px'), "custom distance 80 in transform");

// ─── CSS Generator tests ──────────────────────────────────────────────────────

section('CSSGenerator::generate()');

$gen = new CSSGenerator();
$css = $gen->generate();

ok(strlen($css) > 500, 'CSS output is non-trivial');
ok(str_contains($css, 'LombokAnimate'), 'CSS includes version comment');
ok(str_contains($css, 'prefers-reduced-motion'), 'CSS includes reduced-motion media query');
ok(str_contains($css, 'transition:'), 'CSS includes transition rules');
ok(str_contains($css, 'opacity:0'), 'CSS includes hidden opacity for effects');
ok(str_contains($css, 'transition-duration'), 'CSS includes duration utilities');
ok(str_contains($css, 'transition-delay'), 'CSS includes delay utilities');
ok(str_contains($css, 'transition-timing-function'), 'CSS includes easing utilities');

// Duration values should be in seconds
ok(str_contains($css, '0.2s'), 'Duration 200ms → 0.2s');
ok(str_contains($css, '1.5s'), 'Duration 1500ms → 1.5s');

// ─── HtmlHelper tests ────────────────────────────────────────────────────────

section('HtmlHelper');

$html = new HtmlHelper();

// reveal()
$rev = $html->reveal('fade-up', 600, 200);
ok(str_contains($rev, 'data-la="reveal"'), 'reveal: data-la="reveal"');
ok(str_contains($rev, 'data-la-effect="fade-up"'), 'reveal: correct effect');
ok(str_contains($rev, 'data-la-delay="200"'), 'reveal: delay attribute');
ok(!str_contains($rev, 'data-la-delay="0"'), 'reveal: delay 0 not emitted');

// reveal with stagger
$revS = $html->reveal('fade-up', stagger: 80);
ok(str_contains($revS, 'data-la-stagger="80"'), 'reveal stagger: emitted');

// counter()
$cnt = $html->counter(1250, suffix: '+', separator: ',');
ok(str_contains($cnt, 'data-la="counter"'), 'counter: data-la="counter"');
ok(str_contains($cnt, 'data-la-to="1250"'), 'counter: to value');
ok(str_contains($cnt, 'data-la-suffix="+"'), 'counter: suffix');
ok(str_contains($cnt, 'data-la-separator=","'), 'counter: separator');
ok(!str_contains($cnt, 'data-la-from="0"'), 'counter: from 0 not emitted');

// XSS: special chars in suffix/prefix must be escaped
$xss = $html->counter(100, suffix: '<script>alert(1)</script>');
ok(!str_contains($xss, '<script>'), 'counter: suffix XSS escaped');
ok(str_contains($xss, '&lt;script&gt;'), 'counter: suffix correctly HTML-encoded');

// typewriter()
$tw = $html->typewriter(['Hello', 'World']);
ok(str_contains($tw, 'data-la="typewriter"'), 'typewriter: data-la');
ok(str_contains($tw, 'data-la-strings='), 'typewriter: strings attr');
ok(str_contains($tw, '"Hello"'), 'typewriter: first string in JSON');
ok(str_contains($tw, '"World"'), 'typewriter: second string in JSON');

// XSS: strings must be JSON-encoded properly
$twXss = $html->typewriter(['<script>alert(1)</script>']);
ok(!str_contains($twXss, '<script>'), 'typewriter: XSS in strings escaped');

// slider()
$sl = $html->slider(autoplay: 4000, effect: 'fade');
ok(str_contains($sl, 'data-la="slider"'), 'slider: data-la');
ok(str_contains($sl, 'data-la-autoplay="4000"'), 'slider: autoplay');
ok(str_contains($sl, 'data-la-effect="fade"'), 'slider: effect');
ok(!str_contains($sl, 'data-la-effect="slide"'), 'slider: default effect not emitted');

// parallax()
$par = $html->parallax(-0.3, 'x', 15.0);
ok(str_contains($par, 'data-la="parallax"'), 'parallax: data-la');
ok(str_contains($par, 'data-la-speed="-0.3"'), 'parallax: negative speed');
ok(str_contains($par, 'data-la-axis="x"'), 'parallax: axis');
ok(str_contains($par, 'data-la-rotate="15"'), 'parallax: rotate');

// criticalCSS()
$crit = $html->criticalCSS('fade-up');
ok(str_contains($crit, 'style='), 'criticalCSS: style attr');
ok(str_contains($crit, 'opacity:0'), 'criticalCSS: hidden opacity');
ok(str_contains($crit, 'transition:'), 'criticalCSS: transition');

// textSplit()
$ts = $html->textSplit('chars', 'wave', 60);
ok(str_contains($ts, 'data-la="text-split"'), 'textSplit: data-la');
ok(str_contains($ts, 'data-la-by="chars"'), 'textSplit: by');
ok(str_contains($ts, 'data-la-effect="wave"'), 'textSplit: effect');
ok(str_contains($ts, 'data-la-stagger="60"'), 'textSplit: stagger');

// ─── Facade tests ─────────────────────────────────────────────────────────────

section('LombokAnimate facade');

$la = new LombokAnimate();

// styleTag()
$tag = $la->styleTag();
ok(str_starts_with($tag, '<style'), 'styleTag: starts with <style');
ok(str_ends_with($tag, '</style>'), 'styleTag: ends with </style>');

// styleTag minified
$mini = $la->styleTag(minify: true);
ok(strlen($mini) < strlen($tag), 'styleTag minified: smaller than non-minified');
ok(!str_contains($mini, "\n\n"), 'styleTag minified: no double newlines');

// Facade proxies all helpers correctly
ok(str_contains($la->reveal('zoom-in'), 'zoom-in'), 'facade->reveal proxies correctly');
ok(str_contains($la->counter(500, suffix: 'K'), '500'), 'facade->counter proxies correctly');
ok(str_contains($la->slider(3000), '3000'), 'facade->slider proxies correctly');
ok(str_contains($la->parallax(0.5), '0.5'), 'facade->parallax proxies correctly');

// ─── Summary ──────────────────────────────────────────────────────────────────

echo "\n" . str_repeat('─', 50) . "\n";
$total = $pass + $fail;
echo "Tests: {$total}  |  ✓ {$pass} passed  |  ✗ {$fail} failed\n";

if ($fail > 0) {
    echo "\nFailed:\n";
    foreach ($errors as $e) echo "  • {$e}\n";
    exit(1);
}

echo "All tests passed ✓\n";
exit(0);
