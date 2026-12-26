/**
 * Shared storage types for SmartRTL.
 * Used by both the popup and the content script so magic strings
 * can't silently diverge between the two contexts.
 */

export const STORAGE_KEYS = {
  enabled: 'smartRtlEnabled',
  mode: 'smartRtlMode',
  theme: 'smartRtlTheme',
  lang: 'smartRtlLang',
  blockedSites: 'smartRtlBlockedSites',
} as const;

export type DirectionMode = 'auto' | 'force-rtl' | 'force-ltr';
export type Theme = 'dark' | 'light';

export interface SmartRTLStorage {
  smartRtlEnabled?: boolean;
  smartRtlMode?: DirectionMode;
  smartRtlTheme?: Theme;
  smartRtlLang?: string;
  smartRtlBlockedSites?: string[];
}

/** Popup → content script message: re-apply settings on the active tab now. */
export type SmartRtlMessage = { type: 'smartrl-rescan' };
