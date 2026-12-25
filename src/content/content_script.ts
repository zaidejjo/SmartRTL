/**
 * SmartRTL Content Script (Manifest V3)
 * Zero-latency instant text direction correction with ON/OFF master state check.
 */

/// <reference types="chrome" />

import { computeDirection } from './rtl-logic';
import type { DirectionMode } from '../types/storage';
import type { DirectionStyle } from '../types/content';

let currentMode: DirectionMode = 'auto';
let isEnabled = true;

const LEAF_TEXT_SELECTOR = 'p, li, h1, h2, h3, h4, h5, h6, div, span, section, article, textarea, [contenteditable="true"]';
const EXCLUDE_SELECTOR = 'pre, code, kbd, samp, button, svg, img, [role="button"], [class*="button"], [class*="icon"]';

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

function processElement(el: Element) {
  if (!el || el.nodeType !== Node.ELEMENT_NODE) return;
  if (isExcluded(el)) return;

  const isInput = el.tagName === 'TEXTAREA' || el.getAttribute('contenteditable') === 'true';
  const text = isInput
    ? (el as HTMLTextAreaElement).value || (el as HTMLElement).textContent || ''
    : (el as HTMLElement).textContent || '';

  const style = computeDirection(text, currentMode, isEnabled);
  applyDirection(el, style, isInput);
}

function scanAndApply() {
  const elements = document.querySelectorAll<Element>(LEAF_TEXT_SELECTOR);
  for (let i = 0; i < elements.length; i++) {
    processElement(elements[i]);
  }
}

const observer = new MutationObserver((mutations: MutationRecord[]) => {
  if (!isEnabled) return;
  for (let m = 0; m < mutations.length; m++) {
    const mut = mutations[m];

    if (mut.type === 'characterData' && mut.target && mut.target.parentNode) {
      const parentEl = mut.target.parentNode;
      if (
        parentEl.nodeType === Node.ELEMENT_NODE &&
        (parentEl as Element).matches &&
        (parentEl as Element).matches(LEAF_TEXT_SELECTOR)
      ) {
        processElement(parentEl as Element);
      }
    }

    for (let n = 0; n < mut.addedNodes.length; n++) {
      const node = mut.addedNodes[n];
      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as Element;
        if (el.matches && el.matches(LEAF_TEXT_SELECTOR)) {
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
    characterData: true
  });
}

document.addEventListener('input', (e: Event) => {
  if (!isEnabled) return;
  const target = e.target as Element | null;
  if (target && target.nodeType === Node.ELEMENT_NODE) {
    const el = target as Element;
    if (el.tagName === 'TEXTAREA' || el.getAttribute('contenteditable') === 'true') {
      processElement(el);
    }
  }
}, true);

document.addEventListener('keyup', (e: Event) => {
  if (!isEnabled) return;
  const target = e.target as Element | null;
  if (target && target.nodeType === Node.ELEMENT_NODE) {
    const el = target as Element;
    if (el.tagName === 'TEXTAREA' || el.getAttribute('contenteditable') === 'true') {
      processElement(el);
    }
  }
}, true);

function loadSettingsAndApply() {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(
      ['smartRtlEnabled', 'smartRtlMode'],
      (result: { smartRtlEnabled?: boolean; smartRtlMode?: DirectionMode }) => {
        if (result.smartRtlEnabled !== undefined) {
          isEnabled = result.smartRtlEnabled;
        }
        if (result.smartRtlMode) {
          currentMode = result.smartRtlMode;
        }
        scanAndApply();
      }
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
          scanAndApply();
        }
      }
    );
  }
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
  scanAndApply();
});
