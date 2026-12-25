export async function resolveSender(client, id) {
  if(typeof id!=='string')return null;
  if(/^\d{8,16}@c\.us$/.test(id))return id;
  if(!/^\d+@lid$/.test(id)||typeof client.getContactLidAndPhone!=='function')return null;
  const mappings=await client.getContactLidAndPhone([id]);
  const match=Array.isArray(mappings)?mappings.find(x=>x.lid===id):null;
  return typeof match?.pn==='string'&&/^\d{8,16}@c\.us$/.test(match.pn)?match.pn:null;
}
export async function handleIncoming(client,m,config,receive,report){
  try {
    if(m.fromMe||m.type!=='chat'||typeof m.body!=='string'||!m.body.trim()||m.body.length>4000){report('ignored-type');return;}
    const from=await resolveSender(client,m.from);
    if(!from){report('unresolved-sender');return;}
    if(!config.active){report('inactive');return;}
    if(!config.contacts.includes('personal:'+from)){report('unauthorized');return;}
    if(typeof m.id?._serialized!=='string'||!m.id._serialized){report('missing-id');return;}
    report('accepted');await receive('personal',from,m.body,m.id._serialized);
  } catch {report('receive-error');}
}
