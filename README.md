# SmartRTL

Dynamic RTL/LTR text-direction fixer for AI chat sites (Google AI Mode, Gemini, Claude, ChatGPT, DeepSeek). Arabic text renders properly right-aligned while code blocks, math, and site layouts stay untouched.

## Features

- **Auto mode** — RTL when Arabic dominates the text (≥ 30% of letters), LTR otherwise
- **Force RTL / Force LTR** — per-paragraph override
- **Google AI Mode only** — runs on `google.com/search?udm=50`, never on regular search
- **Per-site toggle** — disable the extension on a specific site from the popup
- **Instant apply** — popup changes take effect on the current tab without a refresh
- **Never touches layout** — only real text holders get styled; sidebars, app shells, and contenteditable inputs (Claude/Gemini/ChatGPT prompt boxes) stay native
- **Code & math safe** — code blocks locked LTR; MathML/KaTeX/plain-text math verified unscrambled
- **EN / العربية UI** with dark/light theme

## Install (development)

1. `bun install`
2. `bun run build`
3. `chrome://extensions` → enable Developer mode → **Load unpacked** → select `dist/`
4. After rebuilding: **Reload** the extension and refresh open tabs

## Development

```bash
bun test          # unit tests (223 tests, bun:test)
bun run build     # vite build → dist/
npx tsc --noEmit  # type check
bunx playwright test   # E2E (loads the built extension into real Chromium)
```

## How it works

| Part | What it does |
|------|--------------|
| `src/content/content_script.ts` | Scans and watches the page; applies `direction`/`text-align` to leaf text elements |
| `src/content/rtl-logic.ts` | Pure logic: Arabic-ratio detection, code-snippet heuristic, direction computation, page filtering (unit-tested) |
| `src/popup/Popup.vue` | Settings UI: master toggle, mode, per-site toggle, theme, language |
| `src/types/` | Shared TypeScript types (storage keys, messages) — single source between popup and content script |
| `public/_locales/` | i18n messages (en/ar) — feed both the manifest and the popup |

### Safety rules (all verified live)

- Layout containers (no direct text) are never styled
- Contenteditable editors and their children are never styled
- Code blocks (`pre`/`code`/`kbd`/`samp`) excluded, plus locked LTR via `content_style.css`
- Math containers keep LTR regardless of surrounding RTL text

## Permissions

- `storage` — save settings
- Host permissions — only the supported AI sites (`google.com`, `gemini.google.com`, `claude.ai`, `chat.deepseek.com`, `chatgpt.com`); no `<all_urls>`

## Troubleshooting

- **Nothing changes after rebuilding** — reload the extension *and* refresh the tab; open tabs keep the old content script until refreshed.
- **Extension inactive on Google** — it only runs in Google AI Mode (`udm=50`), by design.
- **Popup shows "Not active on this page"** — the current tab isn't one of the supported sites, or the site was disabled via the per-site toggle.
