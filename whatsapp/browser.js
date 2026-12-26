import { existsSync } from "node:fs";
import path from "node:path";

export function findBrowser({ env = process.env, platform = process.platform, exists = existsSync } = {}) {
  const candidates = [env.PUPPETEER_EXECUTABLE_PATH];
  if (platform === "win32") {
    for (const base of [env.PROGRAMFILES, env["PROGRAMFILES(X86)"], env.LOCALAPPDATA].filter(Boolean)) {
      candidates.push(path.win32.join(base, "Google", "Chrome", "Application", "chrome.exe"));
      candidates.push(path.win32.join(base, "Microsoft", "Edge", "Application", "msedge.exe"));
    }
  } else if (platform === "darwin") {
    candidates.push("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome");
  } else {
    candidates.push("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser");
  }
  return candidates.find((c) => c && exists(c)) || null;
}
