/**
 * Pure RTL/LTR direction logic for SmartRTL.
 * Extracted from content_script.js so it can be unit tested without a DOM.
 */

import type { DirectionStyle } from '../types/content';
import type { DirectionMode } from '../types/storage';

export const ARABIC_REGEX = /\p{Script=Arabic}/u;

const CODE_PATTERNS: RegExp[] = [
  /\b(function|const|let|var|return|import|export|class|if|for|while|console\.log)\b/,
  /[{}()[\];=<>+\-*/!&|]/,
  /^[a-zA-Z0-9_-]+\s*[:=]\s*/,
  /;$/,
];

export function containsArabic(text: unknown): text is string {
  if (!text || typeof text !== 'string') return false;
  return ARABIC_REGEX.test(text);
}

// Arabic letters only (hamza..yaa): bidi-strong, excludes Arabic-Indic digits and marks.
const ARABIC_LETTER_REGEX = /[\u0621-\u064A]/;
const LATIN_LETTER_REGEX = /\p{Script=Latin}/u;
const ALNUM_REGEX = /[\p{L}\p{N}]/gu;

/**
 * Auto-mode direction decision (dir=auto semantics):
 * 1. First strong character wins — an Arabic-led line reads as Arabic even
 *    when it embeds long English words ("إصلاح Quickshell وKitty").
 * 2. Otherwise fall back to an alnum ratio: Arabic >= 30% of letters+digits.
 *    Digits count toward the denominator so math/terminal lines don't flip
 *    RTL on a trailing Arabic word ("x^30 - 30*x^29 … لا حلول").
 * shortcut: Persian/Urdu letters outside 0621–064A fall through to the ratio.
 */
export function isArabicDominant(text: unknown): boolean {
  if (!text || typeof text !== 'string') return false;
  for (const ch of text) {
    if (ARABIC_LETTER_REGEX.test(ch)) return true;
    if (LATIN_LETTER_REGEX.test(ch)) break;
  }
  const alnum = text.match(ALNUM_REGEX);
  if (!alnum || alnum.length === 0) return false;
  let arabic = 0;
  for (const ch of alnum) {
    if (ARABIC_LETTER_REGEX.test(ch)) arabic++;
  }
  return arabic / alnum.length >= 0.3;
}

export function isCodeSnippet(text: unknown): text is string {
  if (!text || typeof text !== 'string') return false;
  const trimmed = text.trim();
  let matches = 0;
  for (let i = 0; i < CODE_PATTERNS.length; i++) {
    if (CODE_PATTERNS[i].test(trimmed)) matches++;
  }
  return matches >= 2 && !ARABIC_REGEX.test(trimmed);
}

/**
 * Compute the CSS direction styles to apply to an element.
 * Returns { direction, textAlign, dir } where dir is null when the attribute
 * should be removed.
 *
 * @param text - element text content
 * @param mode - 'auto' | 'force-rtl' | 'force-ltr'
 * @param isEnabled - master on/off
 */
export function computeDirection(text: string, mode: DirectionMode, isEnabled: boolean): DirectionStyle {
  // Disabled → reset to default
  if (!isEnabled) {
    return { direction: '', textAlign: '', dir: null };
  }

  // Code blocks always LTR
  if (isCodeSnippet(text)) {
    return { direction: 'ltr', textAlign: 'left', dir: 'ltr' };
  }

  if (mode === 'force-rtl') {
    return { direction: 'rtl', textAlign: 'right', dir: 'rtl' };
  }

  if (mode === 'force-ltr') {
    return { direction: 'ltr', textAlign: 'left', dir: 'ltr' };
  }

  // auto mode: Arabic must dominate (ratio >= 30% of letters)
  if (isArabicDominant(text)) {
    return { direction: 'rtl', textAlign: 'right', dir: 'rtl' };
  }

  return { direction: 'ltr', textAlign: 'left', dir: 'ltr' };
}

/**
 * Decide whether the extension may run on this page.
 * Google rule (verified live 2026-12-25): AI Mode is `google.com/search?...&udm=50`;
 * regular search has no `udm=50`. The "AI Mode conversation" h1 on regular
 * search is a hidden 0×0 screen-reader artifact (class bNg8Rb), not content.
 */
export function computePageAllowed(hostname: string, pathname: string, search: string): boolean {
  const isGoogle =
    hostname === 'google.com' || hostname === 'www.google.com' || hostname.endsWith('.google.com');
  if (!isGoogle) return true; // non-Google hosts: always allowed
  if (hostname === 'gemini.google.com') return true; // Gemini app: always allowed
  // Other google.com pages (mail, drive, docs, maps...): blocked,
  // except search results in AI Mode.
  if (pathname !== '/search') return false;
  return new URLSearchParams(search).get('udm') === '50';
}
