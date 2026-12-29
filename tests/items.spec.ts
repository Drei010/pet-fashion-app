import { expect, test, type Page } from '@playwright/test';
import type { Library } from '../src/pets';

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const click = (p: Page, name: string) => button(p, name).click();
const tab = (p: Page, name: string) => p.getByRole('tab', { name, exact: true }).click();
const read = (p: Page): Promise<Library> =>
  p.evaluate(() => JSON.parse(localStorage.getItem('furbihis-library')!));

async function start(page: Page) {
  await page.goto('/');
  await expect(page.getByTestId('performance')).toBeEnabled({ timeout: 30000 });
  await click(page, 'Accessories');
}

// Draw independent targets rather than feeding the matcher its own reference pixels.
async function upload(
  page: Page,
  kind: 'neck' | 'dress' | 'blank' | 'bad' | 'cap' | 'glasses' | 'shirt',
) {
  const png = await page.evaluate((kind) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 400;
    const c = canvas.getContext('2d')!;
    c.fillStyle = 'white';
    c.fillRect(0, 0, 400, 400);
    if (kind === 'neck') {
      c.strokeStyle = '#158a84';
      c.lineWidth = 36;
      c.beginPath();
      c.ellipse(200, 185, 145, 71, 0, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#f6b428';
      c.beginPath();
      c.arc(200, 292, 30, 0, Math.PI * 2);
      c.fill();
    } else if (kind === 'dress') {
      c.fillStyle = '#d94078';
      c.fill(new Path2D('M130 45 L270 45 L262 168 L325 344 Q200 382 75 344 L138 168 Z'));
      c.fillStyle = '#ffd15c';
      c.fillRect(132, 162, 136, 18);
    }
    if (kind === 'cap') {
      c.fillStyle = '#7750AB';
      c.fill(new Path2D('M85 230 Q85 92 200 92 Q315 92 315 230 Z'));
      c.fillStyle = '#f29933';
      c.fillRect(54, 218, 292, 30);
    } else if (kind === 'glasses') {
      c.lineWidth = 18;
      c.strokeStyle = '#245667';
      for (const x of [113, 287]) {
        c.beginPath();
        c.ellipse(x, 197, 67, 53, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.fillStyle = '#235566';
      c.fillRect(172, 182, 56, 18);
    } else if (kind === 'shirt') {
      c.fillStyle = '#0e9786';
      c.fill(new Path2D('M94 68 L306 68 L342 116 L324 322 L76 322 L58 116 Z'));
      c.fillStyle = '#f6c443';
      c.fillRect(90, 85, 220, 17);
    }
    return canvas.toDataURL().split(',')[1];
  }, kind);
  const picker = page.waitForEvent('filechooser');
  await click(page, 'Import');
  await (
    await picker
  ).setFiles({
    name: 'fixture.png',
    mimeType: 'image/png',
    buffer: kind === 'bad' ? Buffer.from('invalid') : Buffer.from(png, 'base64'),
  });
  if (kind !== 'bad') await expect(button(page, 'Review item image')).toBeVisible();
}

test('photo collar, separate fit preview, edit, cancel and local restart', async ({
  page,
  context,
}, info) => {
  const external: string[] = [];
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && new URL(r.url()).hostname !== '127.0.0.1')
      external.push(r.url());
  });
  await start(page);
  const before = await read(page);
  await context.setOffline(true);
  await tab(page, 'Collars');
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath('wardrobe.png') });
  await click(page, 'From photo');
  await upload(page, 'neck');
  const choices = page.getByRole('button', { name: /^Try / });
  await expect(choices).toHaveCount(3);
  await choices.last().scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({ path: info.outputPath('matches.png') });
  const initial = await choices.allTextContents();
  const photo = button(page, 'Review item image');
  const size = (await photo.boundingBox())!;
  await photo.click({ position: { x: 3, y: 3 } });
  await photo.click({ position: { x: size.width - 3, y: size.height - 3 } });
  await expect(button(page, 'Reset crop')).toBeVisible();
  for (let i = 0; i < 4; i++) await click(page, 'Rotate');
  await expect(choices).toHaveText(initial);
  await click(page, 'Detail');
  await upload(page, 'bad');
  await expect(page.getByText(/Can’t read this file/)).toBeVisible();
  await upload(page, 'dress');
  await click(page, 'Remove view');
  await click(page, 'Front');
  await expect(choices).toHaveText(initial);
  await choices.first().click();
  await page.getByLabel('Item name').fill('Lagoon');
  await tab(page, 'Shape');
  await click(page, 'Increase Trim');
  await tab(page, 'Colors');
  await click(page, 'Dots');
  await click(page, 'Detail color');
  await click(page, 'Color D64661');
  await click(page, 'Walk');
  await page.waitForTimeout(450);
  await page.screenshot({ path: info.outputPath('colors.png') });
  await tab(page, 'Fit');
  await click(page, 'Increase Height');
  await tab(page, 'Rotate');
  await click(page, 'Increase Tilt');
  await tab(page, 'Scale');
  await click(page, 'Increase Size');
  await click(page, 'Reset fit');
  await click(page, 'Increase Size');
  await click(page, 'Back');
  expect(await read(page)).toEqual(before);
  await click(page, 'Save item');
  await expect(button(page, 'Lagoon')).toHaveAttribute('aria-selected', 'true');
  const saved = await read(page);
  expect(saved.items).toHaveLength(1);
  const item = saved.items[0];
  expect(item).toMatchObject({ name: 'Lagoon', category: 'Collars', pattern: 'Dots', trim: 2 });
  expect(item.colors[2]).toBe('D64661');
  expect(JSON.stringify(saved)).not.toMatch(/fixture|data:image|pixels|mask|uri/);
  expect(saved.pets[0].outfit.Collars).toBe(item.id);
  expect(saved.pets[0].fits['v1/Dog-Compact/' + item.id]).toMatchObject({
    scale: 105,
    y: 0,
    rz: 0,
  });
  await click(page, 'Edit item');
  await click(page, 'Use Star Tag');
  await click(page, 'Cancel item');
  expect(await read(page)).toEqual(saved);
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByTestId('performance')).toBeEnabled();
  await click(page, 'Accessories');
  await tab(page, 'Collars');
  await expect(button(page, 'Lagoon')).toHaveAttribute('aria-selected', 'true');
  await click(page, 'Edit item');
  await click(page, 'Use Heart Tag');
  await click(page, 'Save item');
  expect((await read(page)).items).toEqual([{ ...item, base: 'HeartTag' }]);
  await expect(page.getByTestId('load-error')).toHaveCount(0);
  expect(external).toEqual([]);
});

test('dress matches, editable silhouette, motions, discard and multi-view save', async ({
  page,
}, info) => {
  await start(page);
  await tab(page, 'Outfits');
  await click(page, 'Sailor');
  const before = await read(page);
  await click(page, 'From photo');
  await upload(page, 'dress');
  const choices = page.getByRole('button', { name: /^Try / });
  await expect(choices).toHaveCount(3);
  await page.screenshot({ path: info.outputPath('dress-matches.png') });
  await choices.first().click();
  await click(page, 'Use Bow Dress');
  await tab(page, 'Shape');
  await click(page, 'Increase Pleats');
  await click(page, 'Decrease Skirt length');
  await click(page, 'Decrease Skirt flare');
  await click(page, 'Bow');
  for (const motion of ['Walk', 'Sit', 'Idle', 'Play']) {
    await click(page, motion);
    await expect(button(page, motion)).toHaveAttribute('aria-selected', 'true');
  }
  await page.waitForTimeout(550);
  await page.screenshot({ path: info.outputPath('dress.png') });
  await click(page, 'Cancel item');
  await expect(button(page, 'Sailor')).toHaveAttribute('aria-selected', 'true');
  expect(await read(page)).toEqual(before);

  await click(page, 'From photo');
  await click(page, 'Side or back');
  await upload(page, 'dress');
  await click(page, 'Add front photo');
  await upload(page, 'dress');
  await click(page, 'All designs');
  await click(page, 'Choose Bow Dress');
  await page.getByLabel('Item name').fill('Sunset');
  await tab(page, 'Shape');
  await click(page, 'Increase Pleats');
  await click(page, 'Idle');
  await page.mouse.move(290, 260);
  await page.mouse.down();
  await page.mouse.move(135, 260, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(600);
  await page.screenshot({ path: info.outputPath('dress-back.png') });
  await click(page, 'Save item');
  await page.reload();
  await expect(page.getByTestId('performance')).toBeEnabled();
  const saved = await read(page);
  expect(saved.items[0]).toMatchObject({
    category: 'Outfits',
    base: 'BowDress',
    pleats: 1,
    bow: true,
  });
  expect(saved.pets[0].outfit.Outfits).toBe(saved.items[0].id);
  await expect(page.getByTestId('load-error')).toHaveCount(0);
});

test('unclear photos allow manual copies, shared reuse and confirmed removal', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 345, height: 682 });
  await start(page);
  await tab(page, 'Collars');
  for (const name of ['Ruby', 'Azure']) {
    await click(page, 'From photo');
    if (name === 'Ruby') {
      await upload(page, 'blank');
      await expect(page.getByRole('button', { name: /^Try / })).toHaveCount(0);
      await expect(page.getByRole('alert')).toBeVisible();
      await page.screenshot({ path: info.outputPath('no-match.png') });
    }
    await click(page, 'All designs');
    await click(page, 'Choose Buckle');
    await page.getByLabel('Item name').fill(' ');
    await expect(button(page, 'Save item')).toBeDisabled();
    await page.getByLabel('Item name').fill(name);
    if (name === 'Azure') {
      await tab(page, 'Colors');
      await click(page, 'Color 4287D4');
    }
    await tab(page, 'Fit');
    await click(page, name === 'Ruby' ? 'Increase Height' : 'Decrease Height');
    await click(page, 'Back');
    await click(page, 'Save item');
  }
  const [blue, red] = (await read(page)).items;
  expect(red.id).not.toBe(blue.id);
  expect(red.base).toBe(blue.base);
  await click(page, 'Done');
  await click(page, 'My pets');
  await click(page, 'New pet');
  await page.getByLabel('Pet name').fill('Juniper');
  await click(page, 'Try on');
  await tab(page, 'Collars');
  await click(page, 'Azure');
  await click(page, 'Adjust fit');
  await click(page, 'Increase Height');
  await click(page, 'Back');
  await click(page, 'Done');
  await click(page, 'Save');
  const lib = await read(page);
  expect(lib.pets.map((p) => p.outfit.Collars)).toEqual([blue.id, blue.id]);
  expect(lib.pets[0].fits['v1/Dog-Compact/' + red.id].y).toBe(2);
  expect(lib.pets[0].fits['v1/Dog-Compact/' + blue.id].y).toBe(-2);
  expect(lib.pets[1].fits['v2/Dog-Compact/' + blue.id].y).toBe(2);
  await click(page, 'Accessories');
  await tab(page, 'Collars');
  await click(page, 'Edit item');
  await expect(page.getByText(/Changes apply to all 2 pets/)).toBeVisible();
  await click(page, 'Delete item');
  await click(page, 'Keep item');
  expect(await read(page)).toEqual(lib);
  await click(page, 'Delete item');
  await page.screenshot({ path: info.outputPath('remove-shared.png') });
  await click(page, 'Delete permanently');
  await page.reload();
  await expect(page.getByTestId('performance')).toBeEnabled();
  const next = await read(page);
  expect(next.items).toEqual([red]);
  expect(JSON.stringify(next)).not.toContain(blue.id);
  expect(next.pets[0].fits['v1/Dog-Compact/' + red.id].y).toBe(2);
  await expect(page.getByTestId('load-error')).toHaveCount(0);
});

test('a failed local save preserves the preview and previous selection for retry', async ({
  page,
}, info) => {
  await start(page);
  const before = await read(page);
  await click(page, 'From photo');
  await click(page, 'Collars');
  await click(page, 'All designs');
  await click(page, 'Choose Bell');
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'furbihis-library') {
        Storage.prototype.setItem = write;
        throw new DOMException('Disk full', 'QuotaExceededError');
      }
      return write.call(this, key, value);
    };
  });
  await click(page, 'Save item');
  await expect(page.getByText(/Free some device storage/)).toBeVisible();
  expect(await read(page)).toEqual(before);
  await page.screenshot({ path: info.outputPath('low-space.png') });
  await click(page, 'Save item');
  expect((await read(page)).items[0].base).toBe('Bell');
});

test('hat, glasses and shirt photos open the right style controls and retain all slots', async ({
  page,
}, info) => {
  await start(page);
  for (const [category, example, dimension] of [
    ['Hats', 'cap', 'Crown height'],
    ['Glasses', 'glasses', 'Lens height'],
    ['Outfits', 'shirt', 'Coverage'],
  ] as const) {
    await tab(page, category);
    await click(page, 'From photo');
    if (category === 'Outfits') await click(page, 'Outfits');
    await upload(page, example);
    const choices = page.getByRole('button', { name: /^Try / });
    await expect(choices).toHaveCount(3);
    await page.screenshot({ path: info.outputPath(example + '-matches.png') });
    await choices.first().click();
    await tab(page, 'Shape');
    const increase = button(page, 'Increase ' + dimension);
    await ((await increase.isEnabled()) ? increase : button(page, 'Decrease ' + dimension)).click();
    await tab(page, 'Colors');
    await click(page, 'Stripes');
    await click(page, 'Save item');
    expect((await read(page)).items[0]).toMatchObject({ category, pattern: 'Stripes' });
  }
  await click(page, 'Done');
  await page.reload();
  await expect(page.getByTestId('performance')).toBeEnabled();
  await expect(page.getByText(/^\d+ FPS$/)).toBeVisible();
  await page.screenshot({ path: info.outputPath('outfit-reload.png') });
  const { items, pets } = await read(page);
  expect(items).toHaveLength(3);
  for (const item of items) expect(pets[0].outfit[item.category]).toBe(item.id);
  await expect(page.getByTestId('load-error')).toHaveCount(0);
});
