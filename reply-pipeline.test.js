import test from 'node:test';
import assert from 'node:assert/strict';
import {createReplyPipeline} from './reply-pipeline.js';
import {openStore} from './storage.js';
import {localDraft} from './ai.js';
const a='5516000000001@c.us', b='5516000000002@c.us';
function setup(t,gen,opts={}){
 const store=openStore(':memory:');t.after(()=>store.close());
 const config={active:true,auto:true,contacts:['personal:'+a,'personal:'+b],style:'educado'};
 const sent=[];let revision=0;
 const pipeline=createReplyPipeline({getStore:()=>store,getConfig:()=>config,getRevision:()=>revision,isSimulation:()=>false,draft:gen,send:opts.send||((channel,to,body)=>{sent.push({channel,to,body});}),isNotSent:opts.isNotSent});
 return {pipeline,store,config,sent,rev:()=>revision++};
}
test('caminho completo: Ollama ecoa uma vez, corrigido antes do envio automático',async t=>{
 const received='Amor vamos para o rancho comprar uma carninha?';
 let n=0;
 const {pipeline,store,sent}=setup(t,(...args)=>localDraft(args[0],args[1],args[3],{fetcher:async()=>({ok:true,json:async()=>({message:{content:++n===1?received:'Parece uma boa ideia! Que dia você pensou?' }})})}));
 await pipeline.receive('personal',a,received,'incoming-1');
 assert.deepEqual(sent,[{channel:'personal',to:a,body:'Parece uma boa ideia! Que dia você pensou?'}]);
 assert.equal(store.list()[0].state,'Enviado');
 assert.equal(store.list()[0].sentBody,sent[0].body);
 assert.equal(n,2);
 await pipeline.receive('personal',a,received,'incoming-1');
 assert.equal(sent.length,1);
});
test('mensagens rápidas do mesmo contato mantêm ordem e contexto; outro contato isolado',async t=>{
 const calls=[];
 let release;const barrier=new Promise(r=>release=r);
 const {pipeline,sent}=setup(t,async(body,h,from)=>{
  calls.push({body,h,from});
  if(body==='Qual dia você prefere?'){await barrier;return 'Qual horário está disponível?';}
  if(body==='Sábado'){return 'Entendi, sábado. Qual horário?';}
  return 'Olá! Tudo bem?';
 });
 const first=pipeline.receive('personal',a,'Qual dia você prefere?','1');
 const second=pipeline.receive('personal',a,'Sábado','2');
 const other=pipeline.receive('personal',b,'Oi','3');
 await other;
 assert.equal(calls.some(x=>x.body==='Sábado'),false);
 release();await Promise.all([first,second]);
 assert.deepEqual(calls.find(x=>x.body==='Sábado').h,[{received:'Qual dia você prefere?',sent:'Qual horário está disponível?'}]);
 assert.deepEqual(calls.find(x=>x.from===b).h,[]);
 assert.deepEqual(sent.filter(x=>x.to===a).map(x=>x.body),['Qual horário está disponível?','Entendi, sábado. Qual horário?']);
});
test('nenhum envio após pausa durante geração',async t=>{
 let release;const barrier=new Promise(r=>release=r);
 const {pipeline,config,sent,rev}=setup(t,async()=>{await barrier;return 'Olá! Tudo certo?'});
 const pending=pipeline.receive('personal',a,'Oi','1');
 await new Promise(r=>setImmediate(r));
 config.active=false;rev();release();await pending;
 assert.equal(sent.length,0);
});
test('resposta inválida ou falha do modelo não chega ao transporte',async t=>{
 const {pipeline,store,sent}=setup(t,async body=>body);
 await pipeline.receive('personal',a,'Oi tudo bem com você?','1');
 assert.equal(sent.length,0);assert.match(store.list()[0].state,/Erro de IA/);
});
test('contato não autorizado, cancelamento e sensíveis não enviam',async t=>{
 const {pipeline,sent,config,store}=setup(t,async()=> 'Preciso verificar antes de confirmar.');
 await pipeline.receive('personal','5516000000099@c.us','Oi','1');
 await pipeline.receive('personal',a,'Me faz um pix?','2');
 await pipeline.receive('personal',a,'parar','3');
 await pipeline.receive('personal',a,'Oi de novo','4');
 assert.equal(sent.length,0);assert.equal(store.list().length,1);assert.ok(!config.contacts.includes('personal:'+a));
});
