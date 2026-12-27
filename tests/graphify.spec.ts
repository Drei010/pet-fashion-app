import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';

test('Graphify refreshes a committed code change without changing other Git hooks', async ({}, info) => {
  test.skip(spawnSync('graphify', ['--version']).status !== 0, 'Requires the optional Graphify CLI');
  const cwd = info.outputPath('sample repo');
  mkdirSync(cwd, { recursive: true });
  const git = (...args: string[]) => execFileSync('git', args, { cwd });
  const script = resolve('tools/install-graphify-hook.sh');
  git('init', '--quiet', '--template=');
  git('commit', '--quiet', '--allow-empty', '-m', 'Initial snapshot');
  const hook = join(cwd, '.git/hooks/post-commit');
  mkdirSync(join(cwd, '.git/hooks'), { recursive: true });
  writeFileSync(hook, '# existing hook');
  expect(spawnSync('sh', [script], { cwd }).status).toBe(1);
  expect(readFileSync(hook, 'utf8')).toBe('# existing hook');
  unlinkSync(hook);
  execFileSync('sh', [script], { cwd });
  execFileSync('sh', [script], { cwd });
  expect(existsSync(join(cwd, '.git/hooks/post-checkout'))).toBe(false);
  expect(existsSync(join(cwd, '.gitattributes'))).toBe(false);

  const source = join(cwd, 'pets.ts');
  const graph = join(cwd, 'graphify-out/graph.json');
  writeFileSync(source, 'export function createPet() {}');
  git('add', 'pets.ts');
  git('commit', '--quiet', '-m', 'Add pet creation');
  await expect.poll(() => existsSync(graph)).toBe(true);
  writeFileSync(source, 'export function createPet() {}\nexport function dressPet() { createPet() }');
  git('commit', '--quiet', '-am', 'Add pet dressing');
  await expect.poll(() => readFileSync(graph, 'utf8')).toContain('dressPet');
});
