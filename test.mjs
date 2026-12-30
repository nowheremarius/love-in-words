import assert from 'node:assert/strict'
import config from './config.js'
import layout from './layout.js'

for (const [i, [row, x, width, key]] of layout.entries()) {
  assert.ok(config.phrases[key]?.trim(), key)
  assert.ok(row >= 0 && row <= 22 && x-width/2 >= 0 && x+width/2 <= 720)
  for (const [otherRow, center, size] of layout.slice(0,i)) {
    if (row === otherRow) assert.ok(Math.abs(center-x) >= (width+size)/2 + 4)
  }
}
