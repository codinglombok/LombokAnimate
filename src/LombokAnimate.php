<?php
/**
 * LombokAnimate PHP Port
 *
 * Server-side counterpart to the JS library.
 * Generates:
 *  - CSS animation utility classes (no JS needed for basic effects)
 *  - HTML data-la-* attribute helpers
 *  - Server-side precomputed inline styles for above-the-fold content
 *  - Critical CSS extraction for animations
 *
 * @package     LombokAnimate
 * @version     0.1.0
 * @license     Apache-2.0
 * @author      codinglombok
 */

declare(strict_types=1);

namespace Lombok\Animate;

// ─── Effect definitions ───────────────────────────────────────────────────────

final class Effects
{
    /** Map of effect name → [hidden styles, visible styles] */
    public const EFFECTS = [
        'fade'       => [['opacity' => '0'],                              ['opacity' => '1']],
        'fade-up'    => [['opacity' => '0', 'transform' => 'translateY({d}px)'], ['opacity' => '1', 'transform' => 'translateY(0)']],
        'fade-down'  => [['opacity' => '0', 'transform' => 'translateY(-{d}px)'],['opacity' => '1', 'transform' => 'translateY(0)']],
        'fade-left'  => [['opacity' => '0', 'transform' => 'translateX({d}px)'], ['opacity' => '1', 'transform' => 'translateX(0)']],
        'fade-right' => [['opacity' => '0', 'transform' => 'translateX(-{d}px)'],['opacity' => '1', 'transform' => 'translateX(0)']],
        'zoom-in'    => [['opacity' => '0', 'transform' => 'scale({s})'],  ['opacity' => '1', 'transform' => 'scale(1)']],
        'zoom-out'   => [['opacity' => '0', 'transform' => 'scale({s2})'], ['opacity' => '1', 'transform' => 'scale(1)']],
        'flip-x'     => [['opacity' => '0', 'transform' => 'perspective(600px) rotateX(45deg)'], ['opacity' => '1', 'transform' => 'perspective(600px) rotateX(0deg)']],
        'flip-y'     => [['opacity' => '0', 'transform' => 'perspective(600px) rotateY(45deg)'], ['opacity' => '1', 'transform' => 'perspective(600px) rotateY(0deg)']],
        'blur-in'    => [['opacity' => '0', 'filter' => 'blur(12px)'],     ['opacity' => '1', 'filter' => 'blur(0px)']],
        'slide-up'   => [['transform' => 'translateY(100%)', 'overflow' => 'hidden'], ['transform' => 'translateY(0)']],
    ];

    public static function resolve(string $effect, float $distance = 40, float $scale = 0.85): array
    {
        $pair = self::EFFECTS[$effect] ?? self::EFFECTS['fade-up'];
        $s2 = number_format(1 / $scale, 3, '.', '');

        $resolve = static function (array $styles) use ($distance, $scale, $s2): array {
            return array_map(
                static fn($v) => str_replace(['{d}', '{s}', '{s2}'], [(string)$distance, (string)$scale, $s2], $v),
                $styles
            );
        };

        return [
            'hidden'  => $resolve($pair[0]),
            'visible' => $resolve($pair[1]),
        ];
    }
}

// ─── CSS Generator ────────────────────────────────────────────────────────────

final class CSSGenerator
{
    private string $prefix;
    private float  $defaultDuration;
    private string $defaultEasing;

    public function __construct(
        string $prefix = 'la',
        float  $defaultDuration = 0.6,
        string $defaultEasing   = 'cubic-bezier(0.16, 1, 0.3, 1)'
    ) {
        $this->prefix          = $prefix;
        $this->defaultDuration = $defaultDuration;
        $this->defaultEasing   = $defaultEasing;
    }

    /** Generate complete CSS for all effects */
    public function generate(array $options = []): string
    {
        $css  = $this->generateBase();
        $css .= $this->generateEffects($options);
        $css .= $this->generateUtilities();

        return $css;
    }

    /** Base rules: initial hidden states, transition setup */
    private function generateBase(): string
    {
        $dur    = $this->defaultDuration;
        $ease   = $this->defaultEasing;
        $prefix = $this->prefix;

        return <<<CSS
        /* LombokAnimate v0.1.0 — Generated CSS */

        [{$prefix}-la] {
          transition:
            opacity {$dur}s {$ease},
            transform {$dur}s {$ease},
            filter {$dur}s {$ease};
        }

        [{$prefix}-la][data-{$prefix}-revealed] {
          opacity: 1 !important;
          transform: none !important;
          filter: none !important;
        }

        @media (prefers-reduced-motion: reduce) {
          [{$prefix}-la],
          [{$prefix}-la] * {
            transition: none !important;
            animation: none !important;
          }
        }

        CSS;
    }

    /** Generate effect-specific hidden state rules */
    private function generateEffects(array $options = []): string
    {
        $prefix = $this->prefix;
        $css    = '';

        foreach (Effects::EFFECTS as $name => $_) {
            $styles = Effects::resolve($name);
            $hidden = $this->stylesToCSS($styles['hidden']);
            $css .= "[data-{$prefix}-effect=\"{$name}\"] { {$hidden} }\n";
        }

        return $css . "\n";
    }

    /** Duration/delay/easing utility classes */
    private function generateUtilities(): string
    {
        $prefix = $this->prefix;
        $css    = "/* Duration utilities */\n";

        $durations = [200, 300, 400, 500, 600, 700, 800, 900, 1000, 1200, 1500, 2000];
        foreach ($durations as $ms) {
            $s = $ms / 1000;
            $css .= "[data-{$prefix}-duration=\"{$ms}\"] { transition-duration: {$s}s; }\n";
        }

        $css .= "\n/* Delay utilities */\n";
        $delays = [0, 100, 200, 300, 400, 500, 600, 800, 1000];
        foreach ($delays as $ms) {
            $s = $ms / 1000;
            $css .= "[data-{$prefix}-delay=\"{$ms}\"] { transition-delay: {$s}s; }\n";
        }

        $css .= "\n/* Easing utilities */\n";
        $easings = [
            'ease-out'    => 'cubic-bezier(0.4, 0, 0.2, 1)',
            'ease-spring' => 'cubic-bezier(0.34, 1.56, 0.64, 1)',
            'ease-back'   => 'cubic-bezier(0.34, 1.56, 0.64, 1)',
            'linear'      => 'linear',
        ];
        foreach ($easings as $name => $value) {
            $css .= "[data-{$prefix}-easing=\"{$name}\"] { transition-timing-function: {$value}; }\n";
        }

        return $css;
    }

    private function stylesToCSS(array $styles): string
    {
        return implode(' ', array_map(
            static fn($prop, $val) => self::camelToKebab($prop) . ':' . $val . ';',
            array_keys($styles),
            $styles
        ));
    }

    private static function camelToKebab(string $str): string
    {
        return strtolower(preg_replace('/[A-Z]/', '-$0', $str) ?? $str);
    }
}

// ─── HTML helpers ─────────────────────────────────────────────────────────────

final class HtmlHelper
{
    private string $prefix;

    public function __construct(string $prefix = 'la')
    {
        $this->prefix = $prefix;
    }

    /**
     * Generate data-la-* attribute string for a reveal element.
     *
     * @example
     *   <div <?= $la->reveal('fade-up', delay: 200, stagger: 80) ?>>
     */
    public function reveal(
        string $effect    = 'fade-up',
        int    $duration  = 600,
        int    $delay     = 0,
        float  $distance  = 40,
        float  $scale     = 0.85,
        bool   $once      = true,
        int    $stagger   = 0
    ): string {
        $p    = $this->prefix;
        $once = $once ? 'true' : 'false';

        $attrs = [
            "data-{$p}=\"reveal\"",
            "data-{$p}-effect=\"{$effect}\"",
            "data-{$p}-duration=\"{$duration}\"",
        ];

        if ($delay > 0)    $attrs[] = "data-{$p}-delay=\"{$delay}\"";
        if ($stagger > 0)  $attrs[] = "data-{$p}-stagger=\"{$stagger}\"";
        if (!$once)        $attrs[] = "data-{$p}-once=\"false\"";
        if ($distance !== 40.0)  $attrs[] = "data-{$p}-distance=\"{$distance}\"";
        if ($scale !== 0.85)     $attrs[] = "data-{$p}-scale=\"{$scale}\"";

        return implode(' ', $attrs);
    }

    /**
     * Counter attributes.
     *
     * @example
     *   <span <?= $la->counter(1250, suffix: '+') ?>>1250+</span>
     */
    public function counter(
        int    $to,
        int    $from      = 0,
        int    $duration  = 1500,
        string $prefix    = '',
        string $suffix    = '',
        int    $decimals  = 0,
        string $separator = ','
    ): string {
        $p     = $this->prefix;
        $attrs = [
            "data-{$p}=\"counter\"",
            "data-{$p}-to=\"{$to}\"",
        ];

        if ($from)           $attrs[] = "data-{$p}-from=\"{$from}\"";
        if ($duration !== 1500) $attrs[] = "data-{$p}-duration=\"{$duration}\"";
        if ($prefix)         $attrs[] = "data-{$p}-prefix=\"" . htmlspecialchars($prefix, ENT_QUOTES) . "\"";
        if ($suffix)         $attrs[] = "data-{$p}-suffix=\"" . htmlspecialchars($suffix, ENT_QUOTES) . "\"";
        if ($decimals)       $attrs[] = "data-{$p}-decimals=\"{$decimals}\"";
        if ($separator !== ',') $attrs[] = "data-{$p}-separator=\"" . htmlspecialchars($separator, ENT_QUOTES) . "\"";

        return implode(' ', $attrs);
    }

    /**
     * Typewriter attributes.
     *
     * @example
     *   <span <?= $la->typewriter(['Hello', 'World', '!']) ?>></span>
     */
    public function typewriter(
        array  $strings,
        int    $speed       = 60,
        int    $deleteSpeed = 30,
        int    $pause       = 2000,
        string $cursor      = '|',
        bool   $loop        = true
    ): string {
        $p          = $this->prefix;
        $jsonStrings = htmlspecialchars(json_encode($strings, JSON_THROW_ON_ERROR), ENT_QUOTES);

        $attrs = [
            "data-{$p}=\"typewriter\"",
            "data-{$p}-strings='{$jsonStrings}'",
            "data-{$p}-speed=\"{$speed}\"",
        ];

        if ($deleteSpeed !== 30) $attrs[] = "data-{$p}-delete-speed=\"{$deleteSpeed}\"";
        if ($pause !== 2000)     $attrs[] = "data-{$p}-pause=\"{$pause}\"";
        if ($cursor !== '|')     $attrs[] = "data-{$p}-cursor=\"" . htmlspecialchars($cursor, ENT_QUOTES) . "\"";
        if (!$loop)              $attrs[] = "data-{$p}-loop=\"false\"";

        return implode(' ', $attrs);
    }

    /**
     * Slider attributes.
     *
     * @example
     *   <div <?= $la->slider(autoplay: 4000, effect: 'fade') ?>>
     */
    public function slider(
        int    $autoplay = 0,
        string $effect   = 'slide',
        bool   $dots     = true,
        bool   $arrows   = true,
        bool   $loop     = true,
        int    $duration = 500
    ): string {
        $p     = $this->prefix;
        $attrs = ["data-{$p}=\"slider\""];

        if ($autoplay > 0)        $attrs[] = "data-{$p}-autoplay=\"{$autoplay}\"";
        if ($effect !== 'slide')  $attrs[] = "data-{$p}-effect=\"{$effect}\"";
        if (!$dots)               $attrs[] = "data-{$p}-dots=\"false\"";
        if (!$arrows)             $attrs[] = "data-{$p}-arrows=\"false\"";
        if (!$loop)               $attrs[] = "data-{$p}-loop=\"false\"";
        if ($duration !== 500)    $attrs[] = "data-{$p}-duration=\"{$duration}\"";

        return implode(' ', $attrs);
    }

    /**
     * Parallax attributes.
     */
    public function parallax(float $speed = 0.3, string $axis = 'y', ?float $rotate = null): string
    {
        $p     = $this->prefix;
        $attrs = ["data-{$p}=\"parallax\"", "data-{$p}-speed=\"{$speed}\""];

        if ($axis !== 'y')     $attrs[] = "data-{$p}-axis=\"{$axis}\"";
        if ($rotate !== null)  $attrs[] = "data-{$p}-rotate=\"{$rotate}\"";

        return implode(' ', $attrs);
    }

    /**
     * Text split attributes.
     */
    public function textSplit(
        string $by     = 'words',
        string $effect = 'fade-up',
        int    $stagger = 40
    ): string {
        $p = $this->prefix;
        return implode(' ', [
            "data-{$p}=\"text-split\"",
            "data-{$p}-by=\"{$by}\"",
            "data-{$p}-effect=\"{$effect}\"",
            "data-{$p}-stagger=\"{$stagger}\"",
        ]);
    }

    /**
     * Render inline critical CSS for above-the-fold elements
     * (avoids FOUC before JS loads).
     */
    public function criticalCSS(string $effect = 'fade-up', float $duration = 0.6): string
    {
        $styles = Effects::resolve($effect);
        $hidden = $this->arrayToInlineStyle($styles['hidden']);
        $easing = 'cubic-bezier(0.16,1,0.3,1)';

        return "style=\"{$hidden} transition:all {$duration}s {$easing};\"";
    }

    private function arrayToInlineStyle(array $styles): string
    {
        return implode(' ', array_map(
            static fn($k, $v) => $k . ':' . $v . ';',
            array_keys($styles),
            $styles
        ));
    }
}

// ─── Facade ───────────────────────────────────────────────────────────────────

final class LombokAnimate
{
    private CSSGenerator $css;
    private HtmlHelper   $html;

    public function __construct(string $prefix = 'la')
    {
        $this->css  = new CSSGenerator($prefix);
        $this->html = new HtmlHelper($prefix);
    }

    /** Generate complete CSS. Minify with $minify=true. */
    public function css(bool $minify = false): string
    {
        $css = $this->css->generate();
        if ($minify) {
            $css = preg_replace('/\s+/', ' ', $css) ?? $css;
            $css = preg_replace('/\s*([{}:;,])\s*/', '$1', $css) ?? $css;
            $css = trim($css);
        }
        return $css;
    }

    /** Output a <style> tag with generated CSS */
    public function styleTag(bool $minify = false): string
    {
        return '<style id="lombokanimate-css">' . $this->css($minify) . '</style>';
    }

    /** Proxy HTML helper methods */
    public function reveal(string $effect = 'fade-up', int $duration = 600, int $delay = 0, float $distance = 40, float $scale = 0.85, bool $once = true, int $stagger = 0): string
    {
        return $this->html->reveal($effect, $duration, $delay, $distance, $scale, $once, $stagger);
    }

    public function counter(int $to, int $from = 0, int $duration = 1500, string $prefix = '', string $suffix = '', int $decimals = 0, string $separator = ','): string
    {
        return $this->html->counter($to, $from, $duration, $prefix, $suffix, $decimals, $separator);
    }

    public function typewriter(array $strings, int $speed = 60, int $deleteSpeed = 30, int $pause = 2000, string $cursor = '|', bool $loop = true): string
    {
        return $this->html->typewriter($strings, $speed, $deleteSpeed, $pause, $cursor, $loop);
    }

    public function slider(int $autoplay = 0, string $effect = 'slide', bool $dots = true, bool $arrows = true, bool $loop = true, int $duration = 500): string
    {
        return $this->html->slider($autoplay, $effect, $dots, $arrows, $loop, $duration);
    }

    public function parallax(float $speed = 0.3, string $axis = 'y', ?float $rotate = null): string
    {
        return $this->html->parallax($speed, $axis, $rotate);
    }

    public function textSplit(string $by = 'words', string $effect = 'fade-up', int $stagger = 40): string
    {
        return $this->html->textSplit($by, $effect, $stagger);
    }

    public function criticalCSS(string $effect = 'fade-up', float $duration = 0.6): string
    {
        return $this->html->criticalCSS($effect, $duration);
    }
}
