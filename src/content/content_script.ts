/**
 * SmartRTL Content Script (Manifest V3)
 * Zero-latency instant text direction correction with ON/OFF master state check.
 */

/// <reference types="chrome" />

import type { DirectionStyle } from '../types/content';
import type { DirectionMode, SmartRtlMessage } from '../types/storage';
import { computeDirection, computePageAllowed } from './rtl-logic';

let currentMode: DirectionMode = 'auto';
let isEnabled = true;

const LEAF_TEXT_SELECTOR =
  'p, li, h1, h2, h3, h4, h5, h6, div, span, section, article, td, th, textarea, [contenteditable="true"]';
const EXCLUDE_SELECTOR =
  'pre, code, kbd, samp, button, svg, img, [role="button"], [class*="button"], [class*="icon"]';

const isGoogleHost =
  location.hostname === 'google.com' ||
  location.hostname === 'www.google.com' ||
  location.hostname.endsWith('.google.com');

const isGoogleSearch =
  isGoogleHost && location.pathname === '/search' && location.hostname !== 'gemini.google.com';

let blockedSites: string[] = [];

function computeCurrentAllowed(): boolean {
  return (
    computePageAllowed(location.hostname, location.pathname, location.search) &&
    !blockedSites.includes(location.hostname)
  );
}

let pageAllowed = computeCurrentAllowed();

function isExcluded(node: Node): boolean {
  if (!node || node.nodeType !== Node.ELEMENT_NODE) return true;
  return (node as Element).closest(EXCLUDE_SELECTOR) !== null;
}

function applyDirection(el: Element, style: DirectionStyle, isInput: boolean) {
  (el as HTMLElement).style.direction = style.direction;
  (el as HTMLElement).style.textAlign = style.textAlign;
  if (isInput) {
    if (style.dir === null) {
      el.removeAttribute('dir');
    } else {
      el.setAttribute('dir', style.dir);
    }
  }
}

function hasDirectText(el: Element): boolean {
  for (let i = 0; i < el.childNodes.length; i++) {
    const n = el.childNodes[i];
    if (n.nodeType === Node.TEXT_NODE && (n.textContent || '').trim() !== '') return true;
  }
  return false;
}

function processElement(el: Element) {
  if (!el || el.nodeType !== Node.ELEMENT_NODE) return;
  // Contenteditable editors (ProseMirror/Quill) handle bidi natively per
  // paragraph — they set dir themselves. Forcing direction/text-align on them
  // or their children pushes text out of the input's native flush-left
  // layout (seen on Claude's prompt box). shortcut: revisit if a site ships
  // a contenteditable with broken bidi.
  if ((el as HTMLElement).isContentEditable) return;
  if (isExcluded(el)) return;

  const isInput = el.tagName === 'TEXTAREA';
  // Only style leaf text holders: a container (sidebar, app shell) whose
  // nested text merely CONTAINS Arabic must not flip entire layouts.
  // shortcut: a re-render that moves direct text into a child can leave a
  // stale inline style; harmless until a full rescan.
  if (!isInput && !hasDirectText(el)) return;

  const text = isInput ? (el as HTMLTextAreaElement).value || '' : (el as HTMLElement).textContent || '';

  const style = computeDirection(text, currentMode, isEnabled && pageAllowed);
  applyDirection(el, style, isInput);
}

function scanAndApply() {
  const elements = document.querySelectorAll<Element>(LEAF_TEXT_SELECTOR);
  for (let i = 0; i < elements.length; i++) {
    processElement(elements[i]);
  }
}

const observer = new MutationObserver((mutations: MutationRecord[]) => {
  if (!isEnabled || !pageAllowed) return;
  for (let m = 0; m < mutations.length; m++) {
    const mut = mutations[m];

    if (mut.type === 'characterData' && mut.target && mut.target.parentNode) {
      // Walk up to the nearest processable ancestor: streaming text often lands
      // inside strong/mark/td/a which are not in LEAF_TEXT_SELECTOR (verified:
      // 42/137 text nodes on a real Google AI response). Continue past
      // selector matches without direct text — those are containers.
      let el: Element | null = mut.target.parentNode as Element | null;
      for (let i = 0; el && i < 5; i++) {
        if (el.nodeType !== Node.ELEMENT_NODE) break;
        if (el.matches(LEAF_TEXT_SELECTOR) && hasDirectText(el)) {
          processElement(el);
          break;
        }
        el = el.parentElement;
      }
    }

    for (let n = 0; n < mut.addedNodes.length; n++) {
      const node = mut.addedNodes[n];
      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as Element;
        if (el.matches?.(LEAF_TEXT_SELECTOR)) {
          processElement(el);
        }
        const children = el.querySelectorAll<Element>(LEAF_TEXT_SELECTOR);
        for (let c = 0; c < children.length; c++) {
          processElement(children[c]);
        }
      }
    }
  }
});

function startObserving() {
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
}

document.addEventListener(
  'input',
  (e: Event) => {
    if (!isEnabled || !pageAllowed) return;
    const target = e.target as Element | null;
    if (target && target.nodeType === Node.ELEMENT_NODE && target.tagName === 'TEXTAREA') {
      processElement(target as Element);
    }
  },
  true,
);

document.addEventListener(
  'keyup',
  (e: Event) => {
    if (!isEnabled || !pageAllowed) return;
    const target = e.target as Element | null;
    if (target && target.nodeType === Node.ELEMENT_NODE && target.tagName === 'TEXTAREA') {
      processElement(target as Element);
    }
  },
  true,
);

function loadSettingsAndApply() {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(
      ['smartRtlEnabled', 'smartRtlMode', 'smartRtlBlockedSites'],
      (result: {
        smartRtlEnabled?: boolean;
        smartRtlMode?: DirectionMode;
        smartRtlBlockedSites?: string[];
      }) => {
        if (result.smartRtlEnabled !== undefined) {
          isEnabled = result.smartRtlEnabled;
        }
        if (result.smartRtlMode) {
          currentMode = result.smartRtlMode;
        }
        if (result.smartRtlBlockedSites !== undefined) {
          blockedSites = result.smartRtlBlockedSites;
          pageAllowed = computeCurrentAllowed();
        }
        if (pageAllowed) scanAndApply();
      },
    );

    chrome.storage.onChanged.addListener(
      (changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) => {
        if (areaName === 'local') {
          if (changes.smartRtlEnabled) {
            isEnabled = changes.smartRtlEnabled.newValue as boolean;
          }
          if (changes.smartRtlMode) {
            currentMode = changes.smartRtlMode.newValue as DirectionMode;
          }
          if (changes.smartRtlBlockedSites) {
            blockedSites = (changes.smartRtlBlockedSites.newValue as string[]) ?? [];
            const wasAllowed = pageAllowed;
            pageAllowed = computeCurrentAllowed();
            if (pageAllowed !== wasAllowed) scanAndApply(); // strips on block, applies on unblock
          }
          if (pageAllowed) scanAndApply();
        }
      },
    );

    // Popup → tab direct message: every click applies instantly, no storage-event race.
    chrome.runtime.onMessage.addListener((msg: SmartRtlMessage | undefined) => {
      if (msg?.type === 'smartrl-rescan') {
        scanAndApply();
      }
    });
  }
}

// shortcut: polling (1s) instead of a pushState hook — content scripts can't
// intercept page-world history calls; revisit only if Google ships SPA search→AI transitions.
if (isGoogleSearch) {
  setInterval(() => {
    const now = computeCurrentAllowed();
    if (now !== pageAllowed) {
      pageAllowed = now;
      scanAndApply(); // applies on AI-mode entry, strips our styles on exit
    }
  }, 1000);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    loadSettingsAndApply();
    startObserving();
  });
} else {
  loadSettingsAndApply();
  startObserving();
}

window.addEventListener('load', () => {
  if (pageAllowed) scanAndApply();
});
