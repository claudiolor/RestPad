# Postman compatibility

RestClientUI imports data, not the Postman execution runtime. Import is additive and local. Unsupported behavior produces a warning; Postman scripts are never evaluated or passed to a shell.

## Collections

Supported collection schema versions: **v2.0 and v2.1**.

| Postman field                  | RestClientUI mapping                                                                                  |
| ------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Nested `item` groups           | Recursive folders and requests; new internal UUIDs replace source IDs.                                |
| `request.method`               | GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS. Other methods become GET with a warning.                |
| String URL                     | Raw URL.                                                                                              |
| Object URL                     | Raw URL, plus query entries and disabled flags. Object components are reconstructed if raw is absent. |
| `header`                       | Header entries, including disabled flags.                                                             |
| Raw body                       | Raw text body; JSON language option maps to JSON formatting/content type.                             |
| `urlencoded` body              | Editable key/value entries and enabled flags.                                                         |
| `formdata` text fields         | Editable text form fields and enabled flags.                                                          |
| `formdata` file fields         | Empty text field with warning; no source file is attached/read.                                       |
| Collection/folder/request auth | Inherit, no auth, basic, bearer, and header/query API-key.                                            |

If a request has both a raw query string and query entries, query entries are authoritative at send time. This prevents disabled imported parameters from being sent or enabled parameters from being duplicated.

## Unsupported collection fields

- Pre-request/test/event scripts: ignored with warnings.
- Collection variables: not imported; use an environment. A warning is shown.
- OAuth 1/2, digest, AWS v4, Hawk, NTLM, JWT, and other auth protocols: become **No Auth** with a warning rather than silently inheriting/sending different credentials.
- GraphQL and unknown body modes: become No Body with a warning.
- Saved example responses, Postman cloud state, flows, monitors, mocks, and protocol-profile behavior: not imported.

## Environments

Postman `values` become environment variables with fresh internal IDs and enabled flags.

- Default/text values remain ordinary local text values.
- Secret variables containing an `op://...` value become 1Password references.
- Any other exported secret plaintext is discarded. The variable gets an empty 1Password reference and a warning. This intentional data loss prevents importing plaintext credentials into a reference-only secret store.
- Unnamed/malformed variable rows are skipped with a warning.

Malformed or unrelated JSON does not modify existing collections or environments.
