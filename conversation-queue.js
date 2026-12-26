// Cada contato tem sua própria fila; mensagens sucessivas nunca disputam a memória.
export function createConversationQueue(){
  const pending=new Map();
  return function enqueue(key,task){
    const previous=pending.get(key)||Promise.resolve();
    const next=previous.catch(()=>{}).then(task);
    pending.set(key,next);
    const clean=()=>{if(pending.get(key)===next)pending.delete(key)};
    next.then(clean,clean);
    return next;
  };
}
