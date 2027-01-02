const { readFileSync } = require('node:fs');
const { breeds } = require('../.expo/breeds/breeds/catalog');
const { familyBases } = require('../.expo/breeds/items');

const ids = (species) => breeds.filter((b) => b.species === species).map((b) => b.id);
const catalog = {
  Dog: ids('Dog'),
  Cat: ids('Cat'),
  Collars: familyBases('Collars'),
  Dresses: familyBases('Dresses'),
};

function evaluate(cases) {
  if (!Array.isArray(cases)) throw new Error('Expected a JSON array of pilot cases');
  const seen = new Set();
  for (const [i, row] of cases.entries()) {
    const { id, family, acceptable, suggestions, automatic, chosen, edits } = row ?? {};
    const fail = (reason) => {
      throw new Error(`Case ${i + 1}: ${reason}`);
    };
    if (typeof id !== 'string' || !/^[a-z0-9-]+$/.test(id)) fail('invalid case ID');
    if (seen.has(id)) fail('duplicate case ID');
    seen.add(id);
    if (typeof family !== 'string' || !Object.hasOwn(catalog, family)) fail('unknown family');
    const valid = (list, allowed) =>
      Array.isArray(list) && new Set(list).size === list.length && list.every((v) => allowed.includes(v));
    if (!valid(acceptable, catalog[family])) fail('invalid acceptable designs');
    if (!valid(suggestions, catalog[family]) || suggestions.length > 3) fail('invalid shortlist');
    if (typeof automatic !== 'boolean' || (automatic && !suggestions.length)) fail('invalid automatic preview');
    if (chosen !== null && !catalog[family].includes(chosen)) fail('invalid chosen design');
    if (!valid(edits, ['shape', 'paint'])) fail('invalid edits');
  }

  const families = {};
  for (const family of Object.keys(catalog)) {
    const rows = cases.filter((row) => row.family === family);
    const unsupported = rows.filter((row) => !row.acceptable.length);
    const supported = rows.filter((row) => row.acceptable.length);
    const previews = supported.filter((row) => row.automatic);
    const hits = supported.filter((row) => row.suggestions.some((id) => row.acceptable.includes(id)));
    const changed = (row) => row.chosen !== null && row.chosen !== row.suggestions[0];
    const corrections = previews.filter(changed).length;
    const n = supported.length;
    const rate = n ? hits.length / n : null;
    families[family] = {
      status: !n ? 'untested' : n < 20 ? 'incomplete' : rate >= 0.8 ? 'pass' : 'fail',
      supported: n,
      topThreeHits: hits.length,
      topThreeRate: rate,
      abstentions: supported.filter((row) => !row.suggestions.length).length,
      automaticPreviews: previews.length,
      wrongAutomatic: previews.filter((row) => !row.acceptable.includes(row.suggestions[0])).length,
      automaticCorrections: corrections,
      automaticCorrectionRate: previews.length ? corrections / previews.length : null,
      manualSelections: supported.filter((row) => !row.automatic && row.chosen !== null).length,
      shortlistChanges: supported.filter((row) => row.suggestions.length && changed(row)).length,
      shapeEdits: supported.filter((row) => row.edits.includes('shape')).length,
      paintEdits: supported.filter((row) => row.edits.includes('paint')).length,
      unsupported: unsupported.length,
      unsupportedSuggested: unsupported.filter((row) => row.suggestions.length).length,
      unsupportedAutomatic: unsupported.filter((row) => row.automatic).length,
    };
  }
  return { topThreeGateMet: Object.values(families).every((f) => f.status === 'pass'), families };
}

exports.evaluate = evaluate;
if (require.main === module) {
  try {
    const file = process.argv[2];
    if (!file || process.argv.length !== 3) throw new Error('Usage: node tools/pilot.cjs FILE.json | --catalog');
    const report = file === '--catalog' ? catalog : evaluate(JSON.parse(readFileSync(file, 'utf8')));
    console.log(JSON.stringify(report, null, 2));
    if (report.topThreeGateMet === false) process.exitCode = 1;
  } catch (error) {
    console.error(error instanceof SyntaxError ? 'Invalid JSON in pilot file' : error.message);
    process.exitCode = 2;
  }
}
