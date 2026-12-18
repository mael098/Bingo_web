import { API_BASE_URL } from './api';

export type PersonaApiItem = Record<string, unknown>;
export type PersonaFila = {
  key: string;
  id: string;
  nombre: string;
  paterno: string;
  materno: string;
  telefono: string;
  tipoafiliacion: string;
  seccional: string;
  municipio: string;
  foto: string;
};

function objeto(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
}

function texto(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

export function mapearPersonas(items: PersonaApiItem[]): PersonaFila[] {
  return items.map((item) => {
    const fields = item.attributes ? objeto(item.attributes) : item;
    const media = objeto(fields.foto_frente);
    const content = media.data ?? media;
    const image = objeto(Array.isArray(content) ? content[0] : content);
    const imageFields = image.attributes ? objeto(image.attributes) : image;
    const thumbnail = objeto(objeto(imageFields.formats).thumbnail);
    const url = texto(thumbnail.url);
    let foto = '';
    if (url) {
      try {
        const resolved = new URL(url, API_BASE_URL);
        if (['https:', 'http:'].includes(resolved.protocol)) foto = resolved.href;
      } catch { /* Una URL inválida se muestra como imagen ausente. */ }
    }
    return {
      key: texto(item.documentId ?? fields.documentId ?? item.id),
      id: texto(item.id),
      nombre: texto(fields.nombre),
      paterno: texto(fields.paterno),
      materno: texto(fields.materno),
      telefono: texto(fields.telefono),
      tipoafiliacion: texto(fields.tipoafiliacion),
      seccional: texto(fields.seccion) || texto(fields['sección']) || texto(fields.seccional),
      municipio: texto(fields.municipio),
      foto,
    };
  });
}
