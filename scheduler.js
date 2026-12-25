import {expired} from './safety.js';
export function validateJob(input, now=Date.now()) {
 const {channel,to,body,due}=input;
 if(!['personal','business'].includes(channel)||typeof to!=='string'||!(channel==='personal'? /^\d{8,16}@c\.us$/: /^\d{8,16}$/).test(to))throw Error('Destinatário inválido');
 if(typeof body!=='string'||!body.trim()||body.length>4000)throw Error('Mensagem inválida');
 if(!Number.isSafeInteger(due)||due<=now)throw Error('Horário deve estar no futuro');
 return {channel,to,body:body.trim(),due};
}
export async function tick(store, allowed, send, now=Date.now()) {
 for(const job of store.dueJobs(now)) {
  if(expired(job,now)){store.transitionJob(job.id,'approved','expired');continue;}
  if(!allowed(job))continue;
  if(!store.transitionJob(job.id,'approved','sending'))continue;
  try {await send(job.channel,job.to,job.body);store.transitionJob(job.id,'sending','sent');}
  catch {store.transitionJob(job.id,'sending','uncertain');}
 }
}
