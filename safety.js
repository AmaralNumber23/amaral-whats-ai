export function simulationEnabled(env){return env.ALLOW_LIVE_SERVICES!=='true'}
export function simulatedDraft(){return 'Simulação local — exemplo estático, não gerado pela IA. Nenhuma mensagem real será enviada.'}
export function expired(job,now,grace=300000){return now-job.due>grace}
