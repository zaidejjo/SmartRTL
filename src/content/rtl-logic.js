/**
 * Pure RTL/LTR direction logic for SmartRTL.
 * Extracted from content_script.js so it can be unit tested without a DOM.
 */

export const ARABIC_REGEX = /\p{Script=Arabic}/u;

const CODE_PATTERNS = [
  /\b(function|const|let|var|return|import|export|class|if|for|while|console\.log)\b/,
  /[{}()[\];=<>+\-*/!&|]/,
  /^[a-zA-Z0-9_\-]+\s*[:=]\s*/,
  /;$/
];

export function containsArabic(text) {
  if (!text || typeof text !== 'string') return false;
  return ARABIC_REGEX.test(text);
}

export function isCodeSnippet(text) {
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
 * should be removed, or undefined when the style should be reset to default.
 *
 * @param {string} text - element text content
 * @param {string} mode - 'auto' | 'force-rtl' | 'force-ltr'
 * @param {boolean} isEnabled - master on/off
 * @param {boolean} isInput - textarea or contenteditable
 */
export function computeDirection(text, mode, isEnabled, isInput) {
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
