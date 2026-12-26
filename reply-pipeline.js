import {createConversationQueue} from './conversation-queue.js';
import {allowed} from './rules.js';
import {canAutoReply} from './auto-reply.js';
import {validateAnswer} from './ai.js';
import {isOptOut} from './policy.js';
import {randomUUID} from 'node:crypto';

/** Same processing path for incoming WhatsApp messages and integration tests.
 * The transport and the model are injected; this module never touches authentication. */
export function createReplyPipeline({getStore,getConfig,getRevision,isSimulation,draft,send,isNotSent=()=>false}){
  const enqueue=createConversationQueue();
  let processing=0;
  async function receive(channel,from,body,id){
    const store=getStore(), config=getConfig();
    if(typeof body!=='string'||!body.trim()||body.length>4000||!id)return;
    if(isOptOut(body)){
      config.contacts=config.contacts.filter(x=>x!==channel+':'+from);
      store.saveConfig(config);
      return;
    }
    if(!allowed(config,channel,from))return;
    const item={id:randomUUID(),channel,from,body,draft:'',state:'Processando'};
    if(!store.insert(item,id))return;
    const revision=getRevision(), autoAtArrival=config.auto, styleAtArrival=config.style;
    const simulated=isSimulation();
    processing++;
    return enqueue(channel+':'+from,async()=>{
      try {
        if(!allowed(getConfig(),channel,from)||revision!==getRevision()){
          item.state='Cancelado — configuração alterada';
          return;
        }
        const history=store.history(channel,from,item.id);
        item.draft=validateAnswer(await draft(body,history,from,styleAtArrival),body,history);
        item.state='Aguardando aprovação';
        store.save(item);
        if(canAutoReply(getConfig(),item,autoAtArrival&&revision===getRevision(),simulated)){
          item.state='Enviando';store.save(item);
          await send(channel,from,item.draft);
          item.sentBody=item.draft;item.state='Enviado';
        }
      } catch(e){
        item.state=item.state==='Enviando'
          ? (isNotSent(e)?'Aguardando aprovação':'Envio incerto — verificar no WhatsApp')
          : 'Erro de IA: '+String(e?.message||e);
      } finally {
        processing--;store.save(item);
      }
    });
  }
  return {receive,get processing(){return processing}};
}
