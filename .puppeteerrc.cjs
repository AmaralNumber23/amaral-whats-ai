// Usamos o Chrome/Edge instalado no sistema. O download interno falha no Node 26.1+
// (extract-zip 2.0.1 para no meio e sai com código 0 — puppeteer#14957).
module.exports = { skipDownload: true };
