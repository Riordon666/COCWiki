'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const REPO = path.resolve(__dirname, '..');
const levelIcons = require(path.join(REPO, 'data', 'wiki-level-icons.js'));
const buildings = JSON.parse(fs.readFileSync(path.join(REPO, 'data', 'buildings.json'), 'utf8'));

test('COCWikiLevelIcons manifest loads with valid multi-stage coverage', () => {
  assert.ok(levelIcons && typeof levelIcons.get === 'function' && typeof levelIcons.getStages === 'function');
  const ids = Object.keys(levelIcons.stages);
  assert.ok(ids.length >= 80, 'Expected at least 80 multi-stage buildings/walls/traps, got ' + ids.length);

  // Town Hall (1000001) should have all 19 distinct levels
  assert.equal(levelIcons.has(1000001), true);
  const thStages = levelIcons.getStages(1000001);
  assert.equal(thStages.length, 19);
  assert.equal(levelIcons.get(1000001, 1), 'assets/wiki/levels/1000001_1.webp');
  assert.equal(levelIcons.get(1000001, 12), 'assets/wiki/levels/1000001_12.webp');
  assert.equal(levelIcons.get(1000001, 19), 'assets/wiki/levels/1000001_19.webp');
  // Clamping out-of-range levels stays safe
  assert.equal(levelIcons.get(1000001, 0), 'assets/wiki/levels/1000001_1.webp');
  assert.equal(levelIcons.get(1000001, 99), 'assets/wiki/levels/1000001_19.webp');

  // Builder Hall (1000034), Home Wall (1000010), Cannon (1000008), Bomb (12000000)
  for (const id of [1000034, 1000010, 1000008, 12000000]) {
    assert.equal(levelIcons.has(id), true, 'Missing multi-stage entity ' + id);
    assert.ok(levelIcons.getStages(id).length >= 5, 'Too few stages for ' + id);
  }
});

test('every WebP referenced by wiki-level-icons.js exists and is a valid RIFF WEBP image', () => {
  const seen = new Set();
  for (const [id, runs] of Object.entries(levelIcons.stages)) {
    assert.ok(Array.isArray(runs) && runs.length >= 2, 'Entity ' + id + ' should have >=2 visual stages');
    for (const [from, to, stem] of runs) {
      assert.ok(Number.isInteger(from) && Number.isInteger(to) && from >= 1 && to >= from, 'Bad range for ' + id);
      const rel = levelIcons.base + stem + '.webp';
      if (seen.has(rel)) continue;
      seen.add(rel);
      const abs = path.join(REPO, rel);
      assert.ok(fs.existsSync(abs), 'Missing WebP file: ' + rel);
      const buf = fs.readFileSync(abs);
      assert.ok(buf.length > 100, 'Tiny/corrupt WebP file: ' + rel);
      assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF', 'Not RIFF: ' + rel);
      assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP', 'Not WEBP: ' + rel);
    }
  }
  assert.ok(seen.size >= 750, 'Expected at least 750 unique level WebPs, got ' + seen.size);
});

test('all mapped entities match released catalog building/wall/trap IDs and cover every level', () => {
  const byId = new Map(buildings.map(e => [String(e.id), e]));
  for (const [id, runs] of Object.entries(levelIcons.stages)) {
    const ent = byId.get(id);
    assert.ok(ent, 'Unrecognized entity id in wiki-level-icons.js: ' + id);
    const maxLvl = ent.levels.at(-1)?.level || 1;
    for (let lv = 1; lv <= maxLvl; lv++) {
      assert.ok(levelIcons.get(id, lv), 'No level icon for ' + id + ' Lv.' + lv);
    }
  }
});
