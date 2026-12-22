# RestPad - Local REST Client UI

RestPad is a thin, local-first desktop REST client built with Electron, React, and TypeScript. No account, cloud collection sync, telemetry.

## Features

- Classic collection/folder sidebar with request methods, URL, params, headers, body, auth, and response sections.
- Local raw JSON/text, URL-encoded, and text form-data bodies.
- Inherit, no-auth, basic, bearer, and header/query API-key authentication.
- Environments with `{{variable}}` substitution in URLs, params, headers, bodies, and auth fields.
- Pluggable secret references; 1Password desktop authorization through the official JavaScript SDK.
- Configurable automatic body history (5 versions by default) and indefinitely retained named versions.
- Postman collection v2.0/v2.1 and environment imports with explicit warnings for unsupported fields.
- Local response status, headers, body, duration, byte size, and final redirect URL.

## Requirements

- Node.js 22.12+ or another version supported by the pinned `electron-vite` release (Node 24 is recommended).
- macOS arm64 is the first supported packaging target. The TypeScript architecture is portable, but Windows/Linux are not yet verified.
- Optional: the 1Password desktop app for secret variables. The `op` CLI is not required.

## Development

```sh
npm ci
npm run dev
```

Useful checks:

```sh
npm run typecheck
npm run lint
npm run format:check
npm run test:unit
npm run test:e2e
npm run build
```

End-to-end tests launch the production Electron bundle against a local HTTP server and isolated temporary user data. They do not require a real 1Password account.

## Use environments

Choose an environment in the sidebar, then reference its enabled values as `{{name}}`, for example:

```text
https://{{host}}/v1/users
```

The same syntax works in enabled query parameters, headers, bodies, and supported auth fields. Missing or disabled variables stop the request before network I/O.

Use **Manage environments** to add text or secret variables. Every environment is local to the app; changing environments does not overwrite unsaved request drafts. Select an environment and open its **⋯ → Clone** action to duplicate all variables and secret references with new internal IDs. The duplicate opens for editing; its active status is unchanged until you choose **Set active** in that menu. Set active appears only for non-active environments; Delete is also in the menu. Cloning is a single atomic local write and never resolves secret values.

The save button shows **Saving…** during persistence. A successful save displays an inline **Saved** text beside the button, which disappears automatically after 1500 ms. Repeated saves restart the timer, and selecting or cloning an environment clears it. No app notification or manual dismissal is used for the environment change; failed saves do not show the text.

In the request URL, highlighted `{{variables}}` provide a faster workflow:

- **Hover** a variable to preview its value from the active environment, including missing/disabled states.
- **Click** a variable to edit its value or 1Password reference in the URL-row popover. Saving persists immediately to the active environment. Undefined variables are created on save.
- Secret variables display only their provider/reference in previews and editors; the resolved secret is never exposed to the renderer.

### 1Password secrets

1. Open and sign in to the 1Password desktop app.
2. In 1Password, open **Settings → Developer** and enable **“Integrate with 1Password SDKs”**.
3. Open RestPad **Settings** and enter your 1Password account name (as shown in its sidebar) or account UUID.
4. Add a secret environment variable with a reference such as `op://Development/API/token`.
5. Approve RestPad in the desktop authorization prompt when resolving a secret. Authorization expires after 10 minutes of inactivity or when 1Password locks.

Only the provider ID and `op://` reference are stored. Resolved values remain in Electron's main process for the request, are not cached between requests, and are never returned to the renderer as environment values. The authenticated SDK client may remain in main-process memory for its authorized session.

## Configure parent authentication

Click the **⋯** menu beside a collection or folder, then choose **Edit authentication**. The menu also contains the other directory actions, such as adding requests/folders, renaming, and deleting.

- Collections support No Auth, Basic, Bearer, and API-key authentication. They cannot inherit.
- Folders support the same types plus **Inherit from parent**. Unset folders inherit by default.
- Leave a request's **Auth** tab on **Inherit from parent** to use the nearest non-inherited folder, then an outer folder, then the collection. Choose an explicit type on a request to override every parent.

Changing parent auth affects subsequent sends; it does not modify request body versions. Parent values are ordinary local collection fields, so use environment secret references for provider-backed credentials.

## JSON body editor

Set **Body type → Raw** and **Format → JSON** to use the CodeMirror editor with syntax highlighting, bracket matching, line wrapping, and JSONC (`//` and `/* */`) support. Plain text continues to use the basic text area.

Editor actions are available from the toolbar and keyboard:

| Action                                     | macOS         | Other platforms |
| ------------------------------------------ | ------------- | --------------- |
| Toggle comment/uncomment on selected lines | `Cmd+/`       | `Ctrl+/`        |
| Format JSON/JSONC                          | `Cmd+Shift+F` | `Ctrl+Shift+F`  |

Comments appear in muted gray italics. Formatting uses two-space indentation, preserves comments, and accepts trailing commas. Invalid JSON/JSONC produces an inline error without changing the document. Repeating a format that makes no changes does not create an editor change event.

**Before sending, comments are removed and the remaining body must be valid strict JSON.** Requests containing trailing commas or other invalid JSON stop before network I/O with an error; they are not sent as `application/json`. Comment removal happens before environment interpolation, so placeholders used only inside comments are not resolved. Saved versions keep the original comments.

## Body versions

Press **Cmd+S** or click **Save** to save a request and append an automatic body snapshot. If you do not want to save your edits, click **Discard** beside Save and confirm: method, URL, params, headers, auth, and body all return to their last saved state. Use the **Discard** text link or **Esc** to open the same confirmation dialog. Escape works only while the request is dirty and no dialog, options menu, native select, or editor popup is open. Discarding never calls the backend or deletes body versions, and is disabled during an in-flight save.

Set the automatic retention count to 0–100 in **Settings**; the default is 5. Retention applies on subsequent automatic saves.

In **Versions**, save the current draft with a name, rename/delete named versions, or restore any snapshot into the current editor draft. Restoring does not immediately overwrite the saved request—use Save to create a new automatic snapshot. Named versions remain until explicitly deleted.

## Local data

Normal macOS data lives under:

```text
~/Library/Application Support/RestPad/workspace/
```

Collections, environments, settings, and per-request history are separate JSON documents. Updates use same-directory temporary files and atomic renames. Secret environment entries are schema-checked to reject accidental plaintext values. Never treat the whole workspace as encrypted storage: ordinary text variables and request fields are not encrypted.

## Postman compatibility

Import from the sidebar. Collections and environments are additive and selected through native file dialogs; files are not uploaded.

See [Postman compatibility](docs/postman-compatibility.md) for the exact supported mappings and ignored features. Postman scripts are never executed.

## Package for macOS

```sh
npm run package:mac
```

Unsigned arm64 DMG and ZIP artifacts are written to `release/`. The native application icons use the sidebar's R/ brand from `build/icon.svg`; development also applies the matching PNG to the macOS Dock. Windows and Linux icon assets are configured in `build/icon.ico` and `build/icons/`, respectively.

Verify the actual packaged app, branded icon, and external SDK loading without an authorization prompt:

```sh
RESTPAD_PACKAGED_PATH="$PWD/release/mac-arm64/RestPad.app/Contents/MacOS/RestPad" npm run test:packaged
```

Developer signing, notarization, auto-update, and Windows/Linux installers are intentionally out of scope for this first release. An unsigned local build is suitable for development, not broad distribution.

## CI and releases

GitHub Actions runs formatting, lint, typecheck, unit tests, and end-to-end tests on pushes to `main` and pull requests (`.github/workflows/ci.yml`).

A release is triggered by pushing a SemVer `v*` tag from the current `main` HEAD:

```sh
git tag v0.1.0
git push origin v0.1.0
```

Tag version is authoritative; do not bump `package.json` manually before tagging.

The release workflow runs formatting, lint, typecheck, unit tests, and end-to-end tests, then syncs `package.json` and `package-lock.json` to the tag version. If the version changed, it commits `chore(release): v<version>` to `main` and moves the tag to that commit before packaging; the tag must point to the current `main` HEAD. It then runs the packaged-app test and creates a GitHub Release with `RestPad-<version>-arm64.dmg`, `RestPad-<version>-arm64-mac.zip`, and `SHA256SUMS.txt` attached.

Because a release can add a version-bump commit to `main` and move the tag, pull that commit after a release and refresh an existing local tag with `git fetch --tags --force`.

### Homebrew

Homebrew casks for macOS apps are distributed from a separate tap repository (for example `homebrew-restpad`) containing `Casks/restpad.rb`. The release workflow updates that cask automatically when these repository settings are configured:

- Actions variable `HOMEBREW_TAP_REPOSITORY` — for example `your-github-user/homebrew-restpad`.
- Actions secret `HOMEBREW_TAP_TOKEN` — a fine-grained token with `Contents: Read and write` access to the tap repository.

The tap repository must already exist with at least one commit. After the next tag release, install with:

```sh
brew tap your-github-user/restpad
brew install --cask your-github-user/restpad/restpad
```

Homebrew 6+ requires explicit tap trust. The fully qualified cask install above trusts only that cask; if you prefer installing by the short name `restpad`, run `brew trust --cask your-github-user/restpad/restpad` after tapping. Releases are currently unsigned and not notarized, so macOS may require allowing the app in **System Settings → Privacy & Security** (or running `xattr -dr com.apple.quarantine /Applications/RestPad.app`). Signing and notarization are required before an official Homebrew Cask submission.

## More documentation

- [Architecture](docs/architecture.md)
- [Secret provider extension guide](docs/secret-providers.md)
- [Postman compatibility](docs/postman-compatibility.md)

## License

RestPad is licensed under the [Apache License, Version 2.0](LICENSE).
