import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMoney,displayDate,displayMoney} from '../src/localMoney.js';
test('Venezuelan amounts round-trip without losing thousands',()=>{
 for(const input of ['1.000','1000','1.000,00','1000.00'])assert.equal(parseMoney(input),1000);
 for(const input of ['1.000,50','1000,50','1000.50'])assert.equal(parseMoney(input),1000.5);
 for(const lang of ['es','en'])for(const n of [0,0.01,5,1234.56,12345678.90])assert.equal(parseMoney(displayMoney(n,lang),lang),n);
 assert.equal(displayDate('2026-12-28','es'),'28/12/2026');
});
test('Reject ambiguous or malformed amounts',()=>{
 for(const input of ['','-2','1,000.50','0,123','1.2.3','Infinity','2e3'])assert.equal(parseMoney(input),null);
});
