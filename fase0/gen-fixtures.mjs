// Genera documentos de prueba con datos INVENTADOS para la fase 0.
import fs from "node:fs";
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel, Header, Footer, Table, TableRow, TableCell,
  WidthType, FootnoteReferenceRun, InsertedTextRun, DeletedTextRun, CommentRangeStart, CommentRangeEnd, CommentReference,
} from "docx";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";

fs.mkdirSync("fixtures", { recursive: true });
const L = "TRWAGMYFPDXBNJZSQVHLCKE";
const dni = (n) => `${n}${L[n % 23]}`;
const D1 = dni(12345678), D2 = dni(87654321), D3 = dni(45678912), D4 = dni(23456789);

// ---------- 1. Escrito legal (.docx) ----------
const cell = (t, bold = false) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: t, bold })] })] });
const legal = new Document({
  creator: "Ana Ortega Vidal",
  lastModifiedBy: "Ana Ortega Vidal",
  title: "Demanda García López",
  comments: { children: [{ id: 0, author: "Ana Ortega Vidal", date: new Date("2024-04-02"), children: [new Paragraph("Confirmar domicilio con Jaime antes de presentar.")] }] },
  footnotes: { 1: { children: [new Paragraph("Contrato firmado por el Sr. García y por D. Rafael Pérez Martín el 12 de marzo de 2023.")] } },
  sections: [{
    headers: { default: new Header({ children: [new Paragraph("Ortega & Asociados Abogados · Ref. interna 2024/117 · Cliente: GARCÍA LÓPEZ")] }) },
    footers: { default: new Footer({ children: [new Paragraph("Tel. 965 123 456 · ana.ortega@ortega-abogados.es")] }) },
    children: [
      new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: "AL JUZGADO DE PRIMERA INSTANCIA Nº 3 DE ALICANTE", bold: true })] }),
      new Paragraph({ children: [
        new TextRun("Dña. Lucía Fernández Ruiz, Procuradora de los Tribunales, en nombre y representación de "),
        new TextRun({ text: "D. Jaime Gar", bold: true }),            // nombre partido en dos runs
        new TextRun({ text: "cía López", bold: true, italics: true }),
        new TextRun(`, mayor de edad, con DNI ${D1} y domicilio en C/ Mayor, nº 15, 3º B, 03001 Alicante, `),
        new CommentRangeStart(0), new TextRun("teléfono 612 345 678 y correo jaime.garcia@gmail.com"), new CommentRangeEnd(0),
        new TextRun({ children: [new CommentReference(0)] }),
        new InsertedTextRun({ text: ", y de su esposa Dña. María Sánchez Gil, con NIE X1234567L", id: 1, author: "Ana Ortega Vidal", date: "2024-04-02T10:00:00Z" }),
        new DeletedTextRun({ text: " (soltero)", id: 2, author: "Ana Ortega Vidal", date: "2024-04-02T10:00:00Z" }),
        new TextRun(", ante el Juzgado comparezco y, como mejor proceda en Derecho, DIGO:"),
      ] }),
      new Paragraph(`Que formulo DEMANDA DE JUICIO ORDINARIO contra la mercantil CONSTRUCCIONES PÉREZ MARTÍN, S.L., con CIF B12345674 y domicilio social en Avda. de la Estación, 42, 03005 Alicante, representada por su administrador D. Rafael Pérez Martín, con DNI ${D2}.`),
      new Paragraph({ children: [
        new TextRun("PRIMERO.- El Sr. García abonó la cantidad de 45.000 € mediante transferencia desde la cuenta ES91 2100 0418 4502 0005 1332"),
        new FootnoteReferenceRun(1),
        new TextRun(". La obra debía finalizar el 30/09/2023, extremo que reconoce el propio Rafael Pérez en su correo de 3 de octubre de 2023."),
      ] }),
      new Paragraph("SEGUNDO.- Consta en el Procedimiento Ordinario 1234/2024 seguido ante este mismo Juzgado que GARCÍA LÓPEZ requirió a la demandada en tres ocasiones. Vehículo afectado: matrícula 1234 BCD."),
      new Paragraph({ children: [new TextRun({ text: "Relación de intervinientes", bold: true })] }),
      new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [
        new TableRow({ children: [cell("Nombre", true), cell("Documento", true), cell("Teléfono", true), cell("Email", true)] }),
        new TableRow({ children: [cell("Jaime García López"), cell(D1), cell("612 345 678"), cell("jaime.garcia@gmail.com")] }),
        new TableRow({ children: [cell("María Sánchez Gil"), cell("X1234567L"), cell("+34 699 111 222"), cell("msanchez@hotmail.com")] }),
        new TableRow({ children: [cell("Rafael Pérez Martín"), cell(D2), cell("965 987 654"), cell("rafael@construccionesperez.es")] }),
      ] }),
      new Paragraph("En Alicante, a 2 de abril de 2024."),
      new Paragraph("Fdo.: Ana Ortega Vidal, Abogada, Colegiada nº 4.512 del ICALI"),
    ],
  }],
});
fs.writeFileSync("fixtures/legal-demanda.docx", await Packer.toBuffer(legal));

// ---------- 2. Nota de sesión de psicología (.docx y .txt) ----------
const notaTexto = [
  "NOTA DE SESIÓN Nº 7",
  `Paciente: Laura Martínez Soto · NHC 004512 · DNI ${D3} · Fecha de nacimiento: 14/05/1991`,
  "CIP / Tarjeta sanitaria: MRSO910514012345 · Nº afiliación SS: 03 12345678 90",
  "Teléfono: 634 987 321 · Email: laura.mtz91@gmail.com",
  "Derivada por: Dr. Andrés Molina Peral (Centro de Salud Altabix, Elche)",
  "",
  "Laura acude puntual. Refiere que la discusión con su madre, Carmen, se repitió el domingo durante la comida familiar en Crevillent. Su pareja, Javier, intentó mediar sin éxito.",
  "Comenta que en el trabajo (enfermera en el Hospital General Universitario de Elche) su supervisora, Pilar, le ha cambiado los turnos sin avisar. Expresa ansiedad anticipatoria los lunes.",
  "Menciona a su hermano Pablo, que vive en Valencia, como principal apoyo. Desde la última sesión ha retomado las clases de pilates con su amiga Sofía Navarro.",
  "Tarea para casa: registro de pensamientos automáticos. Próxima cita: 21/11/2024 a las 17:00.",
  "",
  "Psicóloga: Elena Ruiz Campos · Nº colegiada CV-08123",
].join("\n");
fs.writeFileSync("fixtures/psico-nota-sesion.txt", notaTexto);
const psico = new Document({
  creator: "Elena Ruiz Campos",
  sections: [{
    headers: { default: new Header({ children: [new Paragraph("Consulta de Psicología Elena Ruiz · Confidencial")] }) },
    children: notaTexto.split("\n").map((l, i) => new Paragraph({ children: [new TextRun({ text: l, bold: i === 0 })] })),
  }],
});
fs.writeFileSync("fixtures/psico-nota-sesion.docx", await Packer.toBuffer(psico));

// ---------- 3. Excel de operaciones al estilo Circulantis (.xlsx y .csv) ----------
const wb = new ExcelJS.Workbook();
wb.creator = "Administración Circulantis";
const ws = wb.addWorksheet("Operaciones");
ws.columns = [
  { header: "Nº operación", key: "op", width: 14 },
  { header: "Cedente", key: "ced", width: 34 },
  { header: "CIF cedente", key: "cifc", width: 13 },
  { header: "Deudor", key: "deu", width: 34 },
  { header: "CIF deudor", key: "cifd", width: 13 },
  { header: "Nº pagaré", key: "pag", width: 14 },
  { header: "Importe", key: "imp", width: 13 },
  { header: "Vencimiento", key: "ven", width: 13 },
  { header: "IBAN", key: "iban", width: 30 },
  { header: "Contacto", key: "con", width: 22 },
  { header: "Email", key: "mail", width: 30 },
  { header: "Observaciones", key: "obs", width: 60 },
];
const rows = [
  ["OP-2024-0001", "Transportes Hermanos Ibáñez, S.L.", "B12345674", "Distribuciones Levante Fruit, S.A.", "A03123456", "PG-7781234", 12500.5, new Date("2025-01-15"), "ES91 2100 0418 4502 0005 1332", "Rosa Jiménez Prats", "rosa@ibaneztransportes.es", "Llamar a Rosa Jiménez antes del vencimiento; el deudor suele pagar tarde."],
  ["OP-2024-0002", "Reformas Altamira SLU", "B87654321", "Hotel Costa Blanca Playa, S.L.", "B03999888", "PG-7781299", 8300, new Date("2025-02-01"), "ES12 0049 1500 0512 3456 7892", "Manuel Ortiz", "m.ortiz@reformasaltamira.com", `Avalista: D. Manuel Ortiz Gómez, DNI ${D4}.`],
  ["OP-2024-0003", "Talleres Mecánicos Crespo, S.L.", "B54321098", "Ayuntamiento de Petrer", "P0310400F", "PG-7781302", 4120.75, new Date("2025-02-20"), "ES79 2100 0813 6101 2345 6789", "Javier Crespo", "taller@crespo.es", "Pagaré endosado por Javier Crespo. Tel. 966 555 444."],
];
rows.forEach((r) => ws.addRow(r));
ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F3A5F" } };
ws.getColumn("imp").numFmt = '#,##0.00 "€"';
ws.getColumn("ven").numFmt = "dd/mm/yyyy";
ws.addRow({ op: "TOTAL", imp: { formula: "SUM(G2:G4)" } }).font = { bold: true };
ws.views = [{ state: "frozen", ySplit: 1 }];
const ws2 = wb.addWorksheet("Contactos");
ws2.addRow(["Nombre", "Empresa", "Teléfono"]).font = { bold: true };
ws2.addRow(["Rosa Jiménez Prats", "Transportes Hermanos Ibáñez, S.L.", "611 222 333"]);
ws2.addRow(["Manuel Ortiz Gómez", "Reformas Altamira SLU", "622 333 444"]);
await wb.xlsx.writeFile("fixtures/finanzas-operaciones.xlsx");
const csv = [ws.columns.map((c) => c.header).join(";"), ...rows.map((r) => r.map((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : `"${v}"`)).join(";"))].join("\n");
fs.writeFileSync("fixtures/finanzas-operaciones.csv", csv);

// ---------- 4. PDF con texto (versión del escrito legal) ----------
const pdf = new PDFDocument({ size: "A4", margin: 60 });
pdf.pipe(fs.createWriteStream("fixtures/legal-demanda.pdf"));
pdf.fontSize(13).text("AL JUZGADO DE PRIMERA INSTANCIA Nº 3 DE ALICANTE", { align: "center" }).moveDown();
pdf.fontSize(11).text(`Dña. Lucía Fernández Ruiz, Procuradora de los Tribunales, en nombre y representación de D. Jaime García López, mayor de edad, con DNI ${D1} y domicilio en C/ Mayor, nº 15, 3º B, 03001 Alicante, teléfono 612 345 678 y correo jaime.garcia@gmail.com, ante el Juzgado comparezco y DIGO:`).moveDown();
pdf.text(`Que formulo DEMANDA DE JUICIO ORDINARIO contra la mercantil CONSTRUCCIONES PÉREZ MARTÍN, S.L., con CIF B12345674, representada por D. Rafael Pérez Martín, con DNI ${D2}. El Sr. García abonó 45.000 € desde la cuenta ES91 2100 0418 4502 0005 1332.`);
pdf.end();

console.log("Fixtures generados:", fs.readdirSync("fixtures"), { D1, D2, D3, D4 });
