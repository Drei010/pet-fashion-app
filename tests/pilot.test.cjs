const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluate } = require('../tools/pilot.cjs');

const dog = {
  id: 'd1',
  family: 'Dog',
  acceptable: ['poodle', 'maltese'],
  suggestions: ['pug', 'beagle', 'poodle'],
  automatic: true,
  chosen: 'poodle',
  edits: ['paint'],
};

test('a third choice can be a hit even when the automatic preview needed correction', () => {
  const { families, topThreeGateMet } = evaluate([
    dog,
    { ...dog, id: 'd2', automatic: false, suggestions: [], edits: ['shape'] },
    { ...dog, id: 'u1', acceptable: [], chosen: null },
    { ...dog, id: 'u2', acceptable: [], suggestions: [], automatic: false, chosen: null },
  ]);
  assert.equal(topThreeGateMet, false);
  assert.equal(families.Cat.status, 'untested');
  assert.equal(families.Cat.topThreeRate, null);
  assert.deepEqual(families.Dog, {
    status: 'incomplete',
    supported: 2,
    topThreeHits: 1,
    topThreeRate: 0.5,
    abstentions: 1,
    automaticPreviews: 1,
    wrongAutomatic: 1,
    automaticCorrections: 1,
    automaticCorrectionRate: 1,
    manualSelections: 1,
    shortlistChanges: 1,
    shapeEdits: 1,
    paintEdits: 1,
    unsupported: 2,
    unsupportedSuggested: 1,
    unsupportedAutomatic: 1,
  });
});

test('each family needs 20 supported cases and at least 80 percent hits independently', () => {
  const designs = { Dog: 'pug', Cat: 'siamese', Collars: 'Bell', Dresses: 'BowDress' };
  const cases = Object.entries(designs).flatMap(([family, design]) =>
    Array.from({ length: 20 }, (_, i) => ({
      id: family.toLowerCase() + i,
      family,
      acceptable: [design],
      suggestions: family === 'Dresses' && i >= 16 ? [] : [design],
      automatic: false,
      chosen: design,
      edits: [],
    })),
  );
  assert.equal(evaluate(cases).topThreeGateMet, true);
  assert.equal(evaluate(cases).families.Dresses.automaticCorrectionRate, null);
  cases[75].suggestions = [];
  assert.equal(evaluate(cases).families.Dresses.status, 'fail');
  assert.equal(evaluate(cases).topThreeGateMet, false);
  cases.pop();
  assert.equal(evaluate(cases).families.Dresses.status, 'incomplete');
  assert.equal(evaluate(cases).topThreeGateMet, false);
});

test('reject duplicate subjects, missing observations and incompatible catalog IDs', () => {
  assert.throws(() => evaluate([dog, { ...dog, chosen: null }]), /duplicate case ID/);
  for (const invalid of [
    { family: '__proto__' },
    { acceptable: ['siamese'] },
    { suggestions: ['pug', 'pug'] },
    { suggestions: ['pug', 'maltese', 'poodle', 'beagle'] },
    { suggestions: [] },
    { automatic: undefined },
    { chosen: 'Bell' },
    { edits: ['unknown'] },
  ]) {
    assert.throws(() => evaluate([{ ...dog, ...invalid }]), /Case 1/);
  }
});
