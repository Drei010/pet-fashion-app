import { expect, test, type Page } from '@playwright/test';

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const click = (p: Page, name: string) => button(p, name).click();
const library = (p: Page) =>
  p.evaluate(() => JSON.parse(localStorage.getItem('furbihis-library')!));

async function begin(page: Page) {
  await page.goto('/');
  await expect(page.getByTestId('performance')).toBeEnabled({ timeout: 30000 });
  await click(page, 'My pets');
  await click(page, 'New pet');
  await page.getByLabel('Pet name').fill('Juniper');
}

// Draw our own repeatable, one-sided color target. No external test media.
async function loadView(
  page: Page,
  kind: 'plain' | 'patch' | 'dark' | 'dim' | 'broken' | 'portrait',
) {
  const png = await page.evaluate((kind) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 384;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = kind === 'dark' ? '#101010' : '#faf9f0';
    ctx.fillRect(0, 0, 384, 384);
    if (kind === 'portrait') {
      // An independent rounded head with dropped ears and a two-tone mask.
      ctx.fillStyle = '#cfc4b4';
      ctx.fill(
        new Path2D(
          'M192 54 C90 54 32 182 32 240 Q32 330 192 330 Q352 330 352 240 C352 182 294 54 192 54',
        ),
      );
      ctx.fillStyle = '#3b291e';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(192 + side * 90, 178, 61, 38, 0, 0, 2 * Math.PI);
        ctx.fill();
      }
    } else if (kind !== 'dark') {
      ctx.fillStyle = kind === 'dim' ? '#101010' : '#cb8957';
      ctx.fillRect(72, 115, 226, 132);
      ctx.fillRect(88, 221, 30, 83);
      ctx.fillRect(250, 221, 30, 83);
      ctx.beginPath();
      ctx.arc(93, 107, 63, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillRect(288, 67, 30, 89);
      ctx.fillStyle = '#2a241f';
      ctx.fillRect(51, 84, 11, 12);
      if (kind === 'patch') {
        ctx.fillRect(133, 144, 65, 51);
      }
    }
    return canvas.toDataURL().split(',')[1];
  }, kind);
  const file = page.waitForEvent('filechooser');
  await click(page, 'Import');
  await (
    await file
  ).setFiles({
    name: 'fur-test.png',
    mimeType: 'image/png',
    buffer: kind === 'broken' ? Buffer.from('bad image') : Buffer.from(png, 'base64'),
  });
  if (kind === 'broken') await expect(page.getByText(/Can’t read this file/)).toBeVisible();
  else await expect(button(page, 'Review image')).toBeVisible();
}
async function confirmPhoto(page: Page) {
  await page.getByRole('dialog').getByRole('button', { name: 'Cat', exact: true }).click();
  await click(page, 'One pet · angles confirmed');
  await click(page, 'Preview pet');
  await expect(button(page, 'Save')).toBeEnabled();
}

test('Quick Create, patch and shape changes, dressed preview, restart and cancel', async ({
  page,
}, info) => {
  const external: string[] = [];
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && new URL(r.url()).hostname !== '127.0.0.1')
      external.push(r.url());
  });
  await begin(page);
  const before = await library(page);
  await click(page, 'Quick Create');
  await loadView(page, 'dark');
  await expect(page.getByText(/Poor light/)).toBeVisible();
  await page.screenshot({ path: info.outputPath('poor-light.png') });
  await loadView(page, 'patch');
  await click(page, 'Coat color');
  await button(page, 'Review image').click({ position: { x: 160, y: 130 } });
  await confirmPhoto(page);
  await expect(suggestions(page).first()).toHaveAttribute('aria-selected', 'true');
  await click(page, 'Shape');
  await click(page, 'Increase Head width');
  await click(page, 'Decrease Muzzle');
  await click(page, 'Patches');
  await click(page, 'Left');
  await click(page, 'Add patch');
  await click(page, 'Patch Ink');
  await click(page, 'Increase Across');
  await click(page, 'Decrease Height');
  await click(page, 'Add patch');
  await click(page, 'Remove');
  await page.screenshot({ path: info.outputPath('left.png') });
  await click(page, 'Try on');
  for (const [tab, items] of Object.entries({
    Hats: ['Daisy', 'Beanie', 'Crown'],
    Glasses: ['Round', 'Shades', 'Hearts'],
    Collars: ['Paw tag', 'Bow tie', 'Bandana'],
    Outfits: ['Hoodie', 'Sailor', 'Bee'],
  })) {
    await page.getByRole('tab', { name: tab, exact: true }).click();
    for (const item of items) {
      await click(page, item);
      await expect(button(page, item)).toHaveAttribute('aria-selected', 'true');
    }
  }
  await click(page, 'Adjust fit');
  await click(page, 'Increase Height');
  await click(page, 'Back');
  for (const name of ['Idle', 'Sit', 'Walk', 'Play']) await click(page, name);
  await expect(button(page, 'Walk')).toHaveAttribute('aria-selected', 'true');
  await page.screenshot({ path: info.outputPath('dressed.png') });
  await click(page, 'Done');
  expect(await library(page)).toEqual(before);
  await click(page, 'Save');
  const saved = await library(page);
  const pet = saved.pets[1];
  expect(pet.design.paint.coat).toBe('CB8957');
  expect(pet.pattern).toBe('Solid');
  expect(pet.design.form.muzzle).toBe(-0.25);
  expect(
    pet.design.paint.patches.find((patch: { zone: string }) => patch.zone === 'Left'),
  ).toMatchObject({ x: 0.55, ry: 0.11, color: '413844' });
  expect(pet.outfit).toEqual({
    Hats: 'Crown',
    Glasses: 'Hearts',
    Collars: 'Bandana',
    Outfits: 'Bee',
  });
  expect(Object.keys(pet.fits)[0]).toMatch(/^v2\/Cat-.*\/Bee$/);
  expect(saved.pets[0]).toEqual(before.pets[0]);
  expect(JSON.stringify(saved)).not.toMatch(/base64|pixels|uri|mask/);
  await page.reload();
  await expect(page.getByTestId('performance')).toBeEnabled({ timeout: 30000 });
  await click(page, 'My pets');
  await click(page, 'Edit Juniper');
  await click(page, 'Shape');
  await click(page, 'Decrease Head width');
  await click(page, 'Cancel');
  expect(await library(page)).toEqual(saved);
  expect(external).toEqual([]);
});

test('Detailed Create retains good views, swaps sides and supports partial sets', async ({
  page,
}, info) => {
  await begin(page);
  await click(page, 'Detailed Create');
  await loadView(page, 'plain');
  await click(page, 'Keep & next');
  await loadView(page, 'patch');
  await click(page, 'Keep & next');
  await loadView(page, 'plain');
  await button(page, 'Right').click();
  await click(page, '✓ Left');
  await click(page, 'Keep & next');
  await loadView(page, 'broken');
  await expect(button(page, '✓ Front')).toBeVisible();
  await page.screenshot({ path: info.outputPath('recovery.png') });
  await click(page, 'Skip view');
  await click(page, '✓ Left');
  await expect(page.getByText(/3 views ·/)).toBeVisible();
  await confirmPhoto(page);
  await expect(suggestions(page)).toHaveCount(0);
  await click(page, 'Save');
  const pet = (await library(page)).pets[1];
  expect(pet.design.paint.patches.map((p: { zone: string }) => p.zone)).toEqual(['Left']);
  expect(pet.species).toBe('Cat');
  await page.screenshot({ path: info.outputPath('saved.png') });
});

test('video picks the clear frame and supports manual reselection and discard', async ({
  page,
}, info) => {
  await begin(page);
  await click(page, 'Quick Create');
  const mp4 = await page.evaluate(
    () => !!document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E"'),
  );
  const file = page.waitForEvent('filechooser');
  await click(page, 'Import');
  await (await file).setFiles('tests/fixtures/frames.' + (mp4 ? 'mp4' : 'webm'));
  await expect(button(page, 'Frame 3')).toHaveAttribute('aria-selected', 'true');
  await click(page, 'Frame 5');
  await expect(page.getByText(/Poor light/)).toBeVisible();
  await click(page, 'Frame 3');
  await expect(page.getByText(/Poor light/)).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('frames.png') });
  await click(page, 'Manual setup');
  await click(page, 'Cancel');
  expect((await library(page)).pets).toHaveLength(1);
});

const suggestions = (page: Page) => page.getByRole('button', { name: /^Preview (?!pet$)/ });

// Wait for the new rig to actually draw the sampled tan coat.
async function expectCoat(page: Page) {
  const { PNG } = require('pngjs');
  await expect
    .poll(async () => {
      const { data } = PNG.sync.read(await page.locator('canvas').screenshot());
      let tan = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] > 135 && data[i + 1] < data[i] * 0.8 && data[i + 2] < data[i] * 0.65) tan++;
      }
      return tan;
    })
    .toBeGreaterThan(3000);
}

test('photo suggestions keep a one-sided coat through alternatives, search, save and re-edit', async ({
  page,
}, info) => {
  await begin(page);
  const before = await library(page);
  await click(page, 'Quick Create');
  await loadView(page, 'patch');
  await expect(button(page, 'Three-quarter')).toHaveAttribute('aria-selected', 'true');
  await click(page, 'Left');
  await page.screenshot({ path: info.outputPath('profile.png') });
  await confirmPhoto(page);
  const matches = suggestions(page);
  await expect(matches).toHaveCount(3);
  await expect(matches.first()).toHaveAttribute('aria-selected', 'true');
  await expectCoat(page);
  await expect(page.getByTestId('load-error')).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('suggestions.png') });
  await matches.nth(1).click();
  await expect(matches.nth(1)).toHaveAttribute('aria-selected', 'true');
  await matches.nth(2).click();
  const third = (await matches.nth(2).getAttribute('aria-label'))!.slice('Preview '.length);
  await expect(button(page, 'Change breed, ' + third)).toBeVisible();
  await click(page, 'All designs');
  await expect(page.getByRole('checkbox', { name: 'Keep coat' })).toBeChecked();
  await page.getByLabel('Search breeds').fill('Siamese');
  await click(page, 'Siamese');
  await click(page, 'Cancel');
  await expect(matches.nth(2)).toHaveAttribute('aria-selected', 'true');
  await click(page, 'All designs');
  await page.getByLabel('Search breeds').fill('Maine Coon');
  await click(page, 'Maine Coon');
  await click(page, 'Apply');
  await expectCoat(page);
  expect(await library(page)).toEqual(before);
  await click(page, 'Save');
  const saved = await library(page);
  expect(saved.pets[1]).toMatchObject({
    species: 'Cat',
    breed: 'maine-coon',
    pattern: 'Solid',
    design: { paint: { coat: 'CB8957', patches: [{ zone: 'Left', color: '2A241F' }] } },
  });
  expect(JSON.stringify(saved)).not.toMatch(/choices|base64|pixels|uri|mask|outline/);
  await page.reload();
  await click(page, 'My pets');
  await click(page, 'Edit Juniper');
  await expect(matches).toHaveCount(0);
  await click(page, 'Quick Create');
  await loadView(page, 'plain');
  await confirmPhoto(page);
  await expect(matches).toHaveCount(3);
  await expect(button(page, 'Change breed, Maine Coon')).toBeVisible();
  await matches.nth(1).click();
  await click(page, 'Cancel');
  expect(await library(page)).toEqual(saved);
});

test('two-tone portrait keeps the brush-down, mask and collar through a restart', async ({
  page,
}, info) => {
  await begin(page);
  await click(page, 'Quick Create');
  await loadView(page, 'portrait');
  await click(page, 'Face only');
  const dialog = page.getByRole('dialog');
  for (const name of ['Dog', 'Compact'])
    await dialog.getByRole('button', { name, exact: true }).click();
  await click(page, 'One pet · angles confirmed');
  await click(page, 'Preview pet');
  await expect(suggestions(page).first()).toHaveAccessibleName('Preview Shih Tzu');
  await expect(button(page, 'Mask')).toHaveAttribute('aria-selected', 'true');
  await expect(button(page, 'Loose hair')).toHaveAttribute('aria-selected', 'true');
  await click(page, 'Topknot');
  await expect(button(page, 'Topknot')).toHaveAttribute('aria-selected', 'true');
  await click(page, 'Loose hair');
  await click(page, 'Try on');
  await page.getByRole('tab', { name: 'Collars' }).click();
  await click(page, 'Paw tag');
  await page.screenshot({ path: info.outputPath('portrait-collar.png') });
  await click(page, 'Done');
  await click(page, 'Save');
  await page.reload();
  await expect(page.getByTestId('performance')).toBeEnabled();
  expect((await library(page)).pets[1]).toMatchObject({
    breed: 'shih-tzu',
    pattern: 'Mask',
    outfit: { Collars: 'Tag' },
    design: { looseHair: true, paint: { coat: 'CFC4B4', marks: '3B291E', patches: [] } },
  });
});

test('portrait crop requires a body and preserves it in both pickers', async ({ page }, info) => {
  await begin(page);
  await click(page, 'Quick Create');
  await loadView(page, 'plain');
  await click(page, 'Face only');
  const image = button(page, 'Review image');
  const bounds = (await image.boundingBox())!;
  for (const [x, y] of [
    [0.015, 0.05],
    [0.42, 0.45],
  ])
    await image.click({ position: { x: x * bounds.width, y: y * bounds.height } });
  await expect(button(page, 'Face only')).toHaveAttribute('aria-selected', 'true');
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Dog', exact: true }).click();
  await click(page, 'One pet · angles confirmed');
  await expect(button(page, 'Preview pet')).toBeDisabled();
  await dialog.getByRole('button', { name: 'Tall', exact: true }).click();
  await page.screenshot({ path: info.outputPath('portrait-body.png') });
  await click(page, 'Preview pet');
  await expect(suggestions(page)).toHaveCount(3);
  await suggestions(page).nth(2).click();
  await expect(button(page, 'Tall')).toHaveAttribute('aria-selected', 'true');
  await click(page, 'All designs');
  await page.getByLabel('Search breeds').fill('Shih Tzu');
  await click(page, 'Shih Tzu');
  await click(page, 'Apply');
  await expect(button(page, 'Tall')).toHaveAttribute('aria-selected', 'true');
  await click(page, 'Save');
  expect((await library(page)).pets[1]).toMatchObject({ breed: 'shih-tzu', shape: 'Tall' });
});

test('no outline leaves a manual draft and changing species clears previous suggestions', async ({
  page,
}, info) => {
  await begin(page);
  await click(page, 'Quick Create');
  await loadView(page, 'dark');
  await confirmPhoto(page);
  await expect(suggestions(page)).toHaveCount(0);
  await expect(button(page, 'Choose breed')).toBeVisible();
  await page.screenshot({ path: info.outputPath('no-outline.png') });
  await click(page, 'Quick Create');
  await loadView(page, 'dim');
  await confirmPhoto(page);
  await expect(suggestions(page)).toHaveCount(3);
  await expect(page.getByText(/Unclear view/)).toBeVisible();
  await expect(button(page, 'Choose breed')).toBeVisible();
  await suggestions(page).first().click();
  await expect(suggestions(page).first()).toHaveAttribute('aria-selected', 'true');
  await click(page, 'Quick Create');
  await loadView(page, 'plain');
  await click(page, 'Right');
  await click(page, 'Reverse profile');
  await click(page, 'Legs hidden');
  await page.getByRole('dialog').getByRole('button', { name: 'Standard' }).click();
  await confirmPhoto(page);
  await expect(suggestions(page)).toHaveCount(3);
  await expect(button(page, 'Standard')).toHaveAttribute('aria-selected', 'true');
  await click(page, 'Dog');
  await expect(suggestions(page)).toHaveCount(0);
  await expect(button(page, 'Choose breed')).toBeVisible();
  await click(page, 'Cancel');
  expect((await library(page)).pets).toHaveLength(1);
});
