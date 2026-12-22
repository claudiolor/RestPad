import {
  test,
  expect,
  _electron as electron,
  type ElectronApplication,
  type Page,
} from '@playwright/test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { startHttpTestServer } from '../helpers/httpTestServer';
import type { RestClientApi } from '../../src/shared/ipc';

async function launch(userData: string): Promise<{ app: ElectronApplication; page: Page }> {
  const app = await electron.launch({
    args: ['.'],
    env: {
      ...process.env,
      RESTCLIENTUI_TEST_MODE: '1',
      RESTCLIENTUI_USER_DATA_DIR: userData,
      RESTCLIENTUI_TEST_SECRETS: '1',
    },
  });
  const page = await app.firstWindow();
  await expect(page.getByText('RestClient', { exact: true })).toBeVisible();
  return { app, page };
}

test('creates, sends, versions and persists a local request with environments', async () => {
  const userData = await mkdtemp(path.join(tmpdir(), 'restclientui-e2e-'));
  const server = await startHttpTestServer(async (request, response, body) => {
    await new Promise((resolve) => setTimeout(resolve, 150));
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(
      JSON.stringify({
        method: request.method,
        url: request.url,
        body,
        authorization: request.headers.authorization,
      }),
    );
  });
  let application: ElectronApplication | undefined;
  try {
    const launched = await launch(userData);
    application = launched.app;
    const page = launched.page;
    expect(await page.evaluate(() => typeof require)).toBe('undefined');
    expect(
      await page.evaluate(
        () => typeof (window as unknown as { restClient: RestClientApi }).restClient.sendRequest,
      ),
    ).toBe('function');

    const newCollectionButton = page.getByRole('button', { name: 'New collection', exact: true });
    const buttonBounds = await newCollectionButton.boundingBox();
    const iconBounds = await newCollectionButton.locator('svg[data-icon="add"]').boundingBox();
    expect(buttonBounds).not.toBeNull();
    expect(iconBounds).not.toBeNull();
    expect(
      Math.abs(
        iconBounds!.y + iconBounds!.height / 2 - (buttonBounds!.y + buttonBounds!.height / 2),
      ),
    ).toBeLessThanOrEqual(1);
    await newCollectionButton.click();
    await page.getByLabel('Collection name').fill('Local API');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.locator('.collection-group > summary').hover();
    await page.getByRole('button', { name: 'Actions for Local API' }).click();
    await page.getByRole('button', { name: 'Add request to Local API' }).click();
    await page.getByLabel('Request name').fill('Echo');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Echo', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Manage environments' }).click();
    await page.getByRole('button', { name: 'New', exact: true }).click();
    await page.getByLabel('Environment name').fill('Local');
    await page.getByRole('button', { name: 'Add variable', exact: true }).click();
    await page.getByLabel('Variable 1 key').fill('host');
    await page.getByLabel('Variable 1 value').fill(new URL(server.url).host);
    await page.getByRole('button', { name: 'Add variable', exact: true }).click();
    await page.getByLabel('Variable 2 key').fill('previewSecret');
    await page.getByLabel('Variable 2 kind').selectOption('secret');
    await page.getByLabel('Variable 2 secret reference').fill('op://Local/API/token');
    const rows = page.locator('.environment-variable-row');
    expect(await rows.nth(0).evaluate((row) => getComputedStyle(row).gridTemplateColumns)).toBe(
      await rows.nth(1).evaluate((row) => getComputedStyle(row).gridTemplateColumns),
    );
    const textRowBounds = await rows.nth(0).boundingBox();
    const secretRowBounds = await rows.nth(1).boundingBox();
    expect(secretRowBounds?.width).toBe(textRowBounds?.width);
    expect(secretRowBounds?.height).toBe(textRowBounds?.height);
    const referenceBounds = await page.getByLabel('Variable 2 secret reference').boundingBox();
    expect(referenceBounds?.width).toBeGreaterThan(150);
    const listLayout = await page.locator('.variable-list').evaluate((list) => {
      const style = getComputedStyle(list);
      return {
        clientWidth: list.clientWidth,
        scrollWidth: list.scrollWidth,
        overflowX: style.overflowX,
        scrollbarWidth: style.scrollbarWidth,
        scrollbarColor: style.scrollbarColor,
      };
    });
    expect(listLayout.overflowX).toBe('hidden');
    expect(listLayout.scrollWidth).toBeLessThanOrEqual(listLayout.clientWidth + 1);
    expect(listLayout.scrollbarWidth).toBe('thin');
    const sidebarScrollbarColor = await page
      .locator('.collection-tree')
      .evaluate((tree) => getComputedStyle(tree).scrollbarColor);
    expect(listLayout.scrollbarColor).toBe(sidebarScrollbarColor);
    const activeBeforeClone = await page.evaluate(
      async () =>
        (await (window as unknown as { restClient: RestClientApi }).restClient.getWorkspace())
          .settings.activeEnvironmentId,
    );
    await page.getByRole('button', { name: 'Save environment' }).click();
    await expect(page.getByRole('status')).toHaveText('Saved');
    const savedFeedbackBounds = await page.getByRole('status').boundingBox();
    const saveEnvironmentBounds = await page
      .getByRole('button', { name: 'Save environment' })
      .boundingBox();
    expect(savedFeedbackBounds).not.toBeNull();
    expect(saveEnvironmentBounds).not.toBeNull();
    const feedbackGap =
      saveEnvironmentBounds!.x - (savedFeedbackBounds!.x + savedFeedbackBounds!.width);
    expect(feedbackGap).toBeGreaterThanOrEqual(0);
    expect(feedbackGap).toBeLessThanOrEqual(10);
    await expect(page.getByRole('status')).toHaveCount(0, { timeout: 3000 });
    await page.getByRole('button', { name: 'Actions for Local', exact: true }).click();
    await page.getByRole('button', { name: 'Clone', exact: true }).click();
    await expect(page.getByLabel('Environment name')).toHaveValue('Local copy');
    const environmentNameBounds = await page.getByLabel('Environment name').boundingBox();
    const environmentOptions = page.getByRole('button', {
      name: 'Actions for Local copy',
      exact: true,
    });
    const environmentOptionsBounds = await environmentOptions.boundingBox();
    expect(
      Math.abs(
        environmentOptionsBounds!.y +
          environmentOptionsBounds!.height / 2 -
          (environmentNameBounds!.y + environmentNameBounds!.height / 2),
      ),
    ).toBeLessThanOrEqual(1);
    const activeAfterClone = await page.evaluate(
      async () =>
        (await (window as unknown as { restClient: RestClientApi }).restClient.getWorkspace())
          .settings.activeEnvironmentId,
    );
    expect(activeAfterClone).toBe(activeBeforeClone);
    await page.getByRole('button', { name: 'Close dialog' }).click();

    await page.getByLabel('Request URL').fill('http://{{host}}/echo');
    const hostVariable = page.getByRole('button', { name: 'Edit host in URL' });
    await hostVariable.hover();
    const tooltip = page.getByRole('tooltip');
    await expect(tooltip).toContainText(new URL(server.url).host);
    const visibleRatio = await tooltip.evaluate(
      (element) =>
        new Promise<number>((resolve) => {
          const observer = new IntersectionObserver((entries) => {
            resolve(entries[0]?.intersectionRatio ?? 0);
            observer.disconnect();
          });
          observer.observe(element);
        }),
    );
    expect(visibleRatio).toBe(1);
    await hostVariable.click();
    await expect(page.getByLabel('Value for {{host}}')).toHaveValue(new URL(server.url).host);
    await page.getByRole('button', { name: 'Save variable' }).click();
    await expect(page.getByRole('dialog', { name: 'Edit variable host' })).toHaveCount(0);

    const longUrlInput = page.getByLabel('Request URL');
    await longUrlInput.fill(`https://${'long-path/'.repeat(30)}{{host}}`);
    await longUrlInput.press('End');
    await expect
      .poll(() => longUrlInput.evaluate((input: HTMLInputElement) => input.scrollLeft))
      .toBeGreaterThan(0);
    await hostVariable.click({ delay: 100 });
    await expect(page.getByRole('dialog', { name: 'Edit variable host' })).toBeVisible();
    await expect(page.getByLabel('Value for {{host}}')).toHaveValue(new URL(server.url).host);
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await longUrlInput.fill(`http://{{host}}/echo`);

    await page.getByLabel('HTTP method').selectOption('POST');
    const requestTabs = page.getByRole('navigation', { name: 'Request sections' });
    await requestTabs.getByRole('button', { name: 'Body', exact: true }).click();
    const rawBody = page.getByLabel('Raw request body');
    await rawBody.fill('{"one":1}');
    const propertyColor = await rawBody
      .locator('span')
      .filter({ hasText: /^"one"$/ })
      .first()
      .evaluate((element) => getComputedStyle(element).color);
    expect(propertyColor).toBe('rgb(182, 243, 107)');
    await rawBody.press('Meta+/');
    await expect(rawBody).toContainText('// {"one":1}');
    const commentStyles = await rawBody
      .locator('.cm-line')
      .first()
      .locator('span')
      .evaluateAll((elements) =>
        elements.map((element) => {
          const style = getComputedStyle(element);
          return { text: element.textContent, color: style.color, fontStyle: style.fontStyle };
        }),
      );
    expect(
      commentStyles.every(
        (style) => style.color === 'rgb(113, 123, 137)' && style.fontStyle === 'italic',
      ),
    ).toBe(true);
    expect(commentStyles.map((style) => style.text).join('')).toContain('{"one":1}');
    await rawBody.press('Meta+/');
    await expect(rawBody).toContainText('{"one":1}');
    await rawBody.press('Meta+Shift+F');
    await expect(rawBody).toContainText('"one": 1');
    await rawBody.fill('{"iteration":1}');
    await page.evaluate(async () => {
      const restClient = (window as unknown as { restClient: RestClientApi }).restClient;
      const workspace = await restClient.getWorkspace();
      const environment = workspace.environments[0]!;
      await restClient.updateEnvironment({
        ...environment,
        variables: [
          ...environment.variables,
          {
            id: 'e2e-secret',
            key: 'apiToken',
            kind: 'secret',
            enabled: true,
            providerId: 'test',
            reference: 'e2e-reference',
          },
        ],
      });
    });
    await page.locator('.collection-group > summary').hover();
    await page.getByRole('button', { name: 'Actions for Local API' }).click();
    await page.getByRole('button', { name: 'Edit authentication for Local API' }).click();
    await expect(page.getByLabel('Auth type').locator('option[value="inherit"]')).toHaveCount(0);
    await page.getByLabel('Auth type').selectOption('bearer');
    await page.getByLabel('Bearer token').fill('{{apiToken}}');
    await page.getByRole('button', { name: 'Save authentication' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await requestTabs.getByRole('button', { name: 'Auth', exact: true }).click();
    await expect(page.getByLabel('Auth type')).toHaveValue('inherit');
    await page.getByRole('button', { name: /^Save ⌘S$/ }).click();
    await expect(page.getByText('Unsaved changes')).toHaveCount(0);
    const sendButton = page.getByRole('button', { name: /Send/ });
    const sendBounds = await sendButton.boundingBox();
    await sendButton.click();
    const progress = page.getByRole('status');
    await expect(progress).toHaveText('Sending request…');
    await expect(progress).toHaveClass('response-loading');
    await expect(progress.locator('.request-spinner')).toBeVisible();
    await expect(page.locator('.send-progress')).toHaveCount(0);
    const cancelButton = page.getByRole('button', { name: 'Cancel', exact: true });
    await expect(cancelButton).toBeVisible();
    const cancelBounds = await cancelButton.boundingBox();
    expect(cancelBounds?.width).toBe(sendBounds?.width);
    expect(cancelBounds?.height).toBe(sendBounds?.height);
    await expect(page.getByText('200 OK')).toBeVisible();
    await expect(page.getByRole('button', { name: /Send/ })).toBeVisible();
    const responseBody = page.getByLabel('Response body');
    await expect(responseBody).toContainText('"method": "POST"');
    await expect(responseBody).toContainText('"body": "{\\"iteration\\":1}\\n"');
    await expect(responseBody).toContainText('"authorization": "Bearer resolved:e2e-reference"');

    await requestTabs.getByRole('button', { name: 'Body', exact: true }).click();
    await page.getByLabel('Raw request body').fill('{"iteration":2}');
    await page.getByRole('button', { name: /^Save ⌘S$/ }).click();
    await requestTabs.getByRole('button', { name: /Versions/ }).click();
    await page.getByLabel('New version name').fill('Release body');
    await page.getByRole('button', { name: 'Save current body as named version' }).click();
    await expect(page.getByText('Release body', { exact: true })).toBeVisible();
    await expect(page.getByText('Automatic save', { exact: true })).toHaveCount(2);
    expect(await readFile(path.join(userData, 'workspace', 'environments.json'), 'utf8')).toContain(
      'e2e-reference',
    );
    expect(
      await readFile(path.join(userData, 'workspace', 'environments.json'), 'utf8'),
    ).not.toContain('resolved:e2e-reference');

    await application.close();
    application = undefined;
    const relaunched = await launch(userData);
    application = relaunched.app;
    await expect(relaunched.page.getByText('Local API', { exact: true })).toBeVisible();
    await relaunched.page.getByRole('button', { name: /Echo/ }).click();
    await relaunched.page.getByRole('button', { name: /Versions/ }).click();
    await expect(relaunched.page.getByText('Release body', { exact: true })).toBeVisible();
    await relaunched.page.locator('.collection-group > summary').hover();
    await relaunched.page.getByRole('button', { name: 'Actions for Local API' }).click();
    await relaunched.page
      .getByRole('button', { name: 'Edit authentication for Local API' })
      .click();
    await expect(relaunched.page.getByLabel('Auth type')).toHaveValue('bearer');
    await expect(relaunched.page.getByLabel('Bearer token')).toHaveValue('{{apiToken}}');
    await relaunched.page.getByRole('button', { name: 'Close dialog' }).click();
    expect(await relaunched.page.getByLabel('ENVIRONMENT', { exact: true }).inputValue()).not.toBe(
      '',
    );
  } finally {
    if (application) await application.close();
    await server.close();
    await rm(userData, { recursive: true, force: true });
  }
});
