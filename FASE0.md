# Anonymo · Resultados de la fase 0

Fecha: 30/11/2026. Todas las pruebas usan **datos inventados** (`fase0/fixtures/`).

## Resumen
| Pregunta | Respuesta |
|---|---|
| ¿Usamos `openredaction` para los patrones? | **No.** Falla con tildes y genera muchos falsos positivos. Escribimos nuestros propios detectores. |
| ¿Se puede anonimizar un Word sin romperlo? | **Sí.** Se conserva el formato, incluidos el control de cambios, los comentarios y las notas al pie, sin fugas. |
| ¿Y un Excel? | **Sí.** Estilos, formatos, fórmulas y hojas intactos, sin fugas. |
| ¿PDF con texto? | **Sí.** pdf.js extrae bien el texto, aunque hay nombres partidos en dos líneas (el motor ya lo tiene en cuenta). |
| ¿IA local viable en el navegador? | **Sí.** `bert-base-multilingual-cased-ner-hrl`: 178 MB, encontró todos los nombres de la nota de psicología y funciona en el navegador. |

## 1. Documentos de prueba (`fase0/gen-fixtures.mjs`)
- `legal-demanda.docx` / `.pdf`: escrito legal con:
  - Nombre partido entre dos fragmentos con formato distinto.
  - Encabezado, pie, nota al pie, comentario y control de cambios (inserción y borrado).
  - Tabla, DNI, NIE, CIF, IBAN, teléfonos, emails, direcciones, expediente y matrícula.
- `psico-nota-sesion.docx` / `.txt`: nota de sesión con:
  - Nombres de pila sueltos (madre, pareja, supervisora, hermano, amiga).
  - Número de historia clínica, tarjeta sanitaria, número de afiliación, fecha de nacimiento, centros y localidades.
- `finanzas-operaciones.xlsx` / `.csv`: operaciones al estilo de Circulantis, con:
  - Cedentes, deudores, CIF, IBAN, contactos y observaciones en texto libre.
  - Estilos, formatos de moneda y fecha, fórmula `SUM`, panel inmovilizado y dos hojas.

## 2. `openredaction` → descartada (`fase0/test-openredaction.mjs`)
- Corta los nombres en la primera letra con tilde: «D. Jaime Garc», «Laura Mart», «Avda. de la Estaci».
- **No detectó ningún DNI, NIE ni CIF.** Tiene un patrón de DNI, pero no viene activado por defecto.
- Falsos positivos propios de EE. UU. y Reino Unido:
  - `INSTAGRAM_USERNAME: ALICANTE` y `ZIP_CODE_US: 03001`.
  - `CUSIP: B87654321` (que en realidad es un CIF).
  - `CREDIT_CARD` sobre un trozo de IBAN.
  - Frases enteras marcadas como nombre («Que formulo DEMANDA DE»).
- El paquete trae dependencias de servidor (Express, auditoría, multiinquilino): demasiado para una web estática.
- **Decisión:** escribir nuestros propios detectores de patrones españoles, con límites de palabra Unicode y validación de la letra o el dígito de control. Del código de openredaction (MIT) solo tomaremos alguna validación como referencia.

## 3. Word y Excel (`fase0/proto-office.mjs` y `fase0/verify-office.mjs`)
**Técnica:** abrir el `.docx` o `.xlsx` como ZIP (JSZip) y sustituir el texto directamente en el XML, párrafo a párrafo, aunque un nombre esté repartido entre varios fragmentos con formato distinto. No se reconstruye el documento, así que todo lo demás queda tal cual.

**En Word se trata:**
- El cuerpo, el encabezado, el pie, las notas al pie y finales, y los comentarios.
- El texto insertado y el **borrado** del control de cambios. El texto borrado también tenía datos y se habrían escapado.
- **Metadatos:** autor, «modificado por» y título del documento, y el autor de los comentarios y de los cambios.

**En Excel se trata:**
- Los textos compartidos, los textos dentro de cada celda y los comentarios.

**Identificador de sesión:** se guarda en las propiedades personalizadas del archivo (`docProps/custom.xml`) y se vuelve a leer sin problemas en `.docx` y `.xlsx`.

**Resultados:**
- **Ningún dato sensible queda en ninguna parte del ZIP** (se buscaron 24 valores en Word y 17 en Excel) y todo el XML es válido.
- Vista previa en el navegador (`fase0/preview.html`): título, negrita, tabla, comentario, control de cambios y nota al pie se ven igual que en el original.
- Excel: fuente, relleno, formato de moneda y fecha, fórmula, anchos de columna, panel inmovilizado y hojas, **idénticos** antes y después, y también tras restaurar.
- Pendiente: no hay Word ni LibreOffice en este equipo, así que no se ha probado abrir los archivos en Word de verdad. Conviene hacerlo antes de la primera versión pública.

**Aprendizajes para el diseño:**
1. **Variantes de una misma persona:** «García», «GARCÍA LÓPEZ» y «Jaime García López» comparten `[PERSONA_1]`, así que al restaurar se usa la forma completa («El Sr. Jaime García López»). Era la única diferencia en la vuelta atrás. Solución para la versión 1: en la tabla, cada dato tiene un **«Restaurar como»** editable, con la forma completa por defecto.
2. Cuando un nombre está repartido entre dos fragmentos con formato distinto, la etiqueta toma el formato del primero. Por ejemplo, se pierde la cursiva de la segunda mitad. Es aceptable.
3. **SheetJS no hace falta para escribir:** tocar el XML conserva todo el formato, y la versión gratuita de SheetJS pierde estilos al guardar. Como mucho la usaremos para leer CSV.

## 4. PDF (`fase0/test-pdf.mjs`)
- pdf.js extrae bien el texto.
- Los saltos de línea parten nombres («D.⏎Jaime García López», «CONSTRUCCIONES⏎PÉREZ MARTÍN»). El buscador ya admite cualquier espacio o salto entre palabras, así que no es un problema.

## 5. IA local (`fase0/test-ner.mjs` y `fase0/ner-browser.html`)
| Modelo | Peso | Licencia | Resultado con los documentos de prueba |
|---|---|---|---|
| OpenMed PII Spanish LiteClinical 66M (int8) | 134 MB | Apache 2.0 | **Malo**: no detectó a «Laura», a «Javier» ni a «Pablo», y devuelve trozos con confianza baja. Su F1 de 0,89 es sobre datos sintéticos. |
| **Davlan / Xenova `bert-base-multilingual-cased-ner-hrl`** (q8) | **178 MB** | AFL-3.0 (permisiva) | **Muy bueno en nombres**: 9 de 9 en la nota de psicología, incluidos los nombres de pila sueltos, con confianza de 1,00. Lugares y centros bien. En el escrito legal, todos los nombres, pero ruido en ORG con texto en mayúsculas. |
| EU PII multilang (xlm-roberta, q8) | 279 MB | Apache 2.0 | **El más completo**: nombres, identificadores, fecha de nacimiento, cargos y organizaciones. Pesa más, y hay que reconstruir bien el texto de las entidades (en la prueba quedó troceado por cómo junté los tokens, no por el modelo). |

**En el navegador** (transformers.js 4.3.2, modelo multilingüe):
- Carga en 6,1 s con buena conexión; luego queda en caché.
- La nota de psicología (unos 1.000 caracteres) se analiza en 1,5–1,9 s con WASM. WebGPU fue más lento en esta prueba (3,8 s).
- Estimación: unos 2 s por página con WASM, es decir, entre 30 y 60 s para un documento de 20 páginas si se analiza párrafo a párrafo. Hay que procesar el texto en bloques más grandes y en segundo plano (Web Worker), con una barra de progreso.

**Decisión propuesta:**
- **Patrones** (nuestros): todo lo que tiene formato fijo (DNI/NIE/CIF, IBAN, teléfono, email, NSS, matrícula, expedientes…). Son exactos y gratuitos.
- **IA local con el modelo multilingüe (178 MB)**: nombres, organizaciones y lugares, que es justo lo que fallaba con reglas en psicología.
  - **Activada por defecto en el perfil Salud**, con aviso previo de la descarga.
  - Opcional en los demás perfiles.
- El modelo EU PII queda como alternativa «completa» por si la versión 1 se queda corta.
- **Instalación propia:** el modelo se puede servir desde el mismo servidor (la carpeta `models/` junto a la app), así la app no depende de Hugging Face. Para eso hay que mantener la nota de licencia AFL-3.0.

## 6. Cambios en el plan
- Fuera `openredaction` y SheetJS para escribir. Dentro JSZip y XML directo para Word y Excel.
- **IA local en la versión 1** (no en la 1.1), con el modelo multilingüe y en un Web Worker.
- **La limpieza de metadatos pasa a la versión 1**: costaba muy poco y sin ella se escapaban datos.
- Nueva columna **«Restaurar como»** en la tabla.

## 7. Cómo repetir las pruebas
```bash
cd fase0
npm install
node gen-fixtures.mjs        # documentos de prueba
node test-openredaction.mjs  # openredaction con datos españoles
node proto-office.mjs        # anonimizar y restaurar Word y Excel
node verify-office.mjs       # fugas, XML válido y formato
node test-pdf.mjs            # extracción de PDF
node test-ner.mjs Xenova/bert-base-multilingual-cased-ner-hrl remote   # IA local
```
