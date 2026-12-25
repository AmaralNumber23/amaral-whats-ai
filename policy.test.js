import test from 'node:test';import assert from 'node:assert/strict';import {isOptOut,normalizeConfig,summary,withinWindow} from './policy.js';
test('opt-out explícito',()=>{assert.equal(isOptOut(' PARAR! '),true);assert.equal(isOptOut('parar o carro'),false)});
test('configuração valida e deduplica',()=>{const c=normalizeConfig({contacts:['business:5516999999999','business:5516999999999',null,'bad'],auto:'true'}, {style:'x'});assert.equal(c.contacts.length,1);assert.equal(c.auto,false)});
test('indicadores derivados',()=>assert.deepEqual(summary([{state:'Enviado'},{state:'Aguardando aprovação'}],[{state:'approved'}]),{messages:2,pending:1,sent:1,jobs:1}));
test('janela de atendimento expira e rejeita futuro',()=>{assert.equal(withinWindow(100,100+86400000),false);assert.equal(withinWindow(100,101),true);assert.equal(withinWindow(102,101),false)});
