import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { PDFFont, PDFPage } from 'pdf-lib';
import { recolectarHijosGrupo } from './capturasTabla';
import type { CapturaFila, RegistroCapturaExport } from './capturasTabla';

function descargarBlob(nombreArchivo: string, blob: Blob) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nombreArchivo;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
}

function slugArchivo(texto: string): string {
  const limpio = texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  return limpio || 'grupo';
}

function construirNombreBase(grupo: CapturaFila): string {
  if (grupo.tipo === 'seccional') {
    return `capturas_seccional_${slugArchivo(grupo.nombre)}`;
  }
  const seccional = grupo.seccional ? `${slugArchivo(grupo.seccional)}_` : '';
  return `capturas_${seccional}${slugArchivo(grupo.nombre)}`;
}

function tituloGrupo(grupo: CapturaFila): string {
  if (grupo.tipo === 'seccional') {
    return `Capturas - Seccional: ${grupo.nombre}`;
  }
  const seccional = grupo.seccional ? ` (Seccional: ${grupo.seccional})` : '';
  return `Capturas - Padre: ${grupo.nombre}${seccional}`;
}

export function exportarGrupoExcel(grupo: CapturaFila): void {
  const registros = recolectarHijosGrupo(grupo);
  if (registros.length === 0) {
    throw new Error('No hay registros hijos para exportar en este grupo.');
  }

  const encabezados = ['Seccional', 'Padre', 'Hijo', 'ID', 'Teléfono', 'Tipo afiliación', 'Municipio'];
  const filas = registros.map((item) => [
    item.seccional,
    item.padre,
    item.nombre,
    item.id,
    item.telefono,
    item.tipoafiliacion,
    item.municipio,
  ]);

  const escapar = (valor: string) => `"${String(valor).replace(/"/g, '""')}"`;
  // Prefijo BOM UTF-8 para que Microsoft Excel muestre correctamente acentos y ñ.
  const csv = '\uFEFF' + [encabezados, ...filas]
    .map((fila) => fila.map(escapar).join(','))
    .join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  descargarBlob(`${construirNombreBase(grupo)}.csv`, blob);
}

// Convierte el texto a caracteres soportados por WinAnsi para evitar errores en fuentes estándar de pdf-lib.
function sanitizarParaPdf(valor: string, font: PDFFont): string {
  const normalizado = valor
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u00A0/g, ' ')
    .trim();

  let salida = '';
  for (const ch of normalizado) {
    try {
      font.encodeText(ch);
      salida += ch;
    } catch {
      const ascii = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      try {
        if (ascii) {
          font.encodeText(ascii);
          salida += ascii;
        }
      } catch {
        // Ignora caracteres no representables en WinAnsi (por ejemplo, emojis).
      }
    }
  }
  return salida;
}

function envolverTexto(texto: string, font: PDFFont, fontSize: number, maxWidth: number, maxLineas = 3): string[] {
  const limpio = sanitizarParaPdf(texto, font);
  if (!limpio) return [''];

  const palabras = limpio.split(/\s+/);
  const lineas: string[] = [];
  let lineaActual = '';

  const partirPalabraLarga = (palabra: string): string[] => {
    const fragmentos: string[] = [];
    let actual = '';
    for (const ch of palabra) {
      const candidato = actual + ch;
      if (actual && font.widthOfTextAtSize(candidato, fontSize) > maxWidth) {
        fragmentos.push(actual);
        actual = ch;
      } else {
        actual = candidato;
      }
    }
    if (actual) fragmentos.push(actual);
    return fragmentos;
  };

  for (const palabra of palabras) {
    const partes = font.widthOfTextAtSize(palabra, fontSize) > maxWidth
      ? partirPalabraLarga(palabra)
      : [palabra];

    for (const parte of partes) {
      const candidato = lineaActual ? `${lineaActual} ${parte}` : parte;
      if (!lineaActual || font.widthOfTextAtSize(candidato, fontSize) <= maxWidth) {
        lineaActual = candidato;
      } else {
        lineas.push(lineaActual);
        lineaActual = parte;
      }
    }
  }
  if (lineaActual) lineas.push(lineaActual);

  if (lineas.length <= maxLineas) return lineas;

  const recortadas = lineas.slice(0, maxLineas);
  let ultima = recortadas[maxLineas - 1];
  while (ultima.length > 1 && font.widthOfTextAtSize(`${ultima}...`, fontSize) > maxWidth) {
    ultima = ultima.slice(0, -1);
  }
  recortadas[maxLineas - 1] = `${ultima}...`;
  return recortadas;
}

type ColumnaPdf = {
  titulo: string;
  width: number;
  valor: (item: RegistroCapturaExport) => string;
};

const COLUMNAS_PDF: ColumnaPdf[] = [
  { titulo: 'Seccional', width: 68, valor: (item) => item.seccional },
  { titulo: 'Padre', width: 140, valor: (item) => item.padre },
  { titulo: 'Hijo', width: 160, valor: (item) => item.nombre },
  { titulo: 'ID', width: 55, valor: (item) => item.id },
  { titulo: 'Teléfono', width: 95, valor: (item) => item.telefono },
  { titulo: 'Tipo afiliación', width: 110, valor: (item) => item.tipoafiliacion },
  { titulo: 'Municipio', width: 100, valor: (item) => item.municipio },
];

export async function exportarGrupoPdf(grupo: CapturaFila): Promise<void> {
  const registros = recolectarHijosGrupo(grupo);
  if (registros.length === 0) {
    throw new Error('No hay registros hijos para exportar en este grupo.');
  }

  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 792; // Letter horizontal
  const pageHeight = 612;
  const marginX = 32;
  const marginTop = 34;
  const marginBottom = 40;
  const tableWidth = COLUMNAS_PDF.reduce((acc, col) => acc + col.width, 0);

  const colorAcento = rgb(0.75, 0.15, 0.57);
  const colorHeaderBg = rgb(0.18, 0.06, 0.15);
  const colorZebra = rgb(0.97, 0.94, 0.96);
  const colorBorde = rgb(0.84, 0.78, 0.82);
  const colorTexto = rgb(0.12, 0.12, 0.14);
  const colorSecundario = rgb(0.42, 0.4, 0.43);

  const titulo = sanitizarParaPdf(tituloGrupo(grupo), fontBold);
  const fecha = sanitizarParaPdf(
    new Date().toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }),
    fontRegular,
  );
  const subtitulo = sanitizarParaPdf(
    `Total de registros: ${registros.length}  |  Generado: ${fecha}`,
    fontRegular,
  );

  const paginas: PDFPage[] = [];

  const dibujarEncabezadoTabla = (page: PDFPage, yTop: number): number => {
    const headerHeight = 22;
    page.drawRectangle({
      x: marginX,
      y: yTop - headerHeight,
      width: tableWidth,
      height: headerHeight,
      color: colorHeaderBg,
    });

    let x = marginX;
    for (const col of COLUMNAS_PDF) {
      page.drawText(sanitizarParaPdf(col.titulo, fontBold), {
        x: x + 4,
        y: yTop - 15,
        size: 8.5,
        font: fontBold,
        color: rgb(1, 1, 1),
      });
      x += col.width;
    }
    return yTop - headerHeight;
  };

  const crearPagina = (esPrimera: boolean): { page: PDFPage; y: number } => {
    const page = pdfDoc.addPage([pageWidth, pageHeight]);
    paginas.push(page);

    let y = pageHeight - marginTop;

    // Barra superior magenta
    page.drawRectangle({
      x: marginX,
      y: y - 4,
      width: tableWidth,
      height: 4,
      color: colorAcento,
    });
    y -= 18;

    const lineasTitulo = envolverTexto(titulo, fontBold, esPrimera ? 13 : 10, tableWidth, 2);
    for (const linea of lineasTitulo) {
      page.drawText(linea, {
        x: marginX,
        y,
        size: esPrimera ? 13 : 10,
        font: fontBold,
        color: colorTexto,
      });
      y -= esPrimera ? 16 : 13;
    }

    if (esPrimera) {
      page.drawText(subtitulo, {
        x: marginX,
        y,
        size: 8.5,
        font: fontRegular,
        color: colorSecundario,
      });
      y -= 14;
    } else {
      y -= 4;
    }

    y = dibujarEncabezadoTabla(page, y);
    return { page, y };
  };

  let { page, y } = crearPagina(true);
  const fontSize = 8;
  const lineHeight = 10.5;
  const paddingY = 5;

  registros.forEach((registro, index) => {
    const celdas = COLUMNAS_PDF.map((col) =>
      envolverTexto(col.valor(registro), fontRegular, fontSize, col.width - 8, 3),
    );
    const maxLineas = Math.max(1, ...celdas.map((lineas) => lineas.length));
    const rowHeight = maxLineas * lineHeight + paddingY * 2;

    if (y - rowHeight < marginBottom) {
      ({ page, y } = crearPagina(false));
    }

    const rowBottom = y - rowHeight;

    if (index % 2 === 1) {
      page.drawRectangle({
        x: marginX,
        y: rowBottom,
        width: tableWidth,
        height: rowHeight,
        color: colorZebra,
      });
    }

    let x = marginX;
    celdas.forEach((lineas, colIndex) => {
      const col = COLUMNAS_PDF[colIndex];
      lineas.forEach((linea, lineIndex) => {
        if (!linea) return;
        page.drawText(linea, {
          x: x + 4,
          y: y - paddingY - fontSize - lineIndex * lineHeight + 1,
          size: fontSize,
          font: fontRegular,
          color: colorTexto,
        });
      });
      x += col.width;
    });

    page.drawLine({
      start: { x: marginX, y: rowBottom },
      end: { x: marginX + tableWidth, y: rowBottom },
      thickness: 0.5,
      color: colorBorde,
    });

    y = rowBottom;
  });

  // Numeración de páginas
  const totalPaginas = paginas.length;
  paginas.forEach((pagina, index) => {
    const textoPagina = `Página ${index + 1} de ${totalPaginas}`;
    const limpio = sanitizarParaPdf(textoPagina, fontRegular);
    const ancho = fontRegular.widthOfTextAtSize(limpio, 8);
    pagina.drawText(limpio, {
      x: marginX + tableWidth - ancho,
      y: 18,
      size: 8,
      font: fontRegular,
      color: colorSecundario,
    });
  });

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
  descargarBlob(`${construirNombreBase(grupo)}.pdf`, blob);
}
