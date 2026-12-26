import {STYLE_LIMIT} from './intelligence.js';
export function isOptOut(text){return /^(parar|sair|cancelar|stop|unsubscribe|não quero receber mensagens)[.!\s]*$/iu.test(String(text).trim())}
export function normalizeConfig(b,previous){return {...previous,active:b.active===true,auto:b.auto===true,contacts:[...new Set((Array.isArray(b.contacts)?b.contacts:[]).filter(x=>typeof x==='string'&&/^(personal:\d{8,16}@c\.us|business:\d{8,16})$/.test(x)))].slice(0,500),style:String(b.style||previous.style).slice(0,STYLE_LIMIT)}}
export function summary(messages,jobs){return {messages:messages.length,pending:messages.filter(m=>m.state==='Aguardando aprovação').length,sent:messages.filter(m=>m.state==='Enviado').length,jobs:jobs.filter(j=>['pending','approved'].includes(j.state)).length}}
export function withinWindow(last,now=Date.now()){return Number.isFinite(last)&&last<=now&&now-last<86400000}
