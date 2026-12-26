import test from 'node:test';import assert from 'node:assert/strict';import {canAutoReply} from './auto-reply.js';
const item={channel:'personal',from:'5516999999999@c.us',body:'Oi, tudo bem?',draft:'Tudo bem, e você?'};const c={active:true,auto:true,contacts:['personal:'+item.from]};
test('auto: contato pessoal autorizado',()=>assert.equal(canAutoReply(c,item,true,false),true));
test('auto: pausa, revisão e autorização revogada',()=>{for(const x of [{...c,active:false},{...c,auto:false},{...c,contacts:[]}])assert.equal(canAutoReply(x,item,true,false),false);assert.equal(canAutoReply(c,item,false,false),false)});
test('auto: assuntos sensíveis e resposta inválida',()=>{for(const body of ['Me faz um pix','Qual sua senha?'])assert.equal(canAutoReply(c,{...item,body},true,false),false);assert.equal(canAutoReply(c,{...item,draft:''},true,false),false)});
test('auto: Business real permanece manual',()=>assert.equal(canAutoReply({...c,contacts:['business:5516999999999']},{...item,channel:'business',from:'5516999999999'},true,false),false));
test('auto: convite cotidiano não é bloqueado por comprar',()=>assert.equal(canAutoReply(c,{...item,body:'Amor vamos comprar carne para o rancho?',draft:'Boa ideia! Qual dia você está pensando?'},true,false),true));
test('auto: cópia com prefixo, senha ou promessa inviabilizam resposta',()=>{
 for(const draft of ['Oi, '+item.body,'Prometo pagar tudo.','Vou transferir agora.',''])assert.equal(canAutoReply(c,{...item,body:'Oi, tudo bem com você?',draft:draft==='Oi, '+item.body?'Oi! Oi, tudo bem com você?':draft},true,false),false);
});
