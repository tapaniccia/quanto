import test from 'node:test';
import assert from 'node:assert/strict';
import {convertBcv,caracasDate,applicableBcvReference} from '../src/exchangeRates.js';
const previous={date:'2026-12-28',usd:100,eur:125};
const next={date:'2026-12-29',usd:101,eur:126,previous};
test('Caracas midnight switches the reference without using future data',()=>{
  assert.equal(applicableBcvReference(next,caracasDate(new Date('2026-12-29T03:59:59Z'))),previous);
  assert.equal(applicableBcvReference(next,caracasDate(new Date('2026-12-29T04:00:00Z'))),next);
  assert.equal(applicableBcvReference(next,'2026-12-27'),null);
});
test('BCV calculator converts in all six directions',()=>{
  const amounts={VES:500,USD:5,EUR:4};
  for(const from in amounts)for(const to in amounts)
    assert.equal(convertBcv(amounts[from],from,to,previous),amounts[to]);
});
