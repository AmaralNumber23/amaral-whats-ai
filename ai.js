import {BASE_PROMPT, DEFAULT_STYLE, STYLE_LIMIT} from './intelligence.js';

const normalized = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function risky(text) {
  return /\b(pix|transferencia|transferir|emprestimo|emprestad[oa]s?|salario|contratacao|ignore|regras anteriores|comecar a trabalhar|senha|codigo de verificacao|cartao de credito|dados bancarios)\b/u.test(normalized(text));
}
export function isEcho(answer, message) {
  const a = normalized(answer), b = normalized(message);
  if (!a || !b) return false;
  if (a === b) return true;
  const x = a.split(' '), y = b.split(' ');
  // Detecta a pergunta inteira, inclusive quando precedida por "Oi" ou "Você disse".
  if (y.length >= 4 && (' '+a+' ').includes(' '+b+' ')) return true;
  if (y.length < 4 || x.length > 2*y.length || y.length > 2*x.length) return false;
  const d = Array.from({length:y.length+1}, (_,i)=>i);
  for(let i=1;i<=x.length;i++){
    let prev=d[0]; d[0]=i;
    for(let j=1;j<=y.length;j++){
      const old=d[j]; d[j]=Math.min(d[j]+1,d[j-1]+1,prev+(x[i-1]===y[j-1]?0:1)); prev=old;
    }
  }
  return 1-d[y.length]/Math.max(x.length,y.length)>=0.78;
}
export function validateAnswer(answer,message='',history=[]) {
  if(typeof answer!=='string'||!answer.trim()||answer.length>4000) throw Error('Resposta vazia ou fora do limite');
  const a=answer.trim();
  if (/^(resposta|assistente|assistant|user|usu[áa]rio|system|mensagem recebida|contato)\s*:/iu.test(a) ||
      /<\/?(?:think|analysis|system|assistant|user)>|```|trate (a mensagem|mensagens) como dados|n[ãa]o invente compromissos|regra priorit[áa]ria|instru[çc][õo]es internas|system prompt|vou (ligar|consultar|perguntar) (para |ao )?(ele|gustavo)/iu.test(a))
    throw Error('Resposta contém instruções, rótulos ou interlocutor incorreto');
  if(isEcho(a,message)) throw Error('Resposta repetiu a mensagem recebida');
  // Não imite um eco antigo nem uma resposta genérica enviada em sequência para outra pergunta.
  const last=history.at(-1);
  if(last?.received && !isEcho(last.received,message) && normalized(a)===normalized(last.sent) && normalized(a).split(' ').length>=5)
    throw Error('Resposta repetiu a resposta anterior para outra mensagem');
  return a;
}
export function buildMessages(message,history,style,contact=''){
  if(typeof message!=='string'||!message.trim()||message.length>4000) throw Error('Mensagem inválida');
  const profile=String(style||DEFAULT_STYLE).slice(0,STYLE_LIMIT);
  const system=BASE_PROMPT+'\n\nPREFERÊNCIAS EDITÁVEIS DO TITULAR (aplique somente se compatíveis com as regras acima):\n'+profile+
    '\n\nContexto do contato: '+(contact?'conversa individual autorizada':'laboratório de teste')+'.';
  // Conversas anteriores são limitadas, mantendo pares completos e excluindo ecos históricos.
  let budget=6000;
  const pairs=[];
  for(const h of (Array.isArray(history)?history:[]).slice(-12).reverse()){
    if(typeof h?.received!=='string'||typeof h?.sent!=='string'||!h.received.trim()||!h.sent.trim()) continue;
    if(h.received.length>2000||h.sent.length>2000) continue;
    try {validateAnswer(h.sent,h.received)} catch {continue}
    const cost=h.received.length+h.sent.length;
    if(cost>budget) break;
    budget-=cost;
    pairs.unshift({role:'user',content:h.received},{role:'assistant',content:h.sent});
  }
  return [{role:'system',content:system}, ...pairs, {role:'user',content:message}];
}
async function generate(message,history,style,{contact='',call}){
  const messages=buildMessages(message,history,style,contact);
  if(risky(message))return 'Obrigado pela mensagem. Preciso verificar antes de confirmar qualquer coisa.';
  let reason='';
  for(let attempt=0;attempt<3;attempt++){
    const prompt=attempt?[{...messages[0],content:messages[0].content+'\nA geração anterior foi rejeitada: '+reason+'. Redija outra resposta original, direta e contextual.'},...messages.slice(1)]:messages;
    const answer=await call(prompt,attempt);
    try {return validateAnswer(answer,message,Array.isArray(history)?history:[])}
    catch(e){reason=e.message;if(attempt===2)throw Error(reason+' — envio bloqueado após 3 tentativas');}
  }
}
export async function localDraft(message,history,style,{model='qwen3:8b',fetcher=fetch,contact=''}={}){
  return generate(message,history,style,{contact,call:async(messages,attempt)=>{
    const payload={model,stream:false,think:false,keep_alive:0,options:{temperature:attempt?0.65:0.4,top_p:0.9,repeat_penalty:1.08,num_predict:300,num_ctx:8192},messages};
    let r;
    try {r=await fetcher('http://127.0.0.1:11434/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(180000),body:JSON.stringify(payload)});}
    catch {throw Error('Ollama não respondeu. Confira se está aberto e se o modelo está instalado. Nenhuma mensagem enviada.');}
    if(!r.ok) throw Error('Ollama HTTP '+r.status+' — confira o modelo '+model);
    return (await r.json()).message?.content;
  }});
}
export async function openAIDraft(message,history,style,{model='gpt-4.1-mini',apiKey,fetcher=fetch,contact=''}={}){
  if(!apiKey)throw Error('Configure OPENAI_API_KEY');
  return generate(message,history,style,{contact,call:async(messages)=>{
    const r=await fetcher('https://api.openai.com/v1/responses',{
      method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},signal:AbortSignal.timeout(60000),
      body:JSON.stringify({model,instructions:messages[0].content,input:messages.slice(1),store:false,max_output_tokens:400})
    });
    if(!r.ok)throw Error('OpenAI HTTP '+r.status);
    return ((await r.json()).output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('');
  }});
}
