export function simulationEnabled(env){return env.ALLOW_LIVE_SERVICES!=='true'}
export function simulatedDraft(body){return 'Simulação local — resposta para revisão: '+String(body).slice(0,300)}
export function expired(job,now,grace=300000){return now-job.due>grace}
