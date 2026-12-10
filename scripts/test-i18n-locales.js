const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');

const localesDirectory = join(__dirname, '..', 'src', 'lib', 'i18n');
const arabic = JSON.parse(readFileSync(join(localesDirectory, 'ar.json'), 'utf8'));
const english = JSON.parse(readFileSync(join(localesDirectory, 'en.json'), 'utf8'));

test('every English locale key exists in Arabic', () => {
  for (const key of Object.keys(english)) {
    assert.ok(Object.hasOwn(arabic, key), `Arabic locale is missing key: ${key}`);
  }
});
