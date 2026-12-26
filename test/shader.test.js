// The product is the generated shader, so hand it to a real GLSL compiler.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compile, FUNCTIONS } from '../js/compile.js';
import { EXAMPLES } from '../js/examples.js';

const missing = spawnSync('glslangValidator', ['--version']).error !== undefined;
// CI sets REQUIRE_GLSL, so the check can never be skipped there without anyone noticing
const skip = missing && !process.env.REQUIRE_GLSL && 'glslangValidator is not installed';

const everything =
  Object.entries(FUNCTIONS)
    .map(([name, [count]], i) => `v${i} = ${name}(${Array(count).fill('x').join(', ')})`)
    .join('\n') + '\nx ^ y / r % a + (x < y) - (x > my) * mx + tau * pi - t';

test('the shaders are valid GLSL', { skip }, () => {
  const folder = mkdtempSync(join(tmpdir(), 'quillet-'));
  try {
    for (const [name, source] of Object.entries({ ...EXAMPLES, everything })) {
      const file = join(folder, `${name}.frag`);
      writeFileSync(file, compile(source));
      const run = spawnSync('glslangValidator', [file], { encoding: 'utf8' });
      assert.equal(run.status, 0, `${name}: ${run.stdout}${run.error ?? ''}`);
    }
  } finally {
    rmSync(folder, { recursive: true });
  }
});
