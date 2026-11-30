// Prototipo: sustituir datos dentro de .docx y .xlsx tocando solo el XML (sin reconstruir el documento),
// limpiar metadatos e incrustar el identificador de sesión. Luego restaurar y comprobar que todo vuelve igual.
import fs from "node:fs";
import JSZip from "jszip";
import { DOMParser, XMLSerializer } from "@xmldom/xmldom";

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const S = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Sustitución con límites de palabra Unicode (sirven para tildes y ñ), variantes más largas primero.
export function buildMatcher(pairs) {
  const sorted = [...pairs].sort((a, b) => b.from.length - a.from.length);
  const map = new Map(sorted.map((p) => [p.from.toLowerCase(), p.to]));
  const body = sorted.map((p) => esc(p.from).replace(/\s+/g, "\\s+")).join("|");
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${body})(?![\\p{L}\\p{N}])`, "giu");
  return (text) => {
    const out = [];
    for (const m of text.matchAll(re)) {
      const to = map.get(m[0].replace(/\s+/g, " ").toLowerCase());
      if (to) out.push({ start: m.index, end: m.index + m[0].length, to });
    }
    return out;
  };
}

// Aplica coincidencias sobre una lista de nodos de texto que forman un párrafo (los "runs" de Word).
function applyToNodes(nodes, matches) {
  const starts = []; let acc = 0;
  for (const n of nodes) { starts.push(acc); acc += (n.textContent || "").length; }
  for (const m of [...matches].reverse()) {
    let first = true;
    nodes.forEach((n, i) => {
      const t = n.textContent || "", s = starts[i], e = s + t.length;
      if (e <= m.start || s >= m.end) return;
      const a = Math.max(0, m.start - s), b = Math.min(t.length, m.end - s);
      const repl = first && m.start >= s ? m.to : "";
      if (m.start >= s) first = false;
      n.textContent = t.slice(0, a) + repl + t.slice(b);
      if (n.setAttribute && n.namespaceURI === W) n.setAttribute("xml:space", "preserve");
    });
  }
  return matches.length;
}

const nodeList = (doc, ns, name) => Array.from(doc.getElementsByTagNameNS(ns, name));

async function processDocx(inPath, outPath, matcher, { sessionId, cleanMeta }) {
  const zip = await JSZip.loadAsync(fs.readFileSync(inPath));
  const parts = Object.keys(zip.files).filter((f) => /^word\/(document|header\d*|footer\d*|footnotes|endnotes|comments)\.xml$/.test(f));
  let total = 0;
  for (const part of parts) {
    const doc = new DOMParser().parseFromString(await zip.file(part).async("string"), "text/xml");
    for (const p of nodeList(doc, W, "p")) {
      const texts = [...nodeList(p, W, "t"), ...nodeList(p, W, "delText")]
        .sort((a, b) => (a.compareDocumentPosition ? 0 : 0)); // getElementsByTagNameNS ya devuelve orden de documento por tipo
      // Orden real de documento mezclando w:t y w:delText:
      const ordered = [];
      (function walk(n) { for (let c = n.firstChild; c; c = c.nextSibling) { if (c.namespaceURI === W && (c.localName === "t" || c.localName === "delText")) ordered.push(c); else if (c.localName !== "p") walk(c); } })(p);
      const text = ordered.map((n) => n.textContent).join("");
      total += applyToNodes(ordered, matcher(text));
    }
    if (cleanMeta) for (const el of doc.getElementsByTagName("*")) if (el.hasAttributeNS?.(W, "author")) el.setAttributeNS(W, "w:author", "Autor");
    zip.file(part, new XMLSerializer().serializeToString(doc));
  }
  if (cleanMeta) await cleanCoreProps(zip, matcher);
  if (sessionId) await setCustomProp(zip, "AnonymoSession", sessionId);
  fs.writeFileSync(outPath, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  return { parts, total };
}

async function processXlsx(inPath, outPath, matcher, { sessionId, cleanMeta }) {
  const zip = await JSZip.loadAsync(fs.readFileSync(inPath));
  let total = 0;
  const parts = Object.keys(zip.files).filter((f) => /^xl\/(sharedStrings|worksheets\/sheet\d+|comments\d*)\.xml$/.test(f));
  for (const part of parts) {
    const doc = new DOMParser().parseFromString(await zip.file(part).async("string"), "text/xml");
    // Cada <si> (texto compartido) o <is> (texto en línea) es una "celda de texto"; puede tener varios <t> (texto enriquecido).
    for (const holder of [...nodeList(doc, S, "si"), ...nodeList(doc, S, "is"), ...nodeList(doc, S, "text")]) {
      const ts = nodeList(holder, S, "t");
      total += applyToNodes(ts, matcher(ts.map((t) => t.textContent).join("")));
    }
    zip.file(part, new XMLSerializer().serializeToString(doc));
  }
  if (cleanMeta) await cleanCoreProps(zip, matcher);
  if (sessionId) await setCustomProp(zip, "AnonymoSession", sessionId);
  fs.writeFileSync(outPath, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  return { parts, total };
}

async function cleanCoreProps(zip, matcher) {
  const f = zip.file("docProps/core.xml"); if (!f) return;
  const doc = new DOMParser().parseFromString(await f.async("string"), "text/xml");
  for (const el of Array.from(doc.documentElement.childNodes).filter((n) => n.nodeType === 1)) {
    if (["creator", "lastModifiedBy"].includes(el.localName)) el.textContent = "Anonymo";
    else if (["title", "subject", "description", "keywords"].includes(el.localName)) applyToNodes([el], matcher(el.textContent));
  }
  zip.file("docProps/core.xml", new XMLSerializer().serializeToString(doc));
}

// Propiedad personalizada (docProps/custom.xml): sirve para reconocer la tabla al restaurar.
async function setCustomProp(zip, name, value) {
  const NS = "http://schemas.openxmlformats.org/officeDocument/2006/custom-properties";
  const VT = "http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes";
  const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/custom-properties";
  let xml = (await zip.file("docProps/custom.xml")?.async("string")) ||
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="${NS}" xmlns:vt="${VT}"></Properties>`;
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const props = nodeList(doc, NS, "property");
  for (const p of props) if (p.getAttribute("name") === name) p.parentNode.removeChild(p);
  const pid = Math.max(1, ...props.map((p) => +p.getAttribute("pid"))) + 1;
  const prop = doc.createElementNS(NS, "property");
  prop.setAttribute("fmtid", "{D5CDD505-2E9C-101B-9397-08002B2CF9AE}");
  prop.setAttribute("pid", String(pid)); prop.setAttribute("name", name);
  const v = doc.createElementNS(VT, "vt:lpwstr"); v.textContent = value; prop.appendChild(v);
  doc.documentElement.appendChild(prop);
  zip.file("docProps/custom.xml", new XMLSerializer().serializeToString(doc));
  let ct = await zip.file("[Content_Types].xml").async("string");
  if (!ct.includes("/docProps/custom.xml")) ct = ct.replace("</Types>", `<Override PartName="/docProps/custom.xml" ContentType="application/vnd.openxmlformats-officedocument.custom-properties+xml"/></Types>`);
  zip.file("[Content_Types].xml", ct);
  let rels = await zip.file("_rels/.rels").async("string");
  if (!rels.includes(REL)) rels = rels.replace("</Relationships>", `<Relationship Id="rIdAnonymo1" Type="${REL}" Target="docProps/custom.xml"/></Relationships>`);
  zip.file("_rels/.rels", rels);
}

export async function readCustomProp(path, name) {
  const zip = await JSZip.loadAsync(fs.readFileSync(path));
  const xml = await zip.file("docProps/custom.xml")?.async("string");
  return xml?.match(new RegExp(`name="${name}"[^>]*>\\s*<vt:lpwstr>([^<]*)`))?.[1];
}

// ------------- Prueba -------------
const docxPairs = [
  ["Jaime García López", "[PERSONA_1]"], ["GARCÍA LÓPEZ", "[PERSONA_1]"], ["García", "[PERSONA_1]"], ["Jaime", "[PERSONA_1]"],
  ["María Sánchez Gil", "[PERSONA_2]"], ["Rafael Pérez Martín", "[PERSONA_3]"], ["Rafael Pérez", "[PERSONA_3]"],
  ["Lucía Fernández Ruiz", "[PERSONA_4]"], ["Ana Ortega Vidal", "[PERSONA_5]"], ["Ortega & Asociados", "[ORGANIZACION_1]"],
  ["CONSTRUCCIONES PÉREZ MARTÍN, S.L.", "[ORGANIZACION_2]"],
  ["12345678Z", "[DNI_PERSONA_1]"], ["87654321X", "[DNI_PERSONA_3]"], ["X1234567L", "[NIE_PERSONA_2]"], ["B12345674", "[CIF_ORGANIZACION_2]"],
  ["612 345 678", "[TELEFONO_PERSONA_1]"], ["+34 699 111 222", "[TELEFONO_PERSONA_2]"], ["965 987 654", "[TELEFONO_PERSONA_3]"], ["965 123 456", "[TELEFONO_1]"],
  ["jaime.garcia@gmail.com", "[EMAIL_PERSONA_1]"], ["msanchez@hotmail.com", "[EMAIL_PERSONA_2]"], ["rafael@construccionesperez.es", "[EMAIL_PERSONA_3]"], ["ana.ortega@ortega-abogados.es", "[EMAIL_PERSONA_5]"],
  ["C/ Mayor, nº 15, 3º B, 03001 Alicante", "[DIRECCION_1]"], ["Avda. de la Estación, 42, 03005 Alicante", "[DIRECCION_2]"],
  ["ES91 2100 0418 4502 0005 1332", "[IBAN_PERSONA_1]"], ["1234/2024", "[EXPEDIENTE_1]"], ["1234 BCD", "[MATRICULA_1]"],
].map(([from, to]) => ({ from, to }));
const xlsxPairs = [
  ["Transportes Hermanos Ibáñez, S.L.", "[ORGANIZACION_1]"], ["Distribuciones Levante Fruit, S.A.", "[ORGANIZACION_2]"],
  ["Reformas Altamira SLU", "[ORGANIZACION_3]"], ["Hotel Costa Blanca Playa, S.L.", "[ORGANIZACION_4]"], ["Talleres Mecánicos Crespo, S.L.", "[ORGANIZACION_5]"],
  ["B12345674", "[CIF_ORGANIZACION_1]"], ["A03123456", "[CIF_ORGANIZACION_2]"], ["B87654321", "[CIF_ORGANIZACION_3]"], ["B03999888", "[CIF_ORGANIZACION_4]"], ["B54321098", "[CIF_ORGANIZACION_5]"],
  ["Rosa Jiménez Prats", "[PERSONA_1]"], ["Rosa Jiménez", "[PERSONA_1]"], ["Manuel Ortiz Gómez", "[PERSONA_2]"], ["Manuel Ortiz", "[PERSONA_2]"], ["Javier Crespo", "[PERSONA_3]"],
  ["23456789D", "[DNI_PERSONA_2]"], ["ES91 2100 0418 4502 0005 1332", "[IBAN_1]"], ["ES12 0049 1500 0512 3456 7892", "[IBAN_2]"], ["ES79 2100 0813 6101 2345 6789", "[IBAN_3]"],
  ["rosa@ibaneztransportes.es", "[EMAIL_PERSONA_1]"], ["m.ortiz@reformasaltamira.com", "[EMAIL_PERSONA_2]"], ["taller@crespo.es", "[EMAIL_ORGANIZACION_5]"],
  ["611 222 333", "[TELEFONO_PERSONA_1]"], ["622 333 444", "[TELEFONO_PERSONA_2]"], ["966 555 444", "[TELEFONO_ORGANIZACION_5]"],
].map(([from, to]) => ({ from, to }));
const inverse = (pairs) => {
  const seen = new Map(); for (const p of pairs) if (!seen.has(p.to)) seen.set(p.to, p.from); // primera variante = la canónica
  return [...seen].map(([to, from]) => ({ from: to, to: from }));
};

fs.mkdirSync("out", { recursive: true });
const sid = "anon-2026-11-30-a1b2c3";
console.log("DOCX anon:", await processDocx("fixtures/legal-demanda.docx", "out/legal-demanda.anon.docx", buildMatcher(docxPairs), { sessionId: sid, cleanMeta: true }));
console.log("DOCX psico anon:", await processDocx("fixtures/psico-nota-sesion.docx", "out/psico-nota-sesion.anon.docx", buildMatcher([{ from: "Laura Martínez Soto", to: "[PERSONA_1]" }, { from: "Laura", to: "[PERSONA_1]" }]), { sessionId: sid, cleanMeta: true }));
console.log("XLSX anon:", await processXlsx("fixtures/finanzas-operaciones.xlsx", "out/finanzas-operaciones.anon.xlsx", buildMatcher(xlsxPairs), { sessionId: sid, cleanMeta: true }));
console.log("Session id leído del .docx:", await readCustomProp("out/legal-demanda.anon.docx", "AnonymoSession"));
console.log("Session id leído del .xlsx:", await readCustomProp("out/finanzas-operaciones.anon.xlsx", "AnonymoSession"));
// Restaurar (etiquetas -> variante canónica). Variantes de la IA ("Persona 1", sin corchetes) se prueban en la app; aquí, ida y vuelta exacta.
await processDocx("out/legal-demanda.anon.docx", "out/legal-demanda.restored.docx", buildMatcher(inverse(docxPairs)), {});
await processXlsx("out/finanzas-operaciones.anon.xlsx", "out/finanzas-operaciones.restored.xlsx", buildMatcher(inverse(xlsxPairs)), {});
