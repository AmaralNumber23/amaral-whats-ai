export function auditMiddleware(store){return (req,res,next)=>{if(req.method==='POST'&&req.path.startsWith('/api/')){const route=req.path;res.on('finish',()=>{try{store.audit(route,res.statusCode)}catch{console.error('Falha no registro de auditoria')}})}next()}}
export function validContact(value){return typeof value==='string'&&/^(personal:\d{7,15}@c\.us|business:\d{7,15})$/.test(value)}
