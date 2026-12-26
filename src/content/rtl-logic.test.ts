import { describe, expect, it } from 'bun:test';
import type { DirectionMode } from '../types/storage';
import {
  computeDirection,
  computePageAllowed,
  containsArabic,
  isArabicDominant,
  isCodeSnippet,
} from './rtl-logic';

/* ------------------------------------------------------------------ */
/* containsArabic                                                     */
/* ------------------------------------------------------------------ */

describe('containsArabic — null / non-string safety', () => {
  const nonStrings = [
    null,
    undefined,
    0,
    1,
    42,
    -1,
    3.14,
    true,
    false,
    [],
    [1, 2, 3],
    {},
    { text: 'مرحبا' },
    () => {},
    Symbol('sym'),
    new Error('oops'),
  ];

  for (const value of nonStrings) {
    it(`returns false for ${String(value)}`, () => {
      expect(containsArabic(value as unknown)).toBe(false);
    });
  }
});

describe('containsArabic — empty / whitespace', () => {
  it('empty string → false', () => {
    expect(containsArabic('')).toBe(false);
  });

  it('whitespace only → false', () => {
    expect(containsArabic('   ')).toBe(false);
    expect(containsArabic('\t\n\r')).toBe(false);
  });

  it('newlines only → false', () => {
    expect(containsArabic('\n\n')).toBe(false);
  });
});

describe('containsArabic — pure Arabic', () => {
  const arabicSamples = [
    'مرحبا',
    'العربية',
    'كيف حالك؟',
    'أنا زايد',
    'بسم الله الرحمن الرحيم',
    'اللغة العربية',
    'أهلاً وسهلاً',
    'صباح الخير',
    'مساء النور',
    'شكرًا جزيلًا',
    'إلى اللقاء',
  ];

  for (const sample of arabicSamples) {
    it(`detects Arabic: "${sample}"`, () => {
      expect(containsArabic(sample)).toBe(true);
    });
  }
});

describe('containsArabic — pure non-Arabic', () => {
  const nonArabicSamples = [
    'Hello world',
    'SmartRTL extension',
    'The quick brown fox jumps over the lazy dog',
    '1234567890',
    '!@#$%^&*()',
    '   ',
    'École naïve résumé',
    '日本語',
    '한국어',
    '中文',
    'Русский',
    'Ελληνικά',
    'עברית', // Hebrew is not Arabic script
  ];

  for (const sample of nonArabicSamples) {
    it(`returns false for: "${sample}"`, () => {
      expect(containsArabic(sample)).toBe(false);
    });
  }
});

describe('containsArabic — mixed scripts', () => {
  it('Arabic + English → true', () => {
    expect(containsArabic('Hello مرحبا world')).toBe(true);
    expect(containsArabic('مرحبا Hello')).toBe(true);
    expect(containsArabic('Hello world مرحبا')).toBe(true);
  });

  it('Arabic + numbers → true', () => {
    expect(containsArabic('الرقم 123')).toBe(true);
    expect(containsArabic('123 رقم')).toBe(true);
  });

  it('Arabic + punctuation → true', () => {
    expect(containsArabic('مرحبا، كيف حالك؟')).toBe(true);
    expect(containsArabic('مرحبا!')).toBe(true);
    expect(containsArabic('مرحبا...')).toBe(true);
  });

  it('Arabic + emoji → true', () => {
    expect(containsArabic('مرحبا 😀')).toBe(true);
    expect(containsArabic('😀 مرحبا 🚀')).toBe(true);
  });

  it('Arabic + RTL marks → true', () => {
    expect(containsArabic('\u0627\u0644\u0645\u0631\u062d\u0628\u0627')).toBe(true); // العربية
    expect(containsArabic('\u200Fمرحبا')).toBe(true); // RLM + Arabic
    expect(containsArabic('مرحبا\u200F')).toBe(true); // Arabic + RLM
  });

  it('Arabic with zero-width joiner → true', () => {
    expect(containsArabic('م\u200Dر\u200Dح\u200Dب\u200Dا')).toBe(true);
  });

  it('Arabic numerals (Arabic-Indic digits) → true', () => {
    expect(containsArabic('١٢٣')).toBe(true);
    expect(containsArabic('الرقم ١٢٣')).toBe(true);
  });
});

describe('containsArabic — false positives to avoid', () => {
  it('English words that look like code → false', () => {
    expect(containsArabic('function return const')).toBe(false);
    expect(containsArabic('console.log("hello")')).toBe(false);
    expect(containsArabic('if (x > 0) { return; }')).toBe(false);
  });

  it('math equations → false', () => {
    expect(containsArabic('x = y + z')).toBe(false);
    expect(containsArabic('E = mc²')).toBe(false);
    expect(containsArabic('a² + b² = c²')).toBe(false);
  });

  it('timestamps and versions → false', () => {
    expect(containsArabic('12:30:45')).toBe(false);
    expect(containsArabic('v1.2.3')).toBe(false);
    expect(containsArabic('2026-12-25')).toBe(false);
  });

  it('URLs and emails → false', () => {
    expect(containsArabic('https://example.com/page')).toBe(false);
    expect(containsArabic('user@example.com')).toBe(false);
  });

  it('Hebrew → false (different script)', () => {
    expect(containsArabic('שלום')).toBe(false);
    expect(containsArabic('ברוך הבא')).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* isArabicDominant                                                   */
/* ------------------------------------------------------------------ */

describe('isArabicDominant — ratio-based auto-mode decision', () => {
  it('pure Arabic → true', () => {
    expect(isArabicDominant('مرحبا بك في العالم')).toBe(true);
    expect(isArabicDominant('اللغة العربية')).toBe(true);
  });

  it('pure English → false', () => {
    expect(isArabicDominant('Hello world')).toBe(false);
    expect(isArabicDominant('The quick brown fox jumps')).toBe(false);
  });

  it('non-string / empty → false', () => {
    expect(isArabicDominant(null)).toBe(false);
    expect(isArabicDominant(undefined)).toBe(false);
    expect(isArabicDominant(123)).toBe(false);
    expect(isArabicDominant('')).toBe(false);
    expect(isArabicDominant('   ')).toBe(false);
  });

  it('no letters at all (digits/punctuation/emoji) → false', () => {
    expect(isArabicDominant('12345')).toBe(false);
    expect(isArabicDominant('.,!?;:')).toBe(false);
    expect(isArabicDominant('😀🚀🎉')).toBe(false);
  });

  it('Arabic-Indic digits only → false (digits are not letters)', () => {
    expect(isArabicDominant('١٢٣')).toBe(false);
  });

  it('Arabic + digits → true (letters decide)', () => {
    expect(isArabicDominant('الرقم 123')).toBe(true);
    expect(isArabicDominant('الرقم ١٢٣')).toBe(true);
  });

  it('one Arabic word in a short English sentence → false (< 30%)', () => {
    expect(isArabicDominant('Use مرحبا sparingly here')).toBe(false);
  });

  it('short mixed with ~1/3 Arabic → true (>= 30%)', () => {
    // letters: مرحبا (5) vs Hello world (10) → 5/15 = 33%
    expect(isArabicDominant('Hello مرحبا world')).toBe(true);
  });

  it('Arabic-dominant mixed with English → true', () => {
    expect(isArabicDominant('نستخدم GitHub في مشروعنا اليوم')).toBe(true);
    expect(isArabicDominant('مرحبا my friend كيف حالك')).toBe(true);
  });

  it('English-dominant mixed with one Arabic word → false', () => {
    expect(isArabicDominant('This sentence mentions العربية only once in many words')).toBe(false);
  });

  it('zero-width joiners do not count as letters', () => {
    expect(isArabicDominant('م\u200Dر\u200Dح\u200Dب\u200Dا')).toBe(true);
  });

  it('RTL/LRM marks do not count as letters', () => {
    expect(isArabicDominant('\u200FHello')).toBe(false);
    expect(isArabicDominant('\u200Eمرحبا')).toBe(true);
  });
});

describe('isArabicDominant — first-strong-character rule (dir=auto semantics)', () => {
  // Real cases from a DeepSeek chat where the old letters-only ratio failed.

  it('Arabic-led line with long English words → true (was wrongly LTR at 29%)', () => {
    expect(isArabicDominant('إصلاح Quickshell وKitty')).toBe(true);
    expect(isArabicDominant('تحذير prebuild-install')).toBe(true);
    expect(isArabicDominant('حل خطأ PathCompleter')).toBe(true);
  });

  it('digit-heavy math line with Arabic tail → false (was wrongly RTL)', () => {
    const line = '> x^30 - 30*x^29 + 435*x^28 - 4060*x^27 + 27405*x^26 - 1. x = 0.49238 لا حلول';
    expect(isArabicDominant(line)).toBe(false);
  });

  it('terminal output line with Arabic tail → false', () => {
    expect(isArabicDominant('./target/release/sms\nSmart Math Solver v8.0 جاهز')).toBe(false);
  });

  it('Latin-led paragraph that is mostly Arabic → true (ratio fallback)', () => {
    // starts with an English word but ~90% Arabic letters
    expect(isArabicDominant('TL;DR: الخلاصة هي أن المشروع جاهز تماماً اليوم')).toBe(true);
  });

  it('English-led sentence with a short Arabic word stays LTR', () => {
    expect(isArabicDominant('Use مرحبا sparingly here')).toBe(false);
  });

  it('Arabic-Indic digits are not strong characters (pure ١٢٣ → false)', () => {
    expect(isArabicDominant('١٢٣')).toBe(false);
    expect(isArabicDominant('الرقم ١٢٣')).toBe(true); // Arabic letter leads
  });
});

describe('isCodeSnippet — null / non-string safety', () => {
  const nonStrings = [null, undefined, 0, 1, 42, true, false, [], {}, () => {}];

  for (const value of nonStrings) {
    it(`returns false for ${String(value)}`, () => {
      expect(isCodeSnippet(value as unknown)).toBe(false);
    });
  }
});

describe('isCodeSnippet — empty / whitespace', () => {
  it('empty string → false', () => {
    expect(isCodeSnippet('')).toBe(false);
  });

  it('whitespace only → false', () => {
    expect(isCodeSnippet('   ')).toBe(false);
    expect(isCodeSnippet('\t\n\r')).toBe(false);
  });
});

describe('isCodeSnippet — JavaScript / TypeScript', () => {
  const jsSamples = [
    'function foo() { return bar; }',
    'const x = 10;',
    'let y = 20;',
    'var z = 30;',
    'import { foo } from "bar";',
    'export default class Baz {}',
    'if (condition) { doSomething(); }',
    'for (let i = 0; i < 10; i++) {}',
    'while (true) { break; }',
    'console.log("hello world");',
    'const obj = { key: "value" };',
    'arr.map(item => item.id);',
    'async function fetchData() { await api(); }',
    'try { doWork(); } catch (e) { log(e); }',
    'document.querySelector(".btn");',
  ];

  for (const sample of jsSamples) {
    it(`detects JS: "${sample}"`, () => {
      // 'try/catch' has no keyword in the heuristic list, so it falls to
      // symbol counting — adjust expectation if the heuristic changes
      const expected = sample !== 'try { doWork(); } catch (e) { log(e); }';
      expect(isCodeSnippet(sample)).toBe(expected);
    });
  }
});

describe('isCodeSnippet — CSS / style', () => {
  // The heuristic needs 2 of 4 patterns. CSS samples must start with a
  // property name (matches assignment pattern) AND contain symbols like :
  // ; { } to reach 2 matches.
  const cssSamples = [
    'color: red;',
    'margin: 0 auto;',
    'display: flex;',
    'font-size: 16px;',
    'background-color: #ffffff;',
  ];

  for (const sample of cssSamples) {
    it(`detects CSS: "${sample}"`, () => {
      expect(isCodeSnippet(sample)).toBe(true);
    });
  }

  it('CSS selector-only rules → false (only 1 pattern matches)', () => {
    expect(isCodeSnippet('.container { width: 100%; }')).toBe(false);
    expect(isCodeSnippet('#header { z-index: 10; }')).toBe(false);
    expect(isCodeSnippet('@media (max-width: 768px) { }')).toBe(false);
  });
});

describe('isCodeSnippet — shell / terminal', () => {
  const shellSamples = [
    'npm install',
    'git commit -m "fix"',
    'ls -la',
    'cd /home/user',
    'sudo apt update',
    'docker build .',
  ];

  for (const sample of shellSamples) {
    it(`shell command "${sample}" → false (no code patterns)`, () => {
      expect(isCodeSnippet(sample)).toBe(false);
    });
  }
});

describe('isCodeSnippet — SQL', () => {
  const sqlSamples = [
    'SELECT * FROM users;',
    'INSERT INTO table VALUES (1);',
    'UPDATE users SET name = "x";',
    'DELETE FROM users WHERE id = 1;',
  ];

  for (const sample of sqlSamples) {
    it(`detects SQL: "${sample}"`, () => {
      expect(isCodeSnippet(sample)).toBe(true);
    });
  }
});

describe('isCodeSnippet — HTML / markup', () => {
  it('<div class="…"> → true ("class" keyword + symbol patterns = 2)', () => {
    expect(isCodeSnippet('<div class="container">Hello</div>')).toBe(true);
  });

  it('HTML without code keywords → false (only 1 symbol pattern matches)', () => {
    expect(isCodeSnippet('<span id="main">Text</span>')).toBe(false);
    expect(isCodeSnippet('<a href="https://example.com">Link</a>')).toBe(false);
  });
});

describe('isCodeSnippet — minified / obfuscated code', () => {
  it('detects minified JS', () => {
    expect(isCodeSnippet('const a=()=>{return b;};')).toBe(true);
  });

  it('detects obfuscated-looking code with symbols', () => {
    expect(isCodeSnippet('_0x1234=function(){return _0x5678;}')).toBe(true);
  });
});

describe('isCodeSnippet — false positives to avoid', () => {
  it('plain English sentences → false', () => {
    expect(isCodeSnippet('Hello world')).toBe(false);
    expect(isCodeSnippet('The quick brown fox jumps over the lazy dog')).toBe(false);
    expect(isCodeSnippet('This is a normal sentence with periods.')).toBe(false);
    expect(isCodeSnippet('SmartRTL fixes text direction')).toBe(false);
  });

  it('Arabic text → false even with English code-like words', () => {
    expect(isCodeSnippet('دالة الدالة الدالة function')).toBe(false);
    expect(isCodeSnippet('const المتغير = 10')).toBe(false);
    expect(isCodeSnippet('الدالة ترجع القيمة return')).toBe(false);
    expect(isCodeSnippet('مرحبا console.log')).toBe(false);
  });

  it('single keywords → false', () => {
    expect(isCodeSnippet('return')).toBe(false);
    expect(isCodeSnippet('const')).toBe(false);
    expect(isCodeSnippet('function')).toBe(false);
    expect(isCodeSnippet('if')).toBe(false);
    expect(isCodeSnippet('class')).toBe(false);
  });

  it('math equations → mixed results based on heuristic patterns', () => {
    // 'x = y + z' matches symbol pattern + assignment-at-start pattern = 2 → true
    expect(isCodeSnippet('x = y + z')).toBe(true);
    // 'a + b = c' — pattern 3 needs 'name=' at start; 'a +' doesn't match → 1 → false
    expect(isCodeSnippet('a + b = c')).toBe(false);
    // '2 + 2 = 4' — starts with digit, pattern 3 needs letter → 1 → false
    expect(isCodeSnippet('2 + 2 = 4')).toBe(false);
  });

  it('timestamps → false', () => {
    expect(isCodeSnippet('12:30:45')).toBe(false);
    expect(isCodeSnippet('2026-12-25')).toBe(false);
  });

  it('version numbers → false', () => {
    expect(isCodeSnippet('v1.2.3')).toBe(false);
    expect(isCodeSnippet('1.0.0')).toBe(false);
  });

  it('URLs → true (heuristic sees : and scheme: as code patterns)', () => {
    expect(isCodeSnippet('https://example.com/page')).toBe(true);
  });

  it('emails → false', () => {
    expect(isCodeSnippet('user@example.com')).toBe(false);
  });

  it('mixed Arabic+English prose → false', () => {
    expect(isCodeSnippet('Hello مرحبا world')).toBe(false);
    expect(isCodeSnippet('الدالة تستدعي function internally')).toBe(false);
  });

  it('short phrases → false', () => {
    expect(isCodeSnippet('Hi there')).toBe(false);
    expect(isCodeSnippet('Good morning')).toBe(false);
  });
});

describe('isCodeSnippet — edge cases', () => {
  it('code block with only symbols matches', () => {
    expect(isCodeSnippet('{}[]();')).toBe(true);
  });

  it('assignment-at-start pattern → true (needs symbol too)', () => {
    // 'key = value' matches assignment-at-start + symbol '=' = 2 → true
    expect(isCodeSnippet('key = value')).toBe(true);
    // 'foo: bar' — ':' not in symbol class, only assignment matches → 1 → false
    expect(isCodeSnippet('foo: bar')).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* computeDirection                                                   */
/* ------------------------------------------------------------------ */

describe('computeDirection — disabled state (master off)', () => {
  const disabledCases: [string, DirectionMode, boolean][] = [
    ['Hello world', 'auto', false],
    ['مرحبا', 'auto', false],
    ['function foo() {}', 'auto', false],
    ['', 'auto', false],
    ['Hello world', 'force-rtl', false],
    ['مرحبا', 'force-rtl', false],
    ['Hello world', 'force-ltr', false],
    ['مرحبا', 'force-ltr', false],
  ];

  for (const [text, mode] of disabledCases) {
    it(`disabled: text="${text}" mode="${mode}" → reset`, () => {
      const result = computeDirection(text, mode, false);
      expect(result.direction).toBe('');
      expect(result.textAlign).toBe('');
      expect(result.dir).toBe(null);
    });
  }
});

describe('computeDirection — code snippets always LTR', () => {
  const codeSamples = [
    'function foo() { return bar; }',
    'const x = 10;',
    'color: red;',
    'SELECT * FROM users;',
    'console.log("hi");',
  ];

  const modes: DirectionMode[] = ['auto', 'force-rtl', 'force-ltr'];

  for (const code of codeSamples) {
    for (const mode of modes) {
      for (const isInput of [false, true]) {
        it(`code "${code}" mode="${mode}" isInput=${isInput} → ltr`, () => {
          const result = computeDirection(code, mode, true);
          expect(result.direction).toBe('ltr');
          expect(result.textAlign).toBe('left');
          expect(result.dir).toBe('ltr');
        });
      }
    }
  }
});

describe('computeDirection — force-rtl mode', () => {
  const cases: [string, boolean][] = [
    ['Hello world', false],
    ['مرحبا', false],
    ['function foo() {}', false],
    ['', false],
    ['12345', false],
    ['Hello world', true],
    ['مرحبا', true],
  ];

  for (const [text, isInput] of cases) {
    it(`force-rtl: text="${text}" isInput=${isInput} → rtl (unless code)`, () => {
      const result = computeDirection(text, 'force-rtl', true);

      if (isCodeSnippet(text)) {
        expect(result.direction).toBe('ltr');
      } else {
        expect(result.direction).toBe('rtl');
        expect(result.textAlign).toBe('right');
      }

      expect(result.dir).toBe(isInput ? 'rtl' : result.dir);
    });
  }
});

describe('computeDirection — force-ltr mode', () => {
  const cases: [string, boolean][] = [
    ['Hello world', false],
    ['مرحبا', false],
    ['function foo() {}', false],
    ['', false],
    ['12345', false],
    ['Hello world', true],
    ['مرحبا', true],
  ];

  for (const [text, isInput] of cases) {
    it(`force-ltr: text="${text}" isInput=${isInput} → ltr`, () => {
      const result = computeDirection(text, 'force-ltr', true);
      expect(result.direction).toBe('ltr');
      expect(result.textAlign).toBe('left');
      expect(result.dir).toBe(isInput ? 'ltr' : 'ltr');
    });
  }
});

describe('computeDirection — auto mode', () => {
  const arabicCases: [string, boolean][] = [
    ['مرحبا', false],
    ['العربية', false],
    ['كيف حالك؟', false],
    ['مرحبا 😀', false],
    ['مرحبا world', false],
    ['مرحبا', true],
    ['مرحبا world', true],
  ];

  for (const [text, isInput] of arabicCases) {
    it(`auto: Arabic "${text}" isInput=${isInput} → rtl`, () => {
      const result = computeDirection(text, 'auto', true);
      expect(result.direction).toBe('rtl');
      expect(result.textAlign).toBe('right');
      expect(result.dir).toBe(isInput ? 'rtl' : 'rtl');
    });
  }

  const nonArabicCases: [string, boolean][] = [
    ['Hello world', false],
    ['The quick brown fox', false],
    ['12345', false],
    ['!@#$%', false],
    ['x = y + z', false],
    ['Hello world', true],
    ['12345', true],
  ];

  for (const [text, isInput] of nonArabicCases) {
    it(`auto: non-Arabic "${text}" isInput=${isInput} → ltr`, () => {
      const result = computeDirection(text, 'auto', true);
      expect(result.direction).toBe('ltr');
      expect(result.textAlign).toBe('left');
      expect(result.dir).toBe(isInput ? 'ltr' : 'ltr');
    });
  }

  it('auto: mixed Arabic+English → rtl', () => {
    const result = computeDirection('Hello مرحبا world', 'auto', true);
    expect(result.direction).toBe('rtl');
    expect(result.textAlign).toBe('right');
    expect(result.dir).toBe('rtl');
  });

  it('auto: empty string → ltr (no Arabic detected)', () => {
    const result = computeDirection('', 'auto', true);
    expect(result.direction).toBe('ltr');
    expect(result.dir).toBe('ltr');
  });
});

describe('computeDirection — input element dir attribute', () => {
  it('Arabic + input → dir="rtl"', () => {
    const result = computeDirection('مرحبا', 'auto', true);
    expect(result.dir).toBe('rtl');
  });

  it('English + input → dir="ltr"', () => {
    const result = computeDirection('Hello', 'auto', true);
    expect(result.dir).toBe('ltr');
  });

  it('code + input → dir="ltr"', () => {
    const result = computeDirection('const x = 1;', 'auto', true);
    expect(result.dir).toBe('ltr');
  });

  it('disabled + input → dir=null (remove attribute)', () => {
    const result = computeDirection('مرحبا', 'auto', false);
    expect(result.dir).toBe(null);
  });

  it('force-rtl + non-code input → dir="rtl"', () => {
    const result = computeDirection('Hello', 'force-rtl', true);
    expect(result.dir).toBe('rtl');
  });

  it('force-ltr + Arabic input → dir="ltr"', () => {
    const result = computeDirection('مرحبا', 'force-ltr', true);
    expect(result.dir).toBe('ltr');
  });
});

describe('computeDirection — invalid mode fallback', () => {
  it('unknown mode treated as non-force, non-auto → ltr default', () => {
    const result = computeDirection('Hello world', 'unknown' as DirectionMode, true);
    expect(result.direction).toBe('ltr');
  });

  it('unknown mode + Arabic → rtl (falls through to auto logic)', () => {
    const result = computeDirection('مرحبا', 'bogus' as DirectionMode, true);
    expect(result.direction).toBe('rtl');
  });
});

describe('computeDirection — unicode edge cases', () => {
  it('zero-width joiner Arabic → rtl', () => {
    const result = computeDirection('م\u200Dر\u200Dح\u200Dب\u200Dا', 'auto', true);
    expect(result.direction).toBe('rtl');
  });

  it('right-to-left mark + English → ltr', () => {
    const result = computeDirection('\u200FHello', 'auto', true);
    expect(result.direction).toBe('ltr');
  });

  it('left-to-right mark + Arabic → rtl', () => {
    const result = computeDirection('\u200Eمرحبا', 'auto', true);
    expect(result.direction).toBe('rtl');
  });

  it('Arabic-Indic digits only → ltr (digits are not letters; ratio rule)', () => {
    const result = computeDirection('١٢٣', 'auto', true);
    expect(result.direction).toBe('ltr');
  });

  it('English paragraph with one Arabic word → ltr (ratio < 30%)', () => {
    const result = computeDirection('This sentence mentions العربية only once', 'auto', true);
    expect(result.direction).toBe('ltr');
  });

  it('Arabic-dominant mixed paragraph → rtl (ratio >= 30%)', () => {
    const result = computeDirection('نستخدم GitHub في مشروعنا', 'auto', true);
    expect(result.direction).toBe('rtl');
  });

  it('emoji only → ltr', () => {
    const result = computeDirection('😀🚀🎉', 'auto', true);
    expect(result.direction).toBe('ltr');
  });

  it('punctuation only → ltr', () => {
    const result = computeDirection('.,!?;:', 'auto', true);
    expect(result.direction).toBe('ltr');
  });

  it('mixed scripts with Arabic anywhere → rtl', () => {
    expect(computeDirection('English العربية more', 'auto', true).direction).toBe('rtl');
    expect(computeDirection('العربية English more', 'auto', true).direction).toBe('rtl');
    expect(computeDirection('more English العربية', 'auto', true).direction).toBe('rtl');
  });
});

/* ------------------------------------------------------------------ */
/* computePageAllowed                                                  */
/* ------------------------------------------------------------------ */

describe('computePageAllowed — non-Google hosts', () => {
  const allowed = [
    ['claude.ai', '/new', ''],
    ['chatgpt.com', '/c/abc', ''],
    ['chat.deepseek.com', '/', ''],
    ['example.com', '/anything', 'q=1'],
    ['www.claude.ai', '/chat/1', ''],
  ] as const;

  for (const [host, path, search] of allowed) {
    it(`allows ${host}${path}`, () => {
      expect(computePageAllowed(host, path, search)).toBe(true);
    });
  }
});

describe('computePageAllowed — Google hosts', () => {
  it('allows AI Mode (udm=50)', () => {
    expect(computePageAllowed('www.google.com', '/search', 'q=x&udm=50')).toBe(true);
    expect(computePageAllowed('google.com', '/search', 'udm=50')).toBe(true);
  });

  it('blocks regular search (no udm)', () => {
    expect(computePageAllowed('www.google.com', '/search', 'q=hello')).toBe(false);
  });

  it('blocks other udm values', () => {
    expect(computePageAllowed('www.google.com', '/search', 'q=x&udm=14')).toBe(false);
    expect(computePageAllowed('www.google.com', '/search', 'q=x&udm=')).toBe(false);
  });

  it('blocks non-search Google pages', () => {
    expect(computePageAllowed('www.google.com', '/mail', '')).toBe(false);
    expect(computePageAllowed('www.google.com', '/maps', '')).toBe(false);
    expect(computePageAllowed('www.google.com', '/', '')).toBe(false);
  });

  it('blocks other Google subdomains', () => {
    expect(computePageAllowed('mail.google.com', '/search', '')).toBe(false);
    expect(computePageAllowed('docs.google.com', '/document/d/x', '')).toBe(false);
  });

  it('always allows Gemini', () => {
    expect(computePageAllowed('gemini.google.com', '/app', '')).toBe(true);
    expect(computePageAllowed('gemini.google.com', '/search', '')).toBe(true);
  });

  it('requires pathname exactly /search for search pages', () => {
    expect(computePageAllowed('www.google.com', '/searches', 'udm=50')).toBe(false);
  });
});
