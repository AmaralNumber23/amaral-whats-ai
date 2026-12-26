/** Traduz erros de inicialização. retry=false exige ação do usuário. */
export function classify(error) {
  const text = String(error?.message ?? error ?? "erro desconhecido");
  if (/browser is already running|EBUSY|lockfile|ProcessSingleton/i.test(text))
    return { code: "profile-locked", retry: false, message: "A sessão está em uso por outro Chrome do Amaral. Feche o programa e abra pelo iniciar.bat." };
  if (/Could not find (Chrome|browser)|Browser was not found|ENOENT|NO_BROWSER/i.test(text))
    return { code: "browser-missing", retry: false, message: "Chrome ou Edge não encontrado. Instale o Google Chrome." };
  if (/auth timeout/i.test(text))
    return { code: "auth-timeout", retry: true, message: "O WhatsApp Web não carregou a tempo. Verifique a internet." };
  if (/Execution context was destroyed|detached Frame|navigation/i.test(text))
    return { code: "navigation", retry: true, message: "O WhatsApp Web recarregou durante a inicialização." };
  return { code: "unknown", retry: true, message: text.split("\n")[0].slice(0, 200) };
}
