import test from 'node:test';import assert from 'node:assert/strict';import {resolveSender,handleIncoming} from './incoming.js';
const pn='5516999999999@c.us',lid='123456@lid';
test('identificador direto',async()=>assert.equal(await resolveSender({},pn),pn));
test('LID mapeado pela biblioteca',async()=>assert.equal(await resolveSender({getContactLidAndPhone:async()=>[{lid,pn}]},lid),pn));
test('LID sem mapeamento não é convertido por suposição',async()=>assert.equal(await resolveSender({},lid),null));
test('mapeamento de outro LID rejeitado',async()=>assert.equal(await resolveSender({getContactLidAndPhone:async()=>[{lid:'999@lid',pn}]},lid),null));
test('contato não autorizado não chega ao processamento',async()=>{const events=[];await handleIncoming({}, {from:pn,type:'chat',body:'Oi',id:{_serialized:'1'}},{active:true,contacts:[]},()=>assert.fail(),x=>events.push(x));assert.deepEqual(events,['unauthorized'])});
test('contato autorizado chega ao processamento',async()=>{const events=[];await handleIncoming({}, {from:pn,type:'chat',body:'Oi',id:{_serialized:'1'}},{active:true,contacts:['personal:'+pn]},(...args)=>events.push(args),x=>events.push(x));assert.deepEqual(events,['accepted',['personal',pn,'Oi','1']])});
