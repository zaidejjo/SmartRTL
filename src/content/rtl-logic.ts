/**
 * Pure RTL/LTR direction logic for SmartRTL.
 * Extracted from content_script.js so it can be unit tested without a DOM.
 */

import type { DirectionMode } from '../types/storage';
import type { DirectionStyle } from '../types/content';

export const ARABIC_REGEX = /\p{Script=Arabic}/u;

const CODE_PATTERNS: RegExp[] = [
  /\b(function|const|let|var|return|import|export|class|if|for|while|console\.log)\b/,
  /[{}()[\];=<>+\-*/!&|]/,
  /^[a-zA-Z0-9_\-]+\s*[:=]\s*/,
  /;$/
];

export function containsArabic(text: unknown): text is string {
  if (!text || typeof text !== 'string') return false;
  return ARABIC_REGEX.test(text);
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
export function computeDirection(
  text: string,
  mode: DirectionMode,
  isEnabled: boolean
): DirectionStyle {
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

  // auto mode
  if (containsArabic(text)) {
    return { direction: 'rtl', textAlign: 'right', dir: 'rtl' };
  }

  return { direction: 'ltr', textAlign: 'left', dir: 'ltr' };
}
