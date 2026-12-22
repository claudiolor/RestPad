# AGENTS.md

Working agreement for coding agents and contributors in this repository. Follow it for every change.

## What this project is

RestPad is a thin, local-first desktop REST API client built with Electron, React 19, and TypeScript. There is no account, cloud collection sync, telemetry, or remote Postman script execution.

Key capabilities:

- Collections/folders/requests with methods, URL, query params, headers, bodies, auth, and responses.
- Environments with `{{variable}}` interpolation in URLs, params, headers, bodies, and auth fields.
- Pluggable secret providers; 1Password via the official desktop SDK (resolved values stay in the main process).
- JSON body editor (CodeMirror, JSONC support) and named/automatic body versions.
- Postman v2.0/v2.1 collection and environment imports with explicit warnings.
- Local JSON persistence under Electron `userData/workspace/`.

Read these before larger changes:

- `README.md` — user-facing behavior and setup.
- `docs/architecture.md` — process boundaries, request flow, persistence, test strategy.
- `docs/secret-providers.md` — provider contract and security requirements.
- `docs/postman-compatibility.md` — supported/ignored Postman mappings.

## Stack and requirements

- **Runtime:** Electron 45, built/packaged with `electron-vite` 6 + `electron-builder`. Node.js 22.12+ required; Node 24 recommended.
- **UI:** React 19, CodeMirror 6, `jsonc-parser`, plain global CSS (no UI kit, no state library).
- **TypeScript:** 6.x, strict mode, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`.
- **Tests:** Vitest 5 (unit/component), Testing Library + jsdom, Playwright (Electron e2e).
- **Quality:** ESLint 10 flat config + `eslint-config-prettier`, Prettier 3.
- **Packaging target:** macOS arm64 (unsigned local builds).

## Repository layout

```text
.github/workflows/         CI and tag-driven release workflows
src/
  main/                    Electron main process (Node, filesystem, network, secrets)
    index.ts               app lifecycle, window security, service/provider wiring
    ipc.ts                 IPC handlers (registerIpc)
    store/                 WorkspaceStore, JsonDocument/atomic writes, collection tree helpers
    requests/              RequestController, resolveRequest, interpolation, JSON body, HTTP
    environments/          environment operations (e.g. cloneEnvironment)
    history/               BodyHistoryService
    importers/             Postman collection/environment importers
    secrets/               SecretProvider contract, registry, 1Password implementation
  preload/
    index.ts               contextBridge bridge exposing window.restClient
    index.d.ts             global Window.restClient typing
  renderer/
    index.html             renderer entry HTML (CSP is configured here)
    src/
      main.tsx, App.tsx    renderer bootstrap and top-level state/UI wiring
      components/          React components (PascalCase.tsx) + colocated tests
      api/client.ts        typed access to window.restClient
      state/useWorkspace.ts workspace loading, drafts, versions
      styles.css           single global stylesheet
  shared/
    models.ts              shared domain types/defaults (no runtime Node dependencies)
    ipc.ts                 RestClientApi interface and IpcChannels map
tests/
  e2e/                     Playwright Electron specs
  helpers/httpTestServer.ts local HTTP server for tests
  fixtures/                Postman fixtures
  setup.ts                 Vitest setup (jest-dom, cleanup, Range polyfill)
docs/                      architecture, secret-provider, and Postman docs
```

Tooling config:

- `tsconfig.json` — solution-style root (`files: []` + `references`); do not put compiler options here. It exists so editors/TypeScript Server resolve each file to the right project.
- `tsconfig.base.json` — shared compiler options inherited by both project configs.
- `tsconfig.node.json` — main, preload, config files, tests; no DOM/JSX.
- `tsconfig.web.json` — renderer + shared + `tests/setup.ts`; has `jsx: react-jsx` and DOM libs.
- `eslint.config.js` — ESLint flat config; `eslint-config-prettier/flat` is last.
- `.prettierrc.json`, `.prettierignore` — formatter config/ignores.
- `vitest.config.ts`, `playwright.config.ts`, `electron.vite.config.ts`, `electron-builder.yml`.

## Commands

Use npm (lockfile: `package-lock.json`).

```sh
npm ci                 # install from lockfile
npm run dev            # electron-vite dev (Electron + renderer dev server)
npm run typecheck      # tsc --noEmit for node and web configs
npm run lint           # eslint .
npm run format         # prettier --write . (apply formatting)
npm run format:check   # prettier --check .
npm run test:unit      # vitest run (all src/**/*.test.{ts,tsx})
npm run test:unit:watch
npm run test:e2e       # npm run build && playwright test tests/e2e/app.spec.ts
npm run test:packaged  # requires RESTPAD_PACKAGED_PATH + a packaged app
npm run build          # typecheck + electron-vite build (writes out/)
npm run package:mac    # build + electron-builder (writes release/)
npm test               # unit + e2e
```

## CI and releases

- `.github/workflows/ci.yml` runs `format:check`, `lint`, `typecheck`, `test:unit`, and `test:e2e` on pushes to `main` and pull requests using `macos-15` (arm64).
- `.github/workflows/release.yml` runs on `v*` tags: it validates SemVer and that the tag points at the current default branch HEAD, runs the checks and e2e tests, syncs `package.json`/`package-lock.json` to the tag version (committing `chore(release): vX.Y.Z` and moving the tag when needed), packages the macOS app, runs the packaged-app test, publishes GitHub Release assets (DMG, ZIP, `SHA256SUMS.txt`), and optionally updates a Homebrew tap. Tag version is authoritative; do not bump `package.json` manually before tagging.
- App downloads are distributed through GitHub Releases, not GitHub Actions artifacts. Homebrew uses a separate `homebrew-*` tap repository configured with the `HOMEBREW_TAP_REPOSITORY` variable and `HOMEBREW_TAP_TOKEN` secret; see `README.md`.

## Definition of done — run these at the end of every change

Every change, no exceptions, ends with:

1. **Formatting:** `npm run format` (so `npm run format:check` passes). Do not hand-reformat around Prettier.
2. **Linting:** `npm run lint` — must have zero errors.
3. **Typecheck:** `npm run typecheck`.
4. **Unit tests:** `npm run test:unit` — all existing and new tests must pass.

Run these additional checks when the change warrants them:

- `npm run test:e2e` when the change affects user-visible behavior, renderer UI, main-process services, preload/IPC, or the app lifecycle. It builds the production bundle first and launches real Electron against isolated temporary user data and a local HTTP server.
- `npm run test:packaged` when changing packaging, `electron-builder.yml`, the 1Password SDK integration, or native/WASM assets. Build/package the app first and pass `RESTPAD_PACKAGED_PATH` (see `README.md`).
- `npm run build` when the change touches Vite/electron-vite/TypeScript config or would affect production bundling.

Rules:

- Never report a change as complete while a check fails. Fix the failure first.
- If a check cannot be run (e.g., packaged test without a built artifact), state exactly which checks ran and which did not, and why.
- Formatting/docs-only changes still run format, lint, typecheck, and unit tests; new tests are required only when behavior changes.
- Do not commit unless the user asks. If committing, follow the existing Conventional Commit style (`feat: ...`, `fix: ...`, `chore: ...` — lowercase imperative summary, e.g. `feat: clone environments`).

## How to make a change

1. **Locate the layer(s).** Most features cross boundaries: shared types/IPC → main service/handler → preload bridge → renderer API/state/UI. Change `src/shared` first when the contract changes so both sides stay typed.
2. **Read existing patterns** in the touched module and its colocated tests. Reuse helpers such as `JsonDocument`, `store.locked`, `walkNodes`/collection tree helpers, `getClient()`, and existing components/CSS classes rather than duplicating or introducing new abstractions.
3. **Implement the minimal focused diff** matching the surrounding style. Do not refactor unrelated code.
4. **Update docs** when user-visible behavior, architecture, provider contracts, or Postman compatibility changes (`README.md`, `docs/*.md`).
5. **Add/adjust tests** for the changed behavior (see Testing below).
6. **Run the end-of-change checks** above and review your diff for accidental changes (especially `out/`, `release/`, or generated files — never edit those).

### Adding or changing an IPC operation

All renderer access to the main process goes through the typed bridge:

1. Add/update domain types or defaults in `src/shared/models.ts`.
2. Add the method to `RestClientApi` and the channel constant to `IpcChannels` in `src/shared/ipc.ts`.
3. Implement the handler in `src/main/ipc.ts` (delegate real logic to a dedicated module under `src/main/`). Validate inputs in main; mutating operations must use `store.locked(key, ...)`.
4. Expose the method in `src/preload/index.ts` via `ipcRenderer.invoke(IpcChannels.x, ...)`. Keep one operation per method; never expose `ipcRenderer` or generic channels.
5. Call it from renderer code through `getClient()` (`src/renderer/src/api/client.ts`), usually from `useWorkspace` or a component callback.
6. Add unit tests for the main logic and a jsdom test for renderer behavior. Add an e2e step if it changes a user flow.
7. Update `README.md` if behavior is user-visible.

### Adding or changing renderer UI

- Put components in `src/renderer/src/components/` as `PascalCase.tsx`; keep typed props and callbacks, with workspace state owned by `useWorkspace`/`App`.
- Reuse existing building blocks (`Dialog`, `Icon`, `NameDialog`, `OptionsMenu`, etc.) and classes in `src/renderer/src/styles.css`; use the CSS variables defined in `:root` for colors/spacing.
- The renderer is sandboxed: do not import Node modules, use `ipcRenderer`, or access secrets directly. Use `getClient()` only through the bridge.
- Add component/hook tests colocated as `*.test.tsx` with `// @vitest-environment jsdom` at the top (Vitest default environment is `node`).

### Changing persistence or the data model

- Workspace documents live in `src/main/store/workspaceStore.ts` and are read/written through `JsonDocument` in `src/main/store/atomicJson.ts`.
- Writes are atomic (same-directory temp file, sync, close, rename, mode `0600`) and serialized with `store.locked`.
- Malformed/missing files must remain distinguishable: never overwrite malformed data with defaults.
- If you add or change persisted shapes, update the validator functions (`validateCollections`, `validateEnvironments`, `validateSettings`, `validateVersions`) and their tests.
- Secret environment entries must never contain a `value` field; the validator rejects plaintext secrets. Only text variables are ordinary local data.
- Body history pruning belongs to `BodyHistoryService`; named versions are never auto-pruned, and deleting requests/collections/folders cleans up history files.

### Adding or changing a secret provider

Follow `docs/secret-providers.md`:

- Implement `SecretProvider` from `src/main/secrets/types.ts`.
- Register providers in `src/main/index.ts` through `SecretProviderRegistry`.
- Store only `providerId` + `reference`; resolve only in main, only for the current send, never log or return resolved values through IPC, never cache between sends.
- Validate references and convert provider errors to actionable messages without leaking secrets.
- Tests inject fakes; never require real accounts/credentials. The synthetic test provider is only registered when `RESTPAD_TEST_SECRETS=1`.
- After SDK/native/packaging changes, run `npm run test:packaged`.

### Changing request execution, interpolation, or JSON bodies

- Pipeline: `RequestController` → `resolveRequest` → environment interpolation/secrets → `executeHttpRequest` (`src/main/requests/`).
- Missing/disabled variables, secret failures, malformed URLs, and cancellation must stop before network I/O.
- JSON bodies: comments are stripped before interpolation and the remaining body must be strict JSON; trailing commas/comments in the sent body are errors. Saved versions keep original comments.
- Request/response history is not persisted; only explicit request/body saves and body versions are stored.
- Tests cover resolvers, interpolation, JSON body handling, and HTTP behavior in `src/main/requests/*.test.ts`; use `tests/helpers/httpTestServer.ts` for local network tests.

### Changing Postman import

- Importers live in `src/main/importers/`; scripts are never executed.
- Preserve explicit warnings for unsupported/ignored fields. Keep fixtures in `tests/fixtures/postman/` and update `docs/postman-compatibility.md` when mappings change.

## Repository practices and invariants

### Electron security and process boundaries

- Main process (`src/main/`) owns files, dialogs, network requests, interpolation, secret resolution, and HTTP execution.
- Preload (`src/preload/`) exposes only the typed `RestClientApi` as `window.restClient` via `contextBridge`; never expose `ipcRenderer`, Node imports, arbitrary channels, or filesystem paths.
- Renderer (`src/renderer/`) is sandboxed and owns drafts/presentation only. `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; do not weaken these.
- Navigation away from the app is blocked; external links must be HTTPS and are limited to `shell.openExternal` in `src/main/index.ts`.
- Shared code in `src/shared/` must stay type-only/runtime-safe for both processes (no Node built-in imports).

### TypeScript conventions

- Prefer explicit shared types over `any` (the lint rule is intentionally off, but do not add `any` casually). Use `import type` for type-only imports.
- `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess` are on — handle possibly-undefined indexed access and omit optional props instead of setting `undefined`.
- Keep `tsconfig.base.json` free of DOM/JSX settings; add environment-specific options only to `tsconfig.node.json` or `tsconfig.web.json`.
- Use `structuredClone` when copying request/auth state that should not alias workspace state.

### Formatting and linting

- Prettier is the single formatter: 2-space indent, single quotes, semicolons, `printWidth: 100`, `arrowParens: always`, trailing commas (default `all`), LF endings.
- ESLint owns code-quality rules; `eslint-config-prettier/flat` must remain last in `eslint.config.js` so formatting rules don't conflict. Do not add stylistic ESLint rules that fight Prettier.
- `.prettierignore` excludes `node_modules`, `out`, `release`, `dist`, `coverage`, `playwright-report`, `test-results`, `.kimchi`, `.history`, `.cocoindex_code`, and `package-lock.json`. Do not expand ignores to hide formatting issues.
- Do not leave scratch scripts in the repo; ESLint scans JS/TS files anywhere outside its ignore list.

### Testing practices

- Colocate unit tests next to source as `*.test.ts` / `*.test.tsx`. Vitest config includes `src/**/*.test.{ts,tsx}`, runs in `node` by default, and uses `tests/setup.ts` (jest-dom, Testing Library cleanup, `Range.getClientRects` polyfill).
- Main-process tests: pure Node modules with temp directories (see `src/main/store/*.test.ts`, `src/main/requests/*.test.ts`).
- Renderer component/hook tests: add `// @vitest-environment jsdom`; render with Testing Library; mock `window.restClient` / typed callbacks with `vi.fn()`; assert user-visible behavior/roles rather than implementation details.
- E2E (`tests/e2e/`): Playwright launches the real production Electron bundle (`npm run test:e2e` builds first). It uses isolated temp user data (`RESTPAD_TEST_MODE=1`, `RESTPAD_USER_DATA_DIR`), a local HTTP server, and (when enabled) the synthetic test secret provider (`RESTPAD_TEST_SECRETS=1`). Never depend on a real 1Password account or external network.
- Tests must be deterministic and isolated (restore/clear mocks are configured). Do not weaken assertions or skip tests to make a change pass.

### Dependencies and tooling

- Prefer existing dependencies and patterns; avoid adding new packages unless the task requires it. No UI framework/CSS-in-JS/state-management library is used — keep to React + plain CSS unless explicitly asked.
- If a dependency is added/updated, use npm (`npm install ...`) so `package-lock.json` stays in sync, and verify build/lint/typecheck/tests.
- `electron-vite` externalizes main/preload deps; keep native/WASM/SDK assets in mind and verify packaging for such changes.
- Ignored/generated directories (`out/`, `release/`, `test-results/`, `coverage/`, `playwright-report/`) are build/run artifacts — never edit or commit them.

### Git and repository hygiene

- Keep diffs minimal and focused; avoid unrelated refactors/reformatting.
- The history uses Conventional Commit prefixes (`feat:`, `fix:`, `chore:`).
- Do not add generated files, secrets, or machine-specific paths to the repo.
- Do not add files to `.prettierignore` or ESLint ignores to avoid fixing code; fix the code instead.
