import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseDesign,designLink} from './design';
test('shared designs preserve individual pin positions and selected fabric',()=>{const design={tote:'de-ley',variant:'Negro',counts:{sol:2,flor:0,estrella:0},points:{'sol:0':[15,28],'sol:1':[100,200]}};const url=new URL(designLink(design as any,'https://arrecho.test'));assert.deepEqual(parseDesign(url.searchParams.get('mix')),design);});
test('untrusted shared data rejects unknown products and excessive quantities, clamps positions',()=>{assert.equal(parseDesign('{'),null);assert.equal(parseDesign(JSON.stringify({tote:'bad',variant:'Negro'})),null);assert.equal(parseDesign(JSON.stringify({tote:'de-ley',variant:'Negro',counts:{sol:6}})),null);assert.deepEqual(parseDesign(JSON.stringify({tote:'de-ley',variant:'Negro',counts:{sol:1},points:{'sol:0':[-20,500]}}))?.points['sol:0'],[0,262]);});
