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
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  const selected = (name: string) =>
    expect(page.getByRole('button', { name, exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  await selected('Idle');
  await page.screenshot({ path: info.outputPath('idle.png') });
  await click('Accessories');
  await selected('Daisy');
  await context.setOffline(true);
  await click('None');
  await selected('None');
  await click('Walk');
  await selected('Walk');
  await click('Done');
  await page.screenshot({ path: info.outputPath('walk.png') });
  await page.getByTestId('orbit').click();
  await selected('Play');
  await selected('Walk');
  await click('Accessories');
  await selected('None');
  await click('Daisy');
  await selected('Daisy');
  await click('Play');
  await selected('Play');
  await selected('Walk');
});

test('mix, replace and remove accessories on an animated pet', async ({ page }, info) => {
  await open(page);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const tab = (name: string) => page.getByRole('tab', { name, exact: true });
  await button('Walk').click();
  await button('Accessories').click();

  for (const [category, items] of Object.entries({
    Hats: ['Daisy', 'Beanie', 'Crown'],
    Glasses: ['Round', 'Shades', 'Hearts'],
    Collars: ['Paw tag', 'Bandana', 'Bow tie'],
    Outfits: ['Hoodie', 'Sailor', 'Bee'],
  })) {
    await tab(category).click();
    await expect(tab(category)).toHaveAttribute('aria-selected', 'true');
    await button('None').click();
    let previous = 'None';
    for (const name of items) {
      await button(name).click();
      await expect(button(name)).toHaveAttribute('aria-selected', 'true');
      await expect(button(previous)).toHaveAttribute('aria-selected', 'false');
      previous = name;
    }
    await page.screenshot({ path: info.outputPath(`${category}.png`) });
  }

  await button('Done').click();
  await expect(button('Walk')).toHaveAttribute('aria-selected', 'true');
  // The coat, shadow and four independent wearables each contribute one draw.
  await button('Performance').click();
  await expect(page.getByText(/6 draws ·/)).toBeVisible();
  await button('Close').click();
  await button('Accessories').click();
  await expect(button('Crown')).toHaveAttribute('aria-selected', 'true');
  await button('Crown').click();
  await expect(button('None')).toHaveAttribute('aria-selected', 'true');
  await tab('Collars').click();
  await expect(button('Bow tie')).toHaveAttribute('aria-selected', 'true');
  await button('Clear all').click();
  await expect(button('Clear all')).toBeDisabled();
  await expect(button('None')).toHaveAttribute('aria-selected', 'true');
  await button('Performance').click();
  await expect(page.getByText(/2 draws ·/)).toBeVisible();
});

test('detailed coats keep a single pet draw across dog and cat rigs', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (/shader error|invalid_operation|program not valid/i.test(message.text()))
      errors.push(message.text());
  });
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await open(page);
  await click('Performance');
  await expect(page.getByText(/3 draws · 6\d{4} triangles/)).toBeVisible();
  await click('Close');
  await page.screenshot({ path: info.outputPath('detailed-dog.png') });
  await click('My pets');
  await click('New pet');
  await page.getByLabel('Pet name').fill('Misty');
  await click('Cat');
  await click('Choose breed');
  await page.getByLabel('Search breeds').fill('British Shorthair');
  for (const label of ['British Shorthair', 'Apply', 'Classic', 'Marks Snow', 'Save', 'Walk'])
    await click(label);
  await click('Performance');
  await expect(page.getByText(/2 draws · 5\d{4} triangles/)).toBeVisible();
  await click('Close');
  await page.screenshot({ path: info.outputPath('detailed-cat.png') });
  await click('Accessories');
  await page.getByRole('tab', { name: 'Collars' }).click();
  await click('Bow tie');
  // The red bow should sit in front of the white bib, clear of the jaw.
  const { PNG } = require('pngjs');
  await expect.poll(async () => {
    const { data } = PNG.sync.read(await page.locator('canvas').screenshot());
    let red = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 145 && data[i + 1] < 80 && data[i + 2] < 85) red++;
    }
    return red;
  }).toBeGreaterThan(250);
  await page.screenshot({ path: info.outputPath('cat-bow.png') });
  await expect(page.getByTestId('load-error')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the privacy policy works offline from My pets and the empty library', async ({ page }, info) => {
  await open(page);
  await page.getByRole('button', { name: 'My pets' }).click();
  await page.context().setOffline(true);
  const policy = page.getByRole('button', { name: 'Privacy policy', exact: true });
  await policy.click();
  await expect(page.getByText('FurBihis privacy policy')).toBeVisible();
  await page.screenshot({ path: info.outputPath('privacy.png'), animations: 'disabled' });
  await page.getByText('Contact', { exact: true }).scrollIntoViewIfNeeded();
  await expect(page.getByText(/developer support email/)).toBeInViewport();
  await page.getByRole('button', { name: 'Close privacy policy' }).click();
  await page.getByRole('button', { name: 'Edit Mochi' }).click();
  await page.getByRole('button', { name: 'Delete pet', exact: true }).click();
  await page.getByRole('button', { name: 'Delete permanently' }).click();
  await policy.click();
  await expect(page.getByText('FurBihis privacy policy')).toBeVisible();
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

test('two pets keep distinct fits, coats and clothing after relaunch and deletion', async ({
  page,
}, info) => {
  test.setTimeout(100000);
  await open(page);
  const b = (name: string) => page.getByRole('button', { name, exact: true });
  const click = (name: string) => b(name).click();
  const tab = (name: string) => page.getByRole('tab', { name }).click();
  const selected = (name: string) => expect(b(name)).toHaveAttribute('aria-selected', 'true');
  await click('Accessories');
  await click('Adjust fit');
  await click('Increase Height');
  await tab('Rotate');
  await click('Increase Tilt');
  await tab('Scale');
  await click('Increase Size');
  await click('Back');
  await click('Done');
  await click('My pets');
  await click('New pet');
  await expect(b('Save')).toBeDisabled();
  await page.getByLabel('Pet name').fill('Pepper');
  await click('Cat');
  await click('Tall');
  await click('Tabby');
  await click('Coat Slate');
  await click('Marks Snow');
  await page.screenshot({ path: info.outputPath('editor.png') });
  await click('Save');
  await click('Sit');
  await selected('Sit');
  await click('Accessories');
  await click('Daisy');
  await click('Adjust fit');
  await tab('Scale');
  await expect(page.getByText('100%')).toBeVisible();
  await click('Decrease Size');
  await expect(page.getByText('95%')).toBeVisible();
  await click('Back');
  await tab('Outfits');
  await click('Bee');
  await click('Done');
  await page.reload();
  await expect(page.getByText(/^\d+ FPS$/)).toBeVisible();
  await expect(page.getByText('Pepper')).toBeVisible();
  await click('Accessories');
  await selected('Daisy');
  await click('Adjust fit');
  await tab('Scale');
  await expect(page.getByText('95%')).toBeVisible();
  await click('Reset fit');
  await expect(page.getByText('100%')).toBeVisible();
  await click('Back');
  await tab('Outfits');
  await selected('Bee');
  await click('Done');
  await click('My pets');
  await click('Edit Pepper');
  for (const name of ['Cat', 'Tall', 'Tabby', 'Coat Slate', 'Marks Snow']) await selected(name);
  await click('Compact');
  await click('Cancel');
  await click('Select Mochi');
  await click('Accessories');
  await selected('Daisy');
  await click('Adjust fit');
  await expect(page.getByText('2 cm')).toBeVisible();
  await tab('Rotate');
  await expect(page.getByText('5°')).toBeVisible();
  await tab('Scale');
  await expect(page.getByText('105%')).toBeVisible();
  await page.screenshot({ path: info.outputPath('fit.png') });
  await click('Back');
  await tab('Outfits');
  await selected('None');
  await click('Done');
  await click('My pets');
  await click('Edit Pepper');
  await click('Delete pet');
  await click('Keep pet');
  await click('Delete pet');
  await click('Delete permanently');
  await click('My pets');
  await expect(b('Select Pepper')).toHaveCount(0);
  await click('Edit Mochi');
  await click('Delete pet');
  await click('Delete permanently');
  await page.reload();
  await expect(b('New pet')).toBeVisible();
  await page.screenshot({ path: info.outputPath('empty.png') });
  await click('New pet');
  await page.getByLabel('Pet name').fill('Bean');
  await click('Save');
  await expect(page.getByText('Bean')).toBeVisible();
  await expect(page.getByText(/^\d+ FPS$/)).toBeVisible();
});

test('failed save retains the draft and previous pet until retry', async ({ page }, info) => {
  await open(page);
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await click('My pets');
  await click('Edit Mochi');
  await page.getByLabel('Pet name').fill('Poppy');
  await page.evaluate(() => {
    Object.defineProperty(Storage.prototype, 'setItem', {
      configurable: true,
      value() {
        throw new Error('full');
      },
    });
  });
  await click('Save');
  await expect(page.getByText(/Free some device storage/)).toBeVisible();
  await expect(page.getByLabel('Pet name')).toHaveValue('Poppy');
  await page.screenshot({ path: info.outputPath('storage-full.png') });
  await page.reload();
  await expect(page.getByText('Mochi')).toBeVisible();
});

test('Accessories and Done animate without resizing the live canvas or resetting the pet', async ({
  page,
}, info) => {
  await open(page);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Walk').click();
  await page.mouse.move(110, 300);
  await page.mouse.down();
  await page.mouse.move(190, 340, { steps: 6 });
  await page.mouse.up();
  const original = await page.$('canvas');
  if (!original) throw new Error('Missing viewer');
  const saved = await page.evaluate(() => localStorage.getItem('furbihis-library'));
  const sample = async (name: 'Accessories' | 'Done') => {
    const start = await original.evaluate((canvas) => {
      const rect = canvas.getBoundingClientRect();
      return {
        width: canvas.width,
        height: canvas.height,
        aspect: rect.width / rect.height,
        center: rect.y + rect.height / 2,
      };
    });
    // Sample from the actual click event through both motion and settling.
    const frames = await button(name).evaluate(
      (el, canvas) =>
        new Promise<{ center: number; aspect: number; size: string; connected: boolean }[]>(
          (resolve) => {
            const samples: { center: number; aspect: number; size: string; connected: boolean }[] =
              [];
            const begin = performance.now();
            function take() {
              const rect = canvas.getBoundingClientRect();
              samples.push({
                center: rect.y + rect.height / 2,
                aspect: rect.width / rect.height,
                size: canvas.width + 'x' + canvas.height,
                connected: canvas.isConnected,
              });
              if (performance.now() - begin < 850) requestAnimationFrame(take);
              else resolve(samples);
            }
            (el as HTMLElement).click();
            take();
          },
        ),
      original,
    );
    expect(
      frames.every((frame) => frame.connected && frame.size === start.width + 'x' + start.height),
    ).toBe(true);
    expect(Math.max(...frames.map((f) => Math.abs(f.aspect - start.aspect)))).toBeLessThan(0.001);
    const sign = name === 'Accessories' ? -1 : 1;
    const offsets = frames.map((frame) => (frame.center - start.center) * sign);
    const end = offsets.at(-1)!;
    expect(end).toBeGreaterThan(25);
    expect(offsets.filter((y) => y > 1 && y < end - 1).length).toBeGreaterThanOrEqual(2);
    expect(offsets.every((y, i) => !i || y >= offsets[i - 1] - 0.6)).toBe(true);
    await expect(button('Walk')).toHaveAttribute('aria-selected', 'true');
    await page.screenshot({ path: info.outputPath(name + '.png') });
    return end;
  };
  const rise = await sample('Accessories');
  await expect(button('Daisy')).toHaveAttribute('aria-selected', 'true');
  const fall = await sample('Done');
  expect(fall).toBeCloseTo(rise, 0);
  expect(await page.evaluate(() => localStorage.getItem('furbihis-library'))).toBe(saved);
});
