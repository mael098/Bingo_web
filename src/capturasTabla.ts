import { mapearPersonas } from './personasTabla';
import type { PersonaApiItem } from './personasTabla';

export type CapturaFila = {
  key: string;
  nombre: string;
  tipo?: 'seccional' | 'padre' | 'hijo';
  cantidad?: number;
  id?: string;
  telefono?: string;
  tipoafiliacion?: string;
  municipio?: string;
  padreKey?: string;
  padreNombre?: string;
  seccional?: string;
  children?: CapturaFila[];
};

export type RegistroCapturaExport = {
  seccional: string;
  padre: string;
  nombre: string;
  id: string;
  telefono: string;
  tipoafiliacion: string;
  municipio: string;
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

const compararFilas = (a: CapturaFila, b: CapturaFila) =>
  a.nombre.localeCompare(b.nombre, 'es', { numeric: true });

export function agruparCapturas(items: PersonaApiItem[]): CapturaFila[] {
  const porId = new Map<string, PersonaApiItem>();
  for (const item of items) {
    for (const id of [item.id, item.documentId, campos(item).documentId]) {
      const idTexto = texto(id);
      if (idTexto) porId.set(idTexto, item);
    }
  }
  const seccionales = new Map<string, CapturaFila>();
  const padres = new Map<string, CapturaFila>();
  items.forEach((item, index) => {
    const fields = campos(item);
    const seccional =
      texto(fields.seccional) ||
      texto(fields.seccion) ||
      texto(fields['sección']) ||
      'Sin seccional';
    let seccion = seccionales.get(seccional);
    if (!seccion) {
      seccion = {
        key: JSON.stringify(['seccional', seccional]),
        tipo: 'seccional',
        nombre: seccional,
        seccional,
        cantidad: 0,
        children: [],
      };
      seccionales.set(seccional, seccion);
    }
    const relacion = objeto(fields.padre);
    const valorPadre = 'data' in relacion ? relacion.data : fields.padre;
    const padre = objeto(valorPadre);
    const padreId = texto(padre.documentId ?? campos(padre).documentId ?? padre.id) || texto(valorPadre);
    const referencia = porId.get(padreId);
    const padreNombre = nombre(padre) || (referencia ? nombre(referencia) : '');
    const etiquetaPadre = padreNombre || (padreId ? `Padre ${padreId}` : 'Sin padre');
    const padreKey = JSON.stringify(['padre', seccional, padreId || padreNombre || null]);
    let grupoPadre = padres.get(padreKey);
    if (!grupoPadre) {
      grupoPadre = {
        key: padreKey,
        tipo: 'padre',
        padreKey: JSON.stringify(['padre', padreId || padreNombre || null]),
        nombre: etiquetaPadre,
        padreNombre: etiquetaPadre,
        seccional,
        cantidad: 0,
        children: [],
      };
      padres.set(padreKey, grupoPadre);
      seccion.children!.push(grupoPadre);
    }
    const fila = mapearPersonas([item])[0];
    grupoPadre.children!.push({
      key: JSON.stringify(['hijo', seccional, padreKey, fila.key, index]),
      tipo: 'hijo',
      nombre: nombre(item) || 'Nombre no registrado',
      id: fila.id,
      telefono: fila.telefono,
      tipoafiliacion: fila.tipoafiliacion,
      municipio: fila.municipio,
      seccional,
      padreNombre: grupoPadre.nombre,
    });
    grupoPadre.cantidad = (grupoPadre.cantidad ?? 0) + 1;
    seccion.cantidad = (seccion.cantidad ?? 0) + 1;
  });

  const resultado = [...seccionales.values()].sort(compararFilas);
  for (const seccion of resultado) {
    seccion.children!.sort(compararFilas);
    for (const padre of seccion.children!) {
      padre.children!.sort(compararFilas);
    }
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
        const hijos = [...(padre.children ?? [])];
        padres.set(key, { ...padre, key, cantidad: hijos.length, children: hijos });
      }
    }
  }
  const resultado = [...padres.values()].sort(compararFilas);
  for (const padre of resultado) {
    padre.children?.sort(compararFilas);
  }
  return resultado;
}

// Extrae todos los hijos finales pertenecientes a un grupo (seccional o padre) para exportación.
export function recolectarHijosGrupo(grupo: CapturaFila): RegistroCapturaExport[] {
  const registros: RegistroCapturaExport[] = [];
  const recorrer = (nodo: CapturaFila, seccionalActual: string, padreActual: string) => {
    if (nodo.children && nodo.children.length > 0) {
      const nextSeccional = nodo.tipo === 'seccional' ? nodo.nombre : (nodo.seccional || seccionalActual);
      const nextPadre = nodo.tipo === 'padre' ? nodo.nombre : (nodo.padreNombre || padreActual);
      for (const hijo of nodo.children) {
        recorrer(hijo, nextSeccional, nextPadre);
      }
      return;
    }
    registros.push({
      seccional: nodo.seccional || seccionalActual || 'Sin seccional',
      padre: nodo.padreNombre || padreActual || 'Sin padre',
      nombre: nodo.nombre || 'Nombre no registrado',
      id: nodo.id || '',
      telefono: nodo.telefono || '',
      tipoafiliacion: nodo.tipoafiliacion || '',
      municipio: nodo.municipio || '',
    });
  };
  recorrer(
    grupo,
    grupo.tipo === 'seccional' ? grupo.nombre : (grupo.seccional || ''),
    grupo.tipo === 'padre' ? grupo.nombre : (grupo.padreNombre || ''),
  );
  return registros;
}
