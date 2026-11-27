# Secret providers

## Contract

Providers implement `SecretProvider` from `src/main/secrets/types.ts`:

```ts
interface SecretProvider {
  readonly id: string;
  readonly label: string;
  isAvailable(): Promise<ProviderAvailability>;
  resolve(reference: string): Promise<string>;
}
```

Register providers in the main-process registry during window/service initialization. A secret environment variable stores only:

```ts
{
  kind: 'secret',
  providerId: 'your-provider',
  reference: 'provider-specific-reference',
  // key, id, enabled
}
```

There is deliberately no `value` field. The store rejects any secret entry containing a plaintext `value` property.

## Security requirements for new providers

- Import and execute provider code only in the main process.
- Validate the provider-specific reference before making external calls.
- Return resolved values only to the caller in main. Do not log them, write them to settings/history, or send them through a general provider API.
- SDK clients/configuration may remain in main memory if provider authentication allows it. Resolved secret values are scoped to one send and must not be cached between sends.
- Use bounded operations when the provider API supports cancellation/timeouts, while allowing user authorization prompts enough time to complete.
- Convert native/provider errors to actionable messages without including raw errors when those might contain a secret, a resolved URL, or credentials.
- Inject provider clients/process adapters in tests. Never require real account secrets for automated tests.

## 1Password implementation

`OnePasswordSdkProvider` uses pinned `@1password/sdk` 0.5.0:

```ts
const client = await sdk.createClient({
  auth: new sdk.DesktopAuth(accountNameOrUuid),
  integrationName: 'RestClientUI',
  integrationVersion: '0.1.0',
});
const value = await client.secrets.resolve('op://vault/item/field');
```

The account name/UUID is a non-secret app setting. The desktop app owns authorization; RestClientUI never receives or provisions a service-account token. Initialization is lazy and retried after failure. The client is recreated when the configured account changes. The current status method confirms configuration without forcing an authorization prompt; actual desktop/authorization errors are surfaced on resolution.

The SDK is externalized by `electron-vite` and shared-library/WASM/native assets are included/unpacked for Electron packaging. Test the packaged artifact after SDK/electron-builder changes, not only `npm run dev`.

## Postman secret imports

A Postman secret whose value already looks like `op://...` becomes a 1Password reference. Other exported secret plaintext is discarded and replaced by an empty reference plus a visible import warning. The user must deliberately choose the provider and configure the replacement reference before sending.
