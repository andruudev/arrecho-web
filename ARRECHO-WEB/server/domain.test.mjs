import {test} from 'node:test';
import assert from 'node:assert/strict';
import catalog from './catalog.json' with {type:'json'};
import {hydrateItems,requirements,calculate} from './domain.mjs';
const raw=[{key:'test',toteId:'de-ley',variant:'Negro',quantity:2,price:0,pins:[{id:'sol',quantity:3,position:'Centro',price:0}]}];
test('server recalculates prices and aggregates inventory for each configured tote',()=>{const items=hydrateItems(raw,catalog);assert.equal(items[0].price,18);assert.deepEqual(requirements(items),{'de-ley:Negro':2,sol:6});assert.deepEqual(calculate(items,'home',catalog.config),{subtotal:36,discount:2,shipping:3,total:37});});
test('rejects unknown products, duplicate pin rows and invalid quantities',()=>{assert.throws(()=>hydrateItems([{key:'unknown',quantity:1}],catalog));assert.throws(()=>hydrateItems([{...raw[0],quantity:-1}],catalog));assert.throws(()=>hydrateItems([{...raw[0],pins:[...raw[0].pins,...raw[0].pins]}],catalog));});
