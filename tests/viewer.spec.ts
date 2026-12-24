import { expect, test, type Page } from '@playwright/test';

async function open(page: Page) {
  const external: string[] = [];
  page.on('pageerror', (error) => console.error(error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(msg.text().slice(0, 400));
  });
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== '127.0.0.1' && url.protocol.startsWith('http')) {
      external.push(url.href);
      return route.abort();
    }
    return route.continue();
  });
  await page.goto('/');
  await expect(page.getByTestId('performance')).toBeEnabled({ timeout: 30000 });
  await expect(page.getByText(/^\d+ FPS$/)).toBeVisible();
  expect(external).toEqual([]);
}

test('bundled scene, headwear, animation, tap and offline controls', async ({
  page,
  context,
}, info) => {
  await open(page);
  await context.setOffline(true);
  const hat = page.getByRole('switch');
  const selected = (name: string) =>
    expect(page.getByRole('button', { name, exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  await selected('Idle');
  await expect(hat).toBeChecked();
  await page.screenshot({ path: info.outputPath('idle.png') });
  await hat.click();
  await expect(hat).not.toBeChecked();
  await page.getByRole('button', { name: 'Walk' }).click();
  await selected('Walk');
  await page.screenshot({ path: info.outputPath('walk.png') });
  await page.getByTestId('orbit').click();
  await selected('Play');
  await selected('Walk');
  await hat.click();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await selected('Play');
  await selected('Walk');
});

test('the performance panel can start and stop recording', async ({ page }) => {
  await open(page);
  await page.getByTestId('performance').click();
  await expect(page.getByText(/\d+ draws.*\d+ triangles/)).toBeVisible();
  await page.getByText('Start 60-second test').click();
  await expect(page.getByText(/s \/ 60s/)).toBeVisible();
  await page.getByTestId('performance').click();
  await expect(page.getByTestId('summary')).toBeVisible();
  await page.getByText('Stop test').click();
  await expect(page.getByText(/^\d+ FPS$/)).toBeVisible();
});

test('drag, zoom and reset keep the animation running', async ({ page, browserName }, info) => {
  await open(page);
  const canvas = page.locator('canvas');
  // Idle motion changes every frame. Measure the colored coat's area instead
  // of treating any change between two screenshots as a successful zoom.
  async function area(file?: string) {
    const bytes = await canvas.screenshot({ path: file });
    return page.evaluate(
      async (src) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        const sample = document.createElement('canvas');
        sample.width = image.width;
        sample.height = image.height;
        const ctx = sample.getContext('2d')!;
        ctx.drawImage(image, 0, 0);
        const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
        let count = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i] > 145 && pixels[i + 1] < pixels[i] * 0.8 && pixels[i + 2] < 145) count++;
        }
        return count;
      },
      'data:image/png;base64,' + bytes.toString('base64'),
    );
  }
  const initial = await area();
  expect(initial).toBeGreaterThan(3000);
  await page.mouse.move(90, 360);
  await page.mouse.down();
  await page.mouse.move(235, 360, { steps: 8 });
  await page.mouse.up();
  await page.mouse.wheel(0, 250);
  await expect(page.getByRole('button', { name: 'Idle' })).toHaveAttribute('aria-selected', 'true');
  await page.waitForTimeout(400);
  expect(await area(info.outputPath('orbit.png'))).toBeLessThan(initial * 0.84);
  await page.getByRole('button', { name: 'Reset view' }).click();
  await page.waitForTimeout(400);
  expect(await area(info.outputPath('reset.png'))).toBeGreaterThan(initial * 0.85);
  if (browserName === 'chromium') {
    const touch = await page.context().newCDPSession(page);
    await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
    const pair = (gap: number) => [
      { x: 195 - gap, y: 305, id: 1 },
      { x: 195 + gap, y: 305, id: 2 },
    ];
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pair(50) });
    for (const gap of [55, 65, 75]) {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pair(gap) });
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(400);
    expect(await area(info.outputPath('pinch.png'))).toBeGreaterThan(initial * 1.3);
    await expect(page.getByRole('button', { name: 'Idle' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  }
});

test('unavailable model gives a clear error', async ({ page }, info) => {
  await page.route(/\.glb(\?|$)/, (r) => r.abort());
  await page.goto('/');
  await expect(page.getByTestId('load-error')).toBeVisible({ timeout: 22000 });
  await expect(page.getByText('Mochi couldn’t load')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('unavailable.png') });
  await page.unrouteAll();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText(/^\d+ FPS$/)).toBeVisible();
});

test('a slow first launch can finish without retrying', async ({ page }, info) => {
  const blocked = Promise.withResolvers<void>();
  await page.route(/\.glb(\?|$)/, async (route) => {
    await blocked.promise;
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Still getting ready')).toBeVisible({ timeout: 30000 });
  await page.screenshot({ path: info.outputPath('slow-start.png') });
  blocked.resolve();
  await expect(page.getByText(/^\d+ FPS$/)).toBeVisible();
  await expect(page.getByTestId('load-error')).toHaveCount(0);
});
