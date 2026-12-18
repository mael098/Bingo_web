import { readSheet } from 'read-excel-file/browser';
import Papa from 'papaparse';
import { cargarColeccion } from './personas';
import { API_BASE_URL } from './api';

export type FilaImportacion = { fila: number; seccion: string; votantes: number };

const texto = (value: unknown) => value == null ? '' : String(value).trim();
const encabezado = (value: unknown) => texto(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function validarFilas(rows: unknown[][]): FilaImportacion[] {
  const resultado: FilaImportacion[] = [];
  const secciones = new Set<string>();
  for (const [index, row] of rows.entries()) {
    if (row.every(value => texto(value) === '')) continue;
    if (resultado.length === 0 && encabezado(row[0]) === 'seccion' && encabezado(row[1]) === 'votantes') continue;
    const seccion = texto(row[0]);
    const cantidad = texto(row[1]);
    const votantes = Number(cantidad);
    if (row.slice(2).some(value => texto(value) !== '')) {
      throw new Error(`Fila ${index + 1}: utiliza solamente dos columnas (sección y votantes).`);
    }
    if (!seccion || !cantidad || !Number.isSafeInteger(votantes) || votantes < 0) {
      throw new Error(`Fila ${index + 1}: indica una sección y un número entero de votantes mayor o igual a cero.`);
    }
    if (secciones.has(seccion)) throw new Error(`Fila ${index + 1}: la sección ${seccion} está repetida en el archivo.`);
    secciones.add(seccion);
    resultado.push({ fila: index + 1, seccion, votantes });
  }
  if (!resultado.length) throw new Error('El archivo no contiene datos para importar.');
  return resultado;
}

export async function leerArchivo(file: File): Promise<FilaImportacion[]> {
  if (/\.xlsx$/i.test(file.name)) return validarFilas(await readSheet(file, 1));
  if (!/\.(csv|cvs)$/i.test(file.name)) throw new Error('Selecciona un archivo Excel (.xlsx) o CSV (.csv).');
  const resultado = Papa.parse<string[]>(await file.text(), { skipEmptyLines: 'greedy' });
  if (resultado.errors.length) throw new Error(`No se pudo leer el CSV: ${resultado.errors[0].message}`);
  return validarFilas(resultado.data);
}

export async function importarSecciones(
  filas: FilaImportacion[], jwt: string,
  progreso: (completadas: number, creadas: number, actualizadas: number) => void,
): Promise<void> {
  const registros = await cargarColeccion('secciones', jwt);
  const existentes = new Map<string, string | number>();
  for (const registro of registros) {
    const campos = registro.attributes && typeof registro.attributes === 'object'
      ? registro.attributes as Record<string, unknown> : registro;
    const seccion = texto(campos.seccion);
    const id = registro.documentId ?? registro.id;
    if (!seccion) continue;
    if (typeof id !== 'string' && typeof id !== 'number') throw new Error(`La sección ${seccion} no tiene un identificador válido.`);
    if (existentes.has(seccion)) throw new Error(`La sección ${seccion} está duplicada en la base de datos. Corrígela antes de importar.`);
    existentes.set(seccion, id);
  }
  let creadas = 0;
  let actualizadas = 0;
  for (const fila of filas) {
    const id = existentes.get(fila.seccion);
    const existe = id !== undefined;
    let response: Response;
    try {
      response = await fetch(`${API_BASE_URL}/api/secciones${existe ? `/${encodeURIComponent(String(id))}` : ''}`, {
        method: existe ? 'PUT' : 'POST',
        headers: { Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: { seccion: fila.seccion, votantes: fila.votantes } }),
      });
    } catch {
      throw new Error(`Fila ${fila.fila}, sección ${fila.seccion}: no se pudo conectar al servidor. Revisa el resultado antes de reintentar.`);
    }
    if (!response.ok) throw new Error(`Fila ${fila.fila}, sección ${fila.seccion}: no se pudo ${existe ? 'actualizar' : 'crear'} (HTTP ${response.status}).`);
    if (existe) actualizadas++; else creadas++;
    progreso(creadas + actualizadas, creadas, actualizadas);
  }
}
