# Anonymo

**Usa la IA con documentos confidenciales sin que tus datos salgan de tu ordenador.**

Anonymo cambia los datos personales de un documento por etiquetas (`[PERSONA_1]`, `[DNI_PERSONA_1]`, `[EMAIL_PERSONA_1]`…), guarda la tabla de correspondencias en tu navegador y, cuando la IA te devuelve su respuesta, vuelve a poner los datos reales.

```
Documento original ──▶ Anonymo ──▶ Documento con etiquetas ──▶ ChatGPT / Claude / … ──▶ Respuesta ──▶ Anonymo ──▶ Respuesta con los datos reales
D. Jaime García López        D. [PERSONA_1]                                         [PERSONA_1] debe…        D. Jaime García López debe…
DNI 12345678Z                DNI [DNI_PERSONA_1]
```

Sirve para despachos, clínicas y consultas de psicología, gestorías, departamentos financieros… cualquiera que trabaje con datos de terceros.

## Privacidad

- **Todo ocurre en el navegador.** No hay servidor, base de datos ni cuentas. Los documentos no se suben a ningún sitio.
- **Se puede comprobar:** la página incluye una política de seguridad (CSP) que solo permite conexiones a su propio servidor y, si activas la IA local, a Hugging Face para descargar el modelo (o a ningún sitio, si lo sirves tú, ver más abajo).
- Las tablas de correspondencias se guardan en el almacenamiento del navegador (IndexedDB) y se pueden exportar **cifradas con contraseña** (AES-GCM 256, PBKDF2 con 250.000 iteraciones).
- Al generar un Word o Excel anonimizado se limpian también los **metadatos**: autor, empresa, título, autores de comentarios y del control de cambios.

> Ninguna detección automática es perfecta. Revisa siempre la tabla antes de compartir un documento.

## Qué hace

| | |
|---|---|
| **Formatos** | Word (`.docx`), Excel (`.xlsx`), PDF (también escaneados, ver OCR), CSV, TXT y Markdown. Word y Excel se devuelven **con su formato intacto** (negritas, tablas, encabezados, notas, comentarios, fórmulas, estilos). Los PDF se devuelven como texto. |
| **Perfiles** | General, Legal, Salud y Finanzas, cada uno con los tipos de dato que suele necesitar. Se pueden ajustar. |
| **Detección** | DNI/NIF y NIE (con letra de control), CIF, IBAN y cuentas, tarjetas (Luhn), nº de la Seguridad Social, tarjeta sanitaria, historia clínica, pasaporte, teléfonos, emails, direcciones, matrículas, expedientes judiciales, nº de colegiado, referencias de facturas y pagarés, fechas de nacimiento, personas y organizaciones. |
| **IA local (opcional)** | Un modelo de reconocimiento de nombres ([`bert-base-multilingual-cased-ner-hrl`](https://huggingface.co/Xenova/bert-base-multilingual-cased-ner-hrl), unos 178 MB) que se ejecuta **dentro del navegador** y encuentra nombres sueltos («su madre, Carmen»), organizaciones y lugares. Activado por defecto en el perfil Salud. |
| **OCR de PDF escaneados** | Las páginas de un PDF que solo tienen imágenes se leen con [tesseract.js](https://github.com/naptha/tesseract.js) (español) **dentro del navegador**. El motor y el idioma (unos 6 MB) se sirven desde la propia app, en `/ocr/`, sin depender de un CDN. Los PDF mixtos solo pasan por OCR en las páginas sin texto. |
| **Excel y CSV** | Si una columna tiene una cabecera reconocible («Nombre», «CIF», «Deudor», «Email»…), se anonimizan todas sus celdas. |
| **Coherencia** | Cada persona recibe una sola etiqueta aunque aparezca como «Jaime García López», «Sr. García» o «GARCÍA LÓPEZ». Los datos se ligan a su titular: `[DNI_PERSONA_1]`, `[TELEFONO_PERSONA_1]`. |
| **Restauración tolerante** | Entiende `[PERSONA_1]`, `PERSONA_1`, `Persona 1`… y avisa si la IA inventa etiquetas que no existen. Los Word y Excel anonimizados llevan dentro un identificador, así que al restaurar se reconoce la tabla automáticamente. |
| **Listas propias** | «Anonimizar siempre» (p. ej. tu lista de pacientes o clientes, importable desde CSV) y «No anonimizar nunca» (el nombre de tu propia empresa, falsos positivos). |

En la carpeta [`ejemplos/`](ejemplos) hay documentos con datos inventados para probarlo.

## Instalación

Anonymo es una web estática: `npm run build` genera la carpeta `dist/`, que sirve cualquier servidor web. Elige la opción que te resulte más cómoda.

### 1. Vercel o Netlify (un clic)

Sube el código a tu GitHub y crea un proyecto nuevo en [Vercel](https://vercel.com/new) o [Netlify](https://app.netlify.com/start) a partir de ese repositorio. No hace falta configurar nada: los dos detectan Vite (comando `npm run build`, carpeta `dist`). Los archivos `vercel.json` y `netlify.toml` añaden cabeceras de seguridad.

### 2. Docker

```bash
docker build -t anonymo .
docker run -d -p 8080:80 anonymo
```

Abre `http://localhost:8080`. Para que el contenedor sirva también el modelo de IA y no dependa de Hugging Face:

```bash
docker build --build-arg SELF_HOST_MODEL=true -t anonymo .
```

### 3. Tu propio servidor (nginx, Apache, hosting compartido…)

```bash
npm ci
npm run build
```

Copia el contenido de `dist/` a la carpeta pública de tu servidor. Tienes una configuración de ejemplo para nginx en [`nginx.conf`](nginx.conf). Asegúrate de que los `.wasm` se sirven como `application/wasm`.

### 4. En tu ordenador

```bash
npm ci
npm run build
npm run preview
```

Y abre `http://localhost:4173`.

## Configuración

Todas las opciones son variables de entorno de compilación (copia [`.env.example`](.env.example) como `.env.local`):

| Variable | Para qué sirve |
|---|---|
| `VITE_AUTHOR_NAME`, `VITE_AUTHOR_URL`, `VITE_AUTHOR_CTA` | Autoría y enlace que aparecen en el pie. Vacío = no se muestra. |
| `VITE_REPO_URL` | Enlace al código fuente en el pie. |
| `VITE_MODEL_HOST` | De dónde se descarga el modelo de IA. Por defecto, Hugging Face. Usa `/models/` para servirlo tú (ver abajo). |
| `VITE_MODEL_ID` | Otro modelo compatible con transformers.js (clasificación de tokens con etiquetas PER/ORG/LOC). |
| `VITE_BASE` | Ruta base si la app no está en la raíz del dominio, p. ej. `/anonymo/`. |

### Servir el modelo de IA desde tu servidor

```bash
npm run download-model                 # descarga el modelo a public/models/
VITE_MODEL_HOST=/models/ npm run build
```

Así la app no se conecta a ningún servidor externo, y la política de seguridad lo bloquea todo salvo el propio dominio.

## Desarrollo

```bash
npm install
npm run dev
```

Estructura:

```
src/
  core/        motor sin interfaz: patrones, reglas, entidades, sustitución y restauración, cifrado
  formats/     lectura y escritura de Word, Excel, CSV, PDF y texto
  ai/          IA local en un Web Worker (transformers.js)
  store/       estado global con zustand (ajustes, historial, anonimizar, restaurar)
  components/  interfaz (shadcn/ui)
```

`src/core` no depende de React, así que se puede reutilizar en otras aplicaciones.

## Limitaciones

- **PDF escaneados:** el OCR puede confundir letras. En DNI, NIE y emails se corrigen las confusiones típicas (una «Z» leída como «7», la «@» leída como «(D» o «©»): un DNI o NIE solo se da por bueno si la letra de control cuadra, y al restaurar se pone la forma corregida. En nombres y otros datos no hay forma de comprobarlo: revisa el texto original y añade a mano lo que falte. Tarda unos segundos por página.
- **Variantes de un nombre:** «García», «Sr. García» y «Jaime García López» comparten etiqueta y al restaurar se usa la forma completa. Se puede cambiar en la columna «Restaurar como».
- **Reidentificación por contexto:** quitar el nombre no siempre basta («la única notaria de un pueblo de 300 habitantes»). Revisa el contenido, sobre todo en datos de salud.

## Licencia

[MIT](LICENSE). Componentes de terceros: el modelo `bert-base-multilingual-cased-ner-hrl` (Davlan, licencia AFL-3.0), transformers.js y ONNX Runtime (Apache 2.0 / MIT), pdf.js (Apache 2.0), tesseract.js y los datos de idioma de Tesseract (Apache 2.0), JSZip (MIT), shadcn/ui (MIT).
