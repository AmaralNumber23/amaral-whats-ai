// Abre o WhatsApp Web em um perfil TEMPORÁRIO (sem sua sessão) e mostra onde a biblioteca trava.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import puppeteer from "puppeteer";
import ww from "whatsapp-web.js/src/util/Constants.js";
import { findBrowser } from "./whatsapp/browser.js";

const profile = mkdtempSync(path.join(tmpdir(), "amaral-diag-"));
const browser = await puppeteer.launch({
  executablePath: findBrowser(),
  userDataDir: profile,
  args: [`--user-agent=${ww.DefaultOptions.userAgent}`, "--disable-blink-features=AutomationControlled"],
});
try {
  const [page] = await browser.pages();
  await page.setUserAgent(ww.DefaultOptions.userAgent);
  await page.goto("https://web.whatsapp.com/", { waitUntil: "load", timeout: 90000 });
  for (let i = 1; i <= 8; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    try {
      const info = await page.evaluate(async () => {
        const get = (name, read) => {
          try {
            const m = window.require(name);
            return m ? read(m) ?? "vazio" : "modulo ausente";
          } catch {
            return "erro";
          }
        };
        return {
          caminho: location.pathname,
          versao: window.Debug?.VERSION ?? "ausente",
          eventBus: get("WAWebBackendEventBus", (m) => m.BackendEventBus?.socketState),
          socketModel: get("WAWebSocketModel", (m) => m.Socket?.state),
          qrNaTela: !!document.querySelector("canvas, [data-ref]"),
          animacao: await Promise.race([
            new Promise((r) => requestAnimationFrame(() => r(true))),
            new Promise((r) => setTimeout(() => r(false), 2000)),
          ]),
        };
      });
      console.log(`${i * 5}s ${JSON.stringify(info)}`);
    } catch (e) {
      console.log(`${i * 5}s pagina recarregando: ${e.message.split("\n")[0]}`);
    }
  }
} finally {
  await browser.close();
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
