/**
 * Result type for the direction computation.
 * Describes the CSS styles and HTML dir attribute to apply to an element.
 */

export interface DirectionStyle {
  direction: 'ltr' | 'rtl' | '';
  textAlign: 'left' | 'right' | '';
  dir: 'ltr' | 'rtl' | null;
}
