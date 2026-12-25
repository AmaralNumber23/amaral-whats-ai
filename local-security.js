import {randomBytes,timingSafeEqual} from 'node:crypto';
export function databasePath(simulation){return simulation?'data/simulation.sqlite':'data/production.sqlite'}
export function localGuard(port, token=randomBytes(32).toString('hex')){
 const origin=`http://127.0.0.1:${port}`;
 return {token, permits(req){if(req.headers.host!==`127.0.0.1:${port}`)return false;if(req.headers.origin&&req.headers.origin!==origin)return false;if(req.headers['sec-fetch-site']==='cross-site')return false;if(['GET','HEAD'].includes(req.method))return true;const supplied=Buffer.from(String(req.headers['x-local-token']||''));const expected=Buffer.from(token);return supplied.length===expected.length&&timingSafeEqual(supplied,expected)&&req.headers.origin===origin;}};
}
