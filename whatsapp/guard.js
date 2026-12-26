// Correções pontuais para whatsapp-web.js 1.34.8 (commit 38eb45b).

const TRANSIENT = /Execution context was destroyed|detached Frame|Cannot find context|most likely because of a navigation/i;

export const isTransient = (error) => TRANSIENT.test(String(error?.message ?? error));

/**
 * O listener 'framenavigated' da biblioteca é async e não trata exceções: qualquer
 * navegação durante evaluate/inject vira unhandledRejection e encerra o Node.
 * Envolve somente esse listener.
 */
export function guardNavigation(client, onError) {
  const original = client._registerFramenavigatedHandler;
  if (typeof original !== "function") throw new Error("Biblioteca incompatível: handler de navegação não encontrado");
  client._registerFramenavigatedHandler = function () {
    const page = this.pupPage;
    const on = page.on;
    page.on = (event, handler) =>
      on.call(page, event, event !== "framenavigated" ? handler : async (...args) => {
        try {
          await handler(...args);
        } catch (error) {
          onError(error);
        }
      });
    try {
      original.call(this);
    } finally {
      page.on = on;
    }
  };
}

/**
 * LocalAuth.logout() original apaga a pasta da sessão com o Chrome ainda aberto
 * (EBUSY no lockfile do Windows). Aqui a sessão nunca é apagada automaticamente.
 */
export function preservingAuth(LocalAuth, options) {
  class PreservingAuth extends LocalAuth {
    async logout() {}
  }
  return new PreservingAuth(options);
}
