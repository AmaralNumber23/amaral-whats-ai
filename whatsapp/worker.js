import path from "node:path";
import ww from "whatsapp-web.js";
import QRCode from "qrcode";
import { findBrowser } from "./browser.js";
import { preservingAuth } from "./guard.js";
import { runWorker } from "./worker-core.js";

const root = path.resolve(import.meta.dirname, "..");
// Ctrl+C chega também ao filho no Windows: quem coordena o encerramento é o servidor.
for (const signal of ["SIGINT", "SIGBREAK", "SIGHUP"]) process.on(signal, () => {});

runWorker({
  toQr: (code) => QRCode.toDataURL(code),
  createClient: () => {
    const executablePath = findBrowser();
    if (!executablePath) throw new Error("NO_BROWSER");
    return new ww.Client({
      authStrategy: preservingAuth(ww.LocalAuth, { dataPath: path.join(root, ".wwebjs_auth_v2") }),
      // Sempre a página atual do WhatsApp Web, sem cópia antiga em cache.
      webVersionCache: { type: "none" },
      authTimeoutMs: 120000,
      puppeteer: { executablePath, timeout: 120000, protocolTimeout: 180000, handleSIGINT: false, handleSIGHUP: false },
    });
  },
});
