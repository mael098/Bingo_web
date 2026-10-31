import { mapearPersonas } from './personasTabla';
import type { PersonaApiItem } from './personasTabla';

export type CapturaFila = {
  key: string;
  nombre: string;
  cantidad?: number;
  id?: string;
  telefono?: string;
  tipoafiliacion?: string;
  municipio?: string;
  padreKey?: string;
  seccional?: string;
  children?: CapturaFila[];
};

function objeto(value: unknown): PersonaApiItem {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as PersonaApiItem : {};
}
function texto(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}
function campos(item: PersonaApiItem): PersonaApiItem {
  return item.attributes ? objeto(item.attributes) : item;
}
function nombre(item: PersonaApiItem): string {
  const fields = campos(item);
  return [fields.nombre, fields.paterno, fields.materno].map(texto).filter(Boolean).join(' ');
}

export function agruparCapturas(items: PersonaApiItem[]): CapturaFila[] {
  const porId = new Map<string, PersonaApiItem>();
  for (const item of items) {
    for (const id of [item.id, item.documentId, campos(item).documentId]) {
      if (texto(id)) porId.set(texto(id), item);
    }
  }
  const seccionales = new Map<string, CapturaFila>();
  const padres = new Map<string, CapturaFila>();
  items.forEach((item, index) => {
    const fields = campos(item);
    const seccional = texto(fields.seccional) || 'Sin seccional';
    let seccion = seccionales.get(seccional);
    if (!seccion) {
      seccion = { key: JSON.stringify(['seccional', seccional]), nombre: seccional, cantidad: 0, children: [] };
      seccionales.set(seccional, seccion);
    }
    const relacion = objeto(fields.padre);
    const valorPadre = 'data' in relacion ? relacion.data : fields.padre;
    const padre = objeto(valorPadre);
    const padreId = texto(padre.documentId ?? campos(padre).documentId ?? padre.id) || texto(valorPadre);
    const referencia = porId.get(padreId);
    const padreNombre = nombre(padre) || (referencia ? nombre(referencia) : '');
    const padreKey = JSON.stringify(['padre', seccional, padreId || padreNombre || null]);
    let grupoPadre = padres.get(padreKey);
    if (!grupoPadre) {
      grupoPadre = { key: padreKey, padreKey: JSON.stringify(['padre', padreId || padreNombre || null]), nombre: padreNombre || (padreId ? `Padre ${padreId}` : 'Sin padre'), cantidad: 0, children: [] };
      padres.set(padreKey, grupoPadre);
      seccion.children!.push(grupoPadre);
    }
    const fila = mapearPersonas([item])[0];
    grupoPadre.children!.push({
      key: JSON.stringify(['hijo', seccional, padreKey, fila.key, index]),
      nombre: nombre(item) || 'Nombre no registrado',
      id: fila.id, telefono: fila.telefono, tipoafiliacion: fila.tipoafiliacion, municipio: fila.municipio, seccional,
    });
    grupoPadre.cantidad! += 1;
    seccion.cantidad! += 1;
  });
  const comparar = (a: CapturaFila, b: CapturaFila) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true });
  const resultado = [...seccionales.values()].sort(comparar);
  for (const seccion of resultado) {
    seccion.children!.sort(comparar);
    for (const padre of seccion.children!) padre.children!.sort(comparar);
  }
  return resultado;
}

// Une al mismo padre aunque sus hijos pertenezcan a distintos seccionales.
export function padresDelArbol(seccionales: CapturaFila[]): CapturaFila[] {
  const padres = new Map<string, CapturaFila>();
  for (const seccional of seccionales) {
    for (const padre of seccional.children ?? []) {
      const key = padre.padreKey ?? padre.key;
      const actual = padres.get(key);
      if (actual) {
        actual.children!.push(...(padre.children ?? []));
        actual.cantidad = actual.children!.length;
      } else {
        padres.set(key, { ...padre, key, children: [...(padre.children ?? [])] });
      }
    }
  }
  return [...padres.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));
}
