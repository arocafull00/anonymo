import mammoth from "mammoth"; import ExcelJS from "exceljs";
const t = async (p) => (await mammoth.extractRawText({ path: p })).value.split("\n");
const [o, r] = [await t("fixtures/legal-demanda.docx"), await t("out/legal-demanda.restored.docx")];
o.forEach((l, i) => { if (l !== r[i]) console.log("DOCX ORIG:", l, "\nDOCX REST:", r[i], "\n"); });
const load = async (p) => { const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(p); return wb; };
const [a, c] = [await load("fixtures/finanzas-operaciones.xlsx"), await load("out/finanzas-operaciones.restored.xlsx")];
a.worksheets.forEach((ws, si) => ws.eachRow((row, ri) => row.eachCell((cell, ci) => { const v2 = c.worksheets[si].getRow(ri).getCell(ci).value; if (JSON.stringify(cell.value) !== JSON.stringify(v2)) console.log(`XLSX ${ws.name}!${cell.address}:`, cell.value, "→", v2); })));
