import { API_BASE_URL } from './api';

export type SeccionCount = { seccion: string; cantidad: number };

type Persona = Record<string, unknown>;

function sectionLabel(value: unknown): string | undefined {
  if (typeof value === 'string') return value.trim() || undefined;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return undefined;
}

export function agruparPorSeccion(personas: Persona[]): SeccionCount[] {
  const counts = new Map<string, number>();
  for (const persona of personas) {
    // Strapi v4 envuelve los campos en attributes; v5 los devuelve directamente.
    const fields = persona.attributes && typeof persona.attributes === 'object'
      ? persona.attributes as Persona : persona;
    const seccion = sectionLabel(fields.seccion) ?? sectionLabel(fields['sección']) ??
      sectionLabel(fields.seccional) ?? 'Sin sección';
    counts.set(seccion, (counts.get(seccion) ?? 0) + 1);
  }
  return Array.from(counts, ([seccion, cantidad]) => ({ seccion, cantidad }))
    .sort((a, b) => a.seccion.localeCompare(b.seccion, 'es', { numeric: true }));
}

export function cargarPersonas(jwt: string, signal?: AbortSignal): Promise<Persona[]> {
  return cargarColeccion('personas', jwt, signal);
}

// Recorre todas las páginas que entrega Strapi para la colección indicada.
export async function cargarColeccion(coleccion: string, jwt: string, signal?: AbortSignal, populate?: string): Promise<Persona[]> {
  const personas: Persona[] = [];
  let page = 1;
  while (true) {
    const params = new URLSearchParams({
      'pagination[page]': String(page),
      'pagination[pageSize]': '100',
      'sort[0]': 'id:asc',
    });
    if (populate) params.set('populate', populate);
    const response = await fetch(`${API_BASE_URL}/api/${coleccion}?${params}`, {
      headers: { Authorization: `Bearer ${jwt}` },
      signal,
    });
    if (!response.ok) throw new Error(`No se pudieron cargar los registros de ${coleccion} (HTTP ${response.status}).`);
    const result = await response.json();
    if (result.error || !Array.isArray(result.data)) {
      throw new Error(`La respuesta de ${coleccion} no contiene una lista válida.`);
    }
    const pagination = result.meta?.pagination;
    if (pagination?.page !== undefined && pagination.page !== page) {
      throw new Error('El servidor devolvió una página distinta de la solicitada.');
    }
    personas.push(...result.data);
    const pageCount = pagination?.pageCount;
    const total = pagination?.total;
    const hasPageCount = Number.isInteger(pageCount) && pageCount >= 0;
    const hasTotal = Number.isInteger(total) && total >= 0;
    if ((hasPageCount && page >= pageCount) || (hasTotal && personas.length >= total)) break;
    if (result.data.length === 0) {
      if ((hasPageCount && page < pageCount) || (hasTotal && personas.length < total)) {
        throw new Error(`La carga de ${coleccion} quedó incompleta. Intenta nuevamente.`);
      }
      break;
    }
    // Sin metadatos, continuar hasta una página vacía; no asumir el límite del servidor.
    page += 1;
  }
  return personas;
}
