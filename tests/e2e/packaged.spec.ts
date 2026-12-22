import { test, expect, _electron as electron } from '@playwright/test';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { RestClientApi } from '../../src/shared/ipc';

const executablePath = process.env.RESTCLIENTUI_PACKAGED_PATH;
test.skip(!executablePath, 'Set RESTCLIENTUI_PACKAGED_PATH to the built macOS binary.');

test('packaged app uses the branded application icon', async () => {
  const contentsDirectory = path.resolve(executablePath!, '..', '..');
  const infoPlist = await readFile(path.join(contentsDirectory, 'Info.plist'), 'utf8');
  expect(infoPlist).toMatch(/<key>CFBundleIconFile<\/key>\s*<string>icon\.icns<\/string>/);
  expect((await stat(path.join(contentsDirectory, 'Resources', 'icon.icns'))).size).toBeGreaterThan(
    0,
  );
});

test('packaged app launches and loads the external SDK without authorizing', async () => {
  const userData = await mkdtemp(path.join(tmpdir(), 'restclientui-packaged-'));
  let application: Awaited<ReturnType<typeof electron.launch>> | undefined;
  try {
    application = await electron.launch({
      executablePath: executablePath!, // Guarded by test.skip above.
      args: [],
      env: { ...process.env, RESTCLIENTUI_TEST_MODE: '1', RESTCLIENTUI_USER_DATA_DIR: userData },
    });
    const page = await application.firstWindow();
    await expect(page.getByText('RestClient', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => typeof require)).toBe('undefined');
    const status = await page.evaluate(async () => {
      const restClient = (window as unknown as { restClient: RestClientApi }).restClient;
      const workspace = await restClient.getWorkspace();
      await restClient.updateSettings({
        ...workspace.settings,
        onePasswordAccount: 'Synthetic account, no authorization',
      });
      return restClient.getProviderStatus('onepassword');
    });
    expect(status).toMatchObject({ available: true, configured: true });
  } finally {
    if (application) await application.close();
    await rm(userData, { recursive: true, force: true });
  }
});
