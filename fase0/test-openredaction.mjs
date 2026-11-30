import fs from "node:fs";
import mammoth from "mammoth";
import { OpenRedaction } from "@openredaction/core";
const legal = (await mammoth.extractRawText({ path: "fixtures/legal-demanda.docx" })).value;
const psico = fs.readFileSync("fixtures/psico-nota-sesion.txt", "utf8");
const fin = fs.readFileSync("fixtures/finanzas-operaciones.csv", "utf8");
for (const [cfgName, cfg] of [["defecto", {}], ["gdpr", { preset: "gdpr" }]]) {
  for (const [name, text] of [["legal", legal], ["psico", psico], ["finanzas", fin]]) {
    let r;
    try { r = await new OpenRedaction({ redactionMode: "placeholder", ...cfg }).detect(text); }
    catch (e) { console.log(cfgName, name, "ERROR", e.message); continue; }
    console.log(`\n=== [${cfgName}] ${name}: ${r.detections.length} detecciones`);
    console.log([...new Set(r.detections.map((d) => `${d.type}: ${d.value}`))].join("\n"));
  }
}
