# Architecture

## Process boundaries

RestClientUI has three execution contexts:

1. **Main process** (`src/main/`): owns local JSON, native import dialogs, Postman mapping, environment interpolation, secret providers, and HTTP execution. Node's fetch stack is used, so browser CORS does not apply.
2. **Sandboxed preload** (`src/preload/`): exposes individual typed operations as `window.restClient` through `contextBridge`. It never exposes `ipcRenderer`, Node imports, arbitrary channels, or arbitrary filesystem paths.
3. **Sandboxed/isolated renderer** (`src/renderer/`): owns React drafts and presentation. It has no Node integration or provider-secret access.

Electron windows use `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`. Navigation away from the local application is blocked. The only external links permitted to the OS handler must use HTTPS.

## State and draft flow

`useWorkspace` loads the persisted snapshot and keeps unsaved request drafts by request ID. A request's original/current pair derives its dirty state. Selecting another environment only changes settings; it does not replace a draft. Saving calls `saveRequest`, updates the original/current baseline, reloads the workspace, and reloads versions.

Named versions snapshot the complete body configuration supplied by the current draft. Restore only replaces editor state; the regular explicit Save is required to persist it as the request body.

## Main request flow

1. `RequestController` loads the selected collection/environment and creates an `AbortController`.
2. `resolveRequest` chooses effective inherited auth, resolves enabled `{{variables}}`, and constructs the final URL, headers, and body.
3. Environment text variables return directly. Secret entries resolve through the provider registry inside main; repeated uses of one variable share resolution only for this send.
4. The final URL must parse as HTTP/HTTPS after all interpolation. Missing variables, secret errors, malformed URLs, and cancellation stop before network I/O.
5. `executeHttpRequest` performs the cancellable request and returns body/metadata to the renderer. Low-level URL/network errors are reduced to generic messages.

No request/response history is persisted. Only explicit request/body saves are stored.

## Persistence

`WorkspaceStore` points to these JSON documents under Electron `userData/workspace`:

- `collections.json`
- `environments.json`
- `settings.json`
- `history/<requestId>.json`

`JsonDocument` distinguishes missing from malformed files and never replaces malformed data with defaults. Writes use a mode-0600 same-directory temporary file, sync, close, and rename. Store locks serialize mutations by document/history key, and Electron takes a single-instance lock.

`BodyHistoryService` prepends snapshots, prunes oldest automatic entries according to current settings on subsequent automatic saves, and bypasses that pruning for named versions. Deleting a request/folder/collection cleans corresponding history files.

## Tests

- Node-based unit tests cover stores, Postman import, interpolation, providers, resolver behavior, local HTTP, and history.
- jsdom component/hook tests use mocked IPC.
- Playwright launches the real production bundle with isolated user data and a local HTTP server. A test-only provider uses synthetic values; normal builds do not register it unless explicitly launched with `RESTCLIENTUI_TEST_SECRETS=1`.
