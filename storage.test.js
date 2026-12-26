import {test} from 'node:test';import assert from 'node:assert/strict';import {openStore} from './storage.js';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
test('persistência, deduplicação e isolamento de contatos',()=>{const dir=mkdtempSync(join(tmpdir(),'amaral-'));try{let s=openStore(join(dir,'db'));s.saveConfig({active:true});let m={id:'1',channel:'personal',from:'a',body:'oi',draft:'olá',state:'Enviado'};assert.equal(s.insert(m,'external'),true);assert.equal(s.insert({...m,id:'2'},'external'),false);s.close();s=openStore(join(dir,'db'));assert.equal(s.loadConfig().active,true);assert.equal(s.list().length,1);assert.equal(s.history('personal','a','2').length,1);assert.equal(s.history('business','a','2').length,0);assert.equal(s.history('personal','b','2').length,0);m.state='Aguardando aprovação';s.save(m);assert.equal(s.get('1').state,m.state);assert.equal(s.history('personal','a','2').length,0);s.close()}finally{rmSync(dir,{recursive:true,force:true})}});
test('memória seleciona respostas enviadas mesmo quando há diversos erros recentes',()=>{
 const s=openStore(':memory:');
 try{
 s.insert({id:'good',channel:'personal',from:'a',body:'Quando?',sentBody:'No sábado?',state:'Enviado'},'0');
 for(let i=1;i<=20;i++)s.insert({id:''+i,channel:'personal',from:'a',body:'x',state:'Erro de IA'},''+i);
 assert.deepEqual(s.history('personal','a','x'),[{received:'Quando?',sent:'No sábado?'}]);
 }finally{s.close()}
});
