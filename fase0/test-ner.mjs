import fs from "node:fs";
import mammoth from "mammoth";
import { pipeline, env } from "@huggingface/transformers";
const [, , modelId = "openmed-liteclinical-66m", remote = ""] = process.argv;
env.localModelPath = "./models/"; env.allowRemoteModels = !!remote; env.allowLocalModels = !remote;
const t0 = performance.now();
const ner = await pipeline("token-classification", modelId, { dtype: "q8" });
console.log(`Modelo ${modelId} cargado en ${((performance.now() - t0) / 1000).toFixed(1)} s`);
// Agrupa tokens B-/I- consecutivos y reconstruye el texto con los offsets del tokenizador.
function group(text, toks) {
  const ents = []; let cur = null;
  for (const t of toks) {
    const [bi, label] = t.entity.includes("-") ? t.entity.split("-") : ["B", t.entity];
    const piece = t.word.replace(/^##/, ""), joined = t.word.startsWith("##") || t.word.startsWith("▁") === false && /^[^\s\p{L}\p{N}]/u.test(piece) === false && false;
    if (cur && label === cur.label && (bi === "I" || t.word.startsWith("##")) && t.index === cur.last + 1) { cur.text += (t.word.startsWith("##") ? "" : " ") + piece; cur.last = t.index; cur.score = Math.min(cur.score, t.score); }
    else { cur && ents.push(cur); cur = { label, text: piece, last: t.index, score: t.score }; }
  }
  cur && ents.push(cur);
  return ents;
}
const docs = {
  psico: fs.readFileSync("fixtures/psico-nota-sesion.txt", "utf8"),
  legal: (await mammoth.extractRawText({ path: "fixtures/legal-demanda.docx" })).value.split("Relación de intervinientes")[0],
};
for (const [name, text] of Object.entries(docs)) {
  const paras = text.split(/\n+/).filter((p) => p.trim());
  const t1 = performance.now(); const all = [];
  for (const p of paras) all.push(...group(p, await ner(p, { ignore_labels: ["O"] })));
  console.log(`\n=== ${name}: ${paras.length} párrafos, ${text.length} caracteres, ${((performance.now() - t1) / 1000).toFixed(2)} s`);
  const by = {}; for (const e of all) (by[e.label] ??= new Set()).add(`${e.text} (${e.score.toFixed(2)})`);
  for (const [l, s] of Object.entries(by)) console.log(`${l}: ${[...s].join(" · ")}`);
}
