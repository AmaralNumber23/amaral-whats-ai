import test from 'node:test';import assert from 'node:assert/strict';import {databasePath,localGuard} from './local-security.js';
test('isolamento de bancos',()=>assert.notEqual(databasePath(true),databasePath(false)));
const guard=localGuard(3210,'secret');const headers={host:'127.0.0.1:3210',origin:'http://127.0.0.1:3210','x-local-token':'secret'};
test('POST local autorizado',()=>assert.equal(guard.permits({method:'POST',headers}),true));
test('bloqueia POST sem token ou origem',()=>{for(const key of ['origin','x-local-token']){const h={...headers};delete h[key];assert.equal(guard.permits({method:'POST',headers:h}),false)}});
test('bloqueia host e origem externos',()=>{for(const h of [{...headers,host:'evil.test'},{...headers,origin:'https://evil.test'},{...headers,'sec-fetch-site':'cross-site'}])assert.equal(guard.permits({method:'GET',headers:h}),false)});
