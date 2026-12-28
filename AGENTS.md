# BORE & BURN — Project Rules

## Language Policy (STRICT)
- **NO Russian words or Russian-only Cyrillic letters (`ы`, `э`, `ё`, `ъ`, `Ы`, `Э`, `Ё`, `Ъ`)** anywhere in game code, UI strings (`js/i18n.js`), HTML (`index.html`), service worker (`sw.js`), or code comments.
- Allowed languages in repository files:
  - **Ukrainian** (primary game UI & comments)
  - **English** (secondary game UI `i18n.en`, identifiers, commit messages)
- Before committing changes, verify with:
  ```bash
  rg -n "[ыэёъЫЭЁЪ]" js/ index.html sw.js
  ```
