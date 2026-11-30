import fs from "node:fs";
import JSZip from "jszip";
import mammoth from "mammoth";
import ExcelJS from "exceljs";
import { DOMParser } from "@xmldom/xmldom";

const secretsDocx = ["Jaime", "García", "GARCÍA", "María Sánchez", "Rafael", "Lucía Fernández", "Ana Ortega", "12345678Z", "87654321X", "X1234567L", "B12345674", "612 345 678", "699 111 222", "965 987 654", "965 123 456", "jaime.garcia", "msanchez", "rafael@", "ana.ortega", "C/ Mayor", "Avda. de la Estación", "ES91", "1234/2024", "1234 BCD"];
const secretsXlsx = ["Ibáñez", "Levante Fruit", "Altamira", "Costa Blanca", "Crespo", "B12345674", "A03123456", "B87654321", "Rosa", "Manuel Ortiz", "23456789D", "ES91", "ES12", "ES79", "611 222 333", "622 333 444", "966 555 444"];

async function scan(path, secrets) {
  const zip = await JSZip.loadAsync(fs.readFileSync(path));
  const leaks = [], bad = [];
  for (const [name, f] of Object.entries(zip.files)) {
    if (f.dir || !/\.(xml|rels)$/.test(name)) continue;
    const xml = await f.async("string");
    let err = null;
    new DOMParser({ onError: (lvl, msg) => { if (lvl !== "warning") err = msg; } }).parseFromString(xml, "text/xml");
    if (err) bad.push(`${name}: ${err}`);
    for (const s of secrets) if (xml.includes(s)) leaks.push(`${name} → "${s}"`);
  }
  return { leaks, bad };
}

console.log("=== legal .docx anonimizado: fugas y XML inválido");
console.log(await scan("out/legal-demanda.anon.docx", secretsDocx));
console.log("=== finanzas .xlsx anonimizado: fugas y XML inválido");
console.log(await scan("out/finanzas-operaciones.anon.xlsx", secretsXlsx));

const t = async (p) => (await mammoth.extractRawText({ path: p })).value;
console.log("\n=== Texto del .docx anonimizado (cuerpo):\n" + (await t("out/legal-demanda.anon.docx")));
const [o, r] = [await t("fixtures/legal-demanda.docx"), await t("out/legal-demanda.restored.docx")];
console.log("\n=== Ida y vuelta .docx: texto restaurado idéntico al original:", o === r);
if (o !== r) { const i = [...o].findIndex((c, k) => c !== r[k]); console.log("Primera diferencia:", JSON.stringify(o.slice(i - 40, i + 40)), "vs", JSON.stringify(r.slice(i - 40, i + 40))); }

// Formato del Excel: estilos, formatos numéricos, fórmula, panel fijo, segunda hoja
const load = async (p) => { const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(p); return wb; };
const [a, b, c] = await Promise.all(["fixtures/finanzas-operaciones.xlsx", "out/finanzas-operaciones.anon.xlsx", "out/finanzas-operaciones.restored.xlsx"].map(load));
const sig = (wb) => { const ws = wb.getWorksheet("Operaciones"); return JSON.stringify({ font: ws.getRow(1).getCell(1).font, fill: ws.getRow(1).getCell(1).fill, numImp: ws.getCell("G2").numFmt, numVen: ws.getCell("H2").numFmt, formula: ws.getCell("G5").formula, views: ws.views[0]?.state, widths: ws.columns.map((c) => c.width), sheets: wb.worksheets.map((w) => w.name), G2: ws.getCell("G2").value }); };
console.log("\n=== Formato Excel igual tras anonimizar:", sig(a) === sig(b), "| tras restaurar:", sig(a) === sig(c));
const ws = b.getWorksheet("Operaciones");
console.log("Fila 2 anonimizada:", ws.getRow(2).values.slice(1).map((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v)).join(" | "));
console.log("Fila 3 anonimizada:", ws.getRow(3).values.slice(1).map((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v)).join(" | "));
const vals = (wb) => JSON.stringify(wb.worksheets.map((w) => w.getSheetValues()));
console.log("Ida y vuelta .xlsx: valores restaurados idénticos al original:", vals(a) === vals(c));
