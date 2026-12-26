// Lógica do processo do WhatsApp, independente da biblioteca (testável).
import { classify } from "./classify.js";
import { guardNavigation, isTransient } from "./guard.js";
import { normalizeIncoming } from "../incoming.js";

export function runWorker({ createClient, toQr, proc = process }) {
  const emit = (message) => proc.connected && proc.send(message, () => {});
  let client, ending = false, ready = false;

  async function end(code) {
    if (ending) return;
    ending = true;
    const force = setTimeout(() => proc.exit(code), 8000);
    try {
      await client?.destroy();
    } catch (error) {
      console.error("[WhatsApp destroy]", error.message);
    }
    clearTimeout(force);
    proc.exit(code);
  }

  // Registra em que ponto a página parou (sem dados pessoais).
  async function probe() {
    if (!client?.pupPage) return null;
    const read = client.pupPage.evaluate(() => {
      let socket = "indisponivel";
      try {
        socket = window.require("WAWebBackendEventBus").BackendEventBus.socketState ?? "vazio";
      } catch {}
      return {
        caminho: location.pathname,
        versao: window.Debug?.VERSION ?? "ausente",
        socket,
        qrNaTela: !!document.querySelector("canvas, [data-ref]"),
      };
    });
    const limit = new Promise((resolve) => setTimeout(resolve, 3000, null).unref());
    return Promise.race([read, limit]).catch(() => null);
  }

  let failing = false;
  async function fail(error) {
    if (ending || failing) return;
    failing = true;
    console.error("[WhatsApp]", error?.stack || error);
    const page = await probe();
    if (page) emit({ type: "note", code: "pagina " + JSON.stringify(page) });
    emit({ type: "failure", ...classify(error) });
    void end(1);
  }

  proc.on("message", async (message) => {
    if (message?.type === "shutdown") return end(0);
    if (message?.type !== "send") return;
    const reply = (ok, extra) => emit({ type: "send-result", id: message.id, ok, ...extra });
    if (!ready || ending) return reply(false, { notSent: true, error: "WhatsApp não está pronto" });
    try {
      await client.sendMessage(message.to, message.body);
      reply(true);
    } catch (error) {
      reply(false, { error: error.message });
    }
  });
  // Se o servidor morrer, fecha o Chrome para não deixar a sessão bloqueada.
  proc.on("disconnect", () => void end(0));

  (async () => {
    client = await createClient();
    // Navegação transitória: a própria biblioteca reinjeta na navegação seguinte;
    // se não houver, o watchdog do supervisor reinicia o processo.
    guardNavigation(client, (error) => (isTransient(error) ? emit({ type: "note", code: "navigation" }) : fail(error)));
    client.on("qr", async (code) => {
      ready = false;
      try {
        emit({ type: "qr", qr: await toQr(code) });
      } catch (error) {
        fail(error);
      }
    });
    client.on("loading_screen", () => emit({ type: "state", state: "syncing" }));
    client.on("authenticated", () => emit({ type: "state", state: "authenticated" }));
    client.on("auth_failure", () => {
      emit({ type: "failure", code: "auth-failure", retry: false, message: "Falha de autenticação. Conecte novamente." });
      void end(1);
    });
    client.on("ready", () => {
      ready = true;
      const info = client.info;
      emit({
        type: "ready",
        account: {
          name: typeof info?.pushname === "string" ? info.pushname.slice(0, 100) : null,
          number: info?.wid?.server === "c.us" && /^\d{8,16}$/.test(info.wid.user) ? info.wid.user : null,
        },
      });
    });
    client.on("disconnected", (reason) => {
      ready = false;
      emit({ type: "disconnected", logout: reason === "LOGOUT" });
      void end(0);
    });
    client.on("message", async (m) => {
      try {
        const result = await normalizeIncoming(client, m);
        emit({ type: "incoming", ...result });
      } catch {
        emit({ type: "incoming", reason: "receive-error" });
      }
    });
    emit({ type: "state", state: "loading" });
    await client.initialize();
  })().catch(fail);
}
