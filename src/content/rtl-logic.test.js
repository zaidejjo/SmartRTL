import { describe, it, expect } from 'bun:test';
import { computeDirection, isCodeSnippet, containsArabic, ARABIC_REGEX } from './rtl-logic.js';

describe('containsArabic', () => {
  it('returns false for empty string', () => {
    expect(containsArabic('')).toBe(false);
  });

  it('returns false for non-string', () => {
    expect(containsArabic(null)).toBe(false);
    expect(containsArabic(undefined)).toBe(false);
    expect(containsArabic(123)).toBe(false);
  });

  it('returns true for Arabic text', () => {
    expect(containsArabic('مرحبا')).toBe(true);
    expect(containsArabic('العربية')).toBe(true);
  });

  it('returns false for English text', () => {
    expect(containsArabic('Hello world')).toBe(false);
    expect(containsArabic('SmartRTL extension')).toBe(false);
  });

  it('returns true for mixed Arabic+English', () => {
    expect(containsArabic('Hello مرحبا world')).toBe(true);
  });

  it('returns false for numbers only', () => {
    expect(containsArabic('12345')).toBe(false);
  });
});

describe('isCodeSnippet', () => {
  it('returns false for empty string', () => {
    expect(isCodeSnippet('')).toBe(false);
  });

  it('returns false for non-string', () => {
    expect(isCodeSnippet(null)).toBe(false);
    expect(isCodeSnippet(undefined)).toBe(false);
  });

  it('detects JavaScript function', () => {
    expect(isCodeSnippet('function foo() { return bar; }')).toBe(true);
  });

  it('detects const declaration', () => {
    expect(isCodeSnippet('const x = 10;')).toBe(true);
  });

  it('detects console.log', () => {
    expect(isCodeSnippet('console.log("hello")')).toBe(true);
  });

  it('detects CSS-like rules', () => {
    expect(isCodeSnippet('color: red;')).toBe(true);
  });

  it('returns false for plain English sentence', () => {
    expect(isCodeSnippet('Hello world, this is a test')).toBe(false);
  });

  it('returns false for Arabic text even with code-like words', () => {
    expect(isCodeSnippet('دالة الدالة الدالة function')).toBe(false);
  });

  it('returns false for short single word', () => {
    expect(isCodeSnippet('return')).toBe(false);
  });

  it('returns false for plain sentence', () => {
    expect(isCodeSnippet('the quick brown fox jumps')).toBe(false);
  });
});

describe('computeDirection', () => {
  it('resets styles when disabled', () => {
    const result = computeDirection('Hello world', 'auto', false, false);
    expect(result.direction).toBe('');
    expect(result.textAlign).toBe('');
    expect(result.dir).toBe(null);
  });

  it('resets styles when disabled (input)', () => {
    const result = computeDirection('Hello world', 'auto', false, true);
    expect(result.dir).toBe(null);
  });

  it('forces code snippet to ltr in any mode', () => {
    const code = 'function foo() { return 1; }';
    expect(computeDirection(code, 'force-rtl', true, false).direction).toBe('ltr');
    expect(computeDirection(code, 'force-ltr', true, false).direction).toBe('ltr');
    expect(computeDirection(code, 'auto', true, false).direction).toBe('ltr');
  });

  it('force-rtl sets rtl', () => {
    const result = computeDirection('Hello world', 'force-rtl', true, false);
    expect(result.direction).toBe('rtl');
    expect(result.textAlign).toBe('right');
    expect(result.dir).toBe('rtl');
  });

  it('force-ltr sets ltr', () => {
    const result = computeDirection('مرحبا', 'force-ltr', true, false);
    expect(result.direction).toBe('ltr');
    expect(result.textAlign).toBe('left');
    expect(result.dir).toBe('ltr');
  });

  it('auto mode: Arabic text → rtl', () => {
    const result = computeDirection('مرحبا بالعالم', 'auto', true, false);
    expect(result.direction).toBe('rtl');
    expect(result.textAlign).toBe('right');
    expect(result.dir).toBe('rtl');
  });

  it('auto mode: non-Arabic text → ltr', () => {
    const result = computeDirection('Hello world', 'auto', true, false);
    expect(result.direction).toBe('ltr');
    expect(result.textAlign).toBe('left');
    expect(result.dir).toBe('ltr');
  });

  it('auto mode: mixed Arabic+English → rtl', () => {
    const result = computeDirection('Hello مرحبا world', 'auto', true, false);
    expect(result.direction).toBe('rtl');
  });

  it('input element sets dir attribute', () => {
    const result = computeDirection('مرحبا', 'auto', true, true);
    expect(result.dir).toBe('rtl');
  });

  it('input element removes dir when disabled', () => {
    const result = computeDirection('مرحبا', 'auto', false, true);
    expect(result.dir).toBe(null);
  });
});
