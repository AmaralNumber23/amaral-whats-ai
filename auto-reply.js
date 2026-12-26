import {allowed} from './rules.js';
import {risky,validateAnswer} from './ai.js';
const sensitive = /\b(senha|c[oó]digo de verifica[cç][aã]o|cart[aã]o de cr[eé]dito|dados banc[aá]rios|dinheiro|pagamento|promete|confirmar presen[cç]a)\b/iu;
const commitment = /\b(vou pagar|vou transferir|confirmo|prometo|minha senha|vou comprar para voc[eê]|estarei l[aá]|pode contar com minha presen[cç]a)\b/iu;
export function canAutoReply(config,item,enabledAtArrival,simulation){
 if(!enabledAtArrival || !config.auto || !allowed(config,item.channel,item.from)) return false;
 if(!simulation && item.channel !== 'personal') return false;
 if(item.simulationOnly || risky(item.body) || sensitive.test(item.body)) return false;
 try {validateAnswer(item.draft,item.body);return !risky(item.draft) && !commitment.test(item.draft)} catch {return false}
}
