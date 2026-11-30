import fs from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
const pdf = await getDocument({ data: new Uint8Array(fs.readFileSync("fixtures/legal-demanda.pdf")) }).promise;
let text = "";
for (let i = 1; i <= pdf.numPages; i++) { const c = await (await pdf.getPage(i)).getTextContent(); text += c.items.map((it) => it.str + (it.hasEOL ? "\n" : "")).join("") + "\n"; }
console.log(pdf.numPages, "página(s)\n" + text);
