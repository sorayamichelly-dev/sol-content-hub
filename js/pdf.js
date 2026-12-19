// Leitura de PDF no próprio aparelho (pdf.js, guardado em js/vendor).
const LIB = new URL('./vendor/pdf.min.mjs', import.meta.url).href;
const WORKER = new URL('./vendor/pdf.worker.min.mjs', import.meta.url).href;
const MAX_PAGINAS = 40;
const MAX_CHARS = 60000;

let libP;
function lib() {
  libP ||= import(LIB).then((m) => {
    m.GlobalWorkerOptions.workerSrc = WORKER;
    return m;
  });
  return libP;
}

/**
 * Lê o texto de um PDF. Devolve { texto, paginas, lidas, cortado }.
 * PDF escaneado (só imagem) volta com texto vazio.
 */
export async function lerPdf(file) {
  const pdfjs = await lib();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  const lidas = Math.min(doc.numPages, MAX_PAGINAS);
  const partes = [];
  for (let i = 1; i <= lidas; i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    let linha = '';
    for (const it of tc.items) {
      if (!('str' in it)) continue;
      linha += it.str + (it.hasEOL ? '\n' : ' ');
    }
    partes.push(linha.replace(/[ \t]+\n/g, '\n').replace(/[ \t]{2,}/g, ' ').trim());
  }
  try { await task.destroy(); } catch {}
  let texto = partes.filter(Boolean).join('\n\n').trim();
  const cortado = texto.length > MAX_CHARS || doc.numPages > MAX_PAGINAS;
  if (texto.length > MAX_CHARS) texto = texto.slice(0, MAX_CHARS);
  return { texto, paginas: doc.numPages, lidas, cortado };
}

/** Um PDF "tem texto" quando a leitura achou conteúdo de verdade (não é só imagem escaneada). */
export const temTexto = (pdf) => !!pdf && (pdf.texto || '').replace(/\s+/g, '').length >= 80;
