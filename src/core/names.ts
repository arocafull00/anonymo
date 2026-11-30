/** Listas de apoyo para detectar nombres de persona. */
import { norm } from './text'

/** Nombres de pila frecuentes en España (INE), en forma normalizada (sin tildes, en minúscula). */
const FIRST_NAMES_RAW = `
antonio jose manuel francisco david juan javier jesus daniel carlos miguel alejandro rafael pedro pablo angel sergio fernando jorge luis alberto alvaro adrian diego juan carlos raul ivan ruben enrique oscar ramon andres vicente joaquin santiago victor mario eduardo roberto marcos jaime ignacio alfonso jordi hugo ricardo salvador guillermo gabriel emilio julio marc martin julian tomas agustin nicolas samuel gonzalo ismael cristian felix joan mariano lorenzo hector domingo sebastian alfredo cesar felipe rodrigo gregorio aitor jaume xavier albert lucas mateo leo izan unai iker asier gorka mikel xabier alex nil pau arnau oriol pol biel gerard ernesto benito marcelino valentin bruno dario eric aaron saul borja cristobal fermin teodoro urbano damian esteban gustavo arturo baltasar gaspar marcial fidel
maria carmen ana isabel laura cristina marta dolores lucia pilar elena sara paula raquel rosa manuela mercedes rocio antonia beatriz teresa silvia julia irene patricia alba andrea encarnacion montserrat monica rosario sandra nuria yolanda alicia sonia marina angeles margarita inmaculada carla susana claudia esther sofia natalia eva noelia veronica amparo nerea angela victoria concepcion josefa francisca miriam ines olga lorena celia gloria consuelo clara emilia aurora alejandra lidia ainhoa ana maria maria jose maria carmen maria dolores mar luisa rebeca nieves begoña esperanza soledad leticia jessica tamara catalina adriana valeria daniela martina lola vega carlota alma emma chloe aitana noa valentina abril jimena blanca elisa estela gema virginia fatima judith ruth lourdes asuncion remedios trinidad milagros purificacion ascension felisa eugenia ramona juana manuela vanesa maite itziar arantxa iratxe leire uxue nekane montse nuria merce nuria anna laia mireia nuria neus nerea xenia iria uxia sabela antia
`

export const FIRST_NAMES = new Set(
  FIRST_NAMES_RAW.split(/\s+/)
    .map((s) => s.trim())
    .filter(Boolean),
)

/** Lista para construir la expresión regular (con tildes y en las dos grafías habituales). */
export const FIRST_NAMES_DISPLAY = `
Antonio José Jose Manuel Francisco David Juan Javier Jesús Jesus Daniel Carlos Miguel Alejandro Rafael Pedro Pablo Ángel Angel Sergio Fernando Jorge Luis Alberto Álvaro Alvaro Adrián Adrian Diego Raúl Raul Iván Ivan Rubén Ruben Enrique Óscar Oscar Ramón Ramon Andrés Andres Vicente Joaquín Joaquin Santiago Víctor Victor Mario Eduardo Roberto Marcos Jaime Ignacio Alfonso Jordi Hugo Ricardo Salvador Guillermo Gabriel Emilio Julio Marc Martín Julián Tomás Agustín Nicolás Samuel Gonzalo Ismael Cristian Félix Joan Mariano Lorenzo Héctor Domingo Sebastián Alfredo César Felipe Rodrigo Gregorio Aitor Jaume Xavier Albert Lucas Mateo Izan Unai Iker Asier Gorka Mikel Xabier Álex Alex Arnau Oriol Gerard Ernesto Benito Marcelino Valentín Bruno Darío Aarón Saúl Borja Cristóbal Fermín Teodoro Damián Esteban Gustavo Arturo Fidel
María Maria Carmen Ana Isabel Laura Cristina Marta Dolores Lucía Lucia Pilar Elena Sara Paula Raquel Rosa Manuela Mercedes Rocío Rocio Antonia Beatriz Teresa Silvia Julia Irene Patricia Alba Andrea Encarnación Montserrat Mónica Monica Rosario Sandra Nuria Yolanda Alicia Sonia Marina Ángeles Margarita Inmaculada Carla Susana Claudia Esther Sofía Sofia Natalia Eva Noelia Verónica Amparo Nerea Ángela Angela Victoria Concepción Josefa Francisca Miriam Inés Olga Lorena Celia Gloria Consuelo Clara Emilia Aurora Alejandra Lidia Ainhoa Luisa Rebeca Nieves Begoña Esperanza Soledad Leticia Jessica Tamara Catalina Adriana Valeria Daniela Martina Lola Carlota Aitana Valentina Jimena Blanca Elisa Estela Gema Virginia Fátima Judith Ruth Lourdes Asunción Remedios Trinidad Milagros Eugenia Juana Vanesa Maite Itziar Arantxa Leire Montse Laia Mireia Neus Iria Uxía
`
  .split(/\s+/)
  .filter(Boolean)

/** Palabras que empiezan en mayúscula pero no son nombres (se descartan al principio o al final de un nombre). */
const STOP_RAW = `
el la los las lo un una unos unas en con de del al que por para y o u e se su sus mi mis tu este esta estos estas ese esa dicho dicha dichos segun sin sobre tras ante bajo desde hasta entre como cuando donde si no ni pero ya hoy ayer manana
primero segundo tercero cuarto quinto sexto septimo octavo noveno decimo unico otrosi digo suplico fundamentos hechos derecho
juzgado juzgados tribunal tribunales audiencia sala seccion ley leyes real decreto codigo civil penal articulo art clausula anexo total nota fecha hora
paciente cliente demandante demandado demandada actor actora parte partes sr sra srta don dona dr dra d dna excmo excma ilmo ilma
juez jueza magistrado magistrada presidente presidenta letrado letrada secretario secretaria fiscal notario notaria registrador registradora abogado abogada procurador procuradora director directora alcalde alcaldesa consejero consejera ministro ministra gerente administrador administradora doctor doctora psicologo psicologa terapeuta medico medica enfermero enfermera
lunes martes miercoles jueves viernes sabado domingo enero febrero marzo junio agosto septiembre octubre noviembre diciembre
demanda juicio ordinario verbal contra mercantil entidad sociedad empresa compania asunto ref referencia expediente procedimiento autos recurso sentencia auto
dni nif nie cif iban nss email correo telefono tel movil direccion domicilio calle avenida plaza cp
contrato escritura poder acta informe sesion consulta historia clinica tratamiento diagnostico
gracias saludos atentamente estimado estimada querido querida hola buenos buenas dias tardes noches
espana espanol espanola europa
`

export const STOPWORDS = new Set(STOP_RAW.split(/\s+/).filter(Boolean))

export const isStopword = (w: string) => STOPWORDS.has(norm(w).replace(/\.$/, ''))

/** Conectores habituales dentro de un nombre compuesto o apellido. */
export const NAME_CONNECTORS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'i', 'e', 'van', 'von', 'da', 'dos', 'das', 'di'])

/** Tratamientos que pueden preceder a un nombre (se quitan del nombre detectado). */
export const TITLES_RE =
  /^(?:(?:D\.ª|Dª|Dña\.?|DÑA\.?|D\.|Don|DON|Doña|DOÑA|Sr\.|SR\.|Sra\.|SRA\.|Srta\.|Señor|Señora|SEÑOR|SEÑORA|señor|señora|don|doña|Dr\.|Dra\.|DR\.|DRA\.|Doctor|Doctora|Excm[oa]\.?|Ilm[oa]\.?|Lcd[oa]\.?|Ld[oa]\.?)\s+)+/u
