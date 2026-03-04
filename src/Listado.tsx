import React, { useEffect, useState } from 'react';
import { Table, Typography, Avatar, Spin, Alert, Radio, Button, Input } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import cabPdfUrl from './assets/cab.pdf';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LabelList } from 'recharts';

type Afiliado = {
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
  firma: string;
};

type AfiliadoApiItem = {
  [key: string]: unknown;
  documentId?: string;
  id?: string | number;
  nombre?: string;
  paterno?: string;
  materno?: string;
  telefono?: string;
  tipoafiliacion?: string;
  seccional?: string;
  municipio?: string;
  foto_frente?: {
    formats?: {
      thumbnail?: {
        url?: string;
      };
    };
  };
  firma?: {
    formats?: {
      thumbnail?: {
        url?: string;
      };
    };
  };
};

type AfiliadosApiResponse = {
  data?: AfiliadoApiItem[];
  error?: {
    message?: string;
  };
  meta?: {
    pagination?: {
      total?: number;
      page?: number;
      pageSize?: number;
    };
  };
};

type ChartData = {
  municipio: string;
  cantidad: number;
};

const Listado: React.FC = () => {
  const [data, setData] = useState<Afiliado[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [generatingCredencialId, setGeneratingCredencialId] = useState<string | null>(null);
  const [error, setError] = useState<string>('');
  const [filtroSeleccionado, setFiltroSeleccionado] = useState<string>('tipo');
  const [textoBusqueda, setTextoBusqueda] = useState('');
  const [textoFiltro, setTextoFiltro] = useState('');
  const [formatoSeleccionado, setFormatoSeleccionado] = useState<'pdf' | 'excel'>('excel');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [chartData, setChartData] = useState<ChartData[]>([]);

  const obtenerCampoFiltro = () =>
    filtroSeleccionado === 'tipo'
      ? 'tipoafiliacion'
      : filtroSeleccionado === 'seccional'
        ? 'seccional'
        : 'municipio';

  const construirParametros = (
    pagina: number,
    tamaño: number,
    opciones?: { incluirFoto?: boolean; incluirTodo?: boolean }
  ) => {
    const { incluirFoto = false, incluirTodo = false } = opciones ?? {};
    const params = new URLSearchParams({
      'pagination[page]': String(pagina),
      'pagination[pageSize]': String(tamaño),
    });
    if (incluirTodo) {
      params.set('populate', '*');
    } else if (incluirFoto) {
      params.set('populate[foto_frente]', 'true');
      params.set('populate[firma]', 'true');
    }
    if (textoFiltro.trim()) {
      const filtroCampo = obtenerCampoFiltro();
      params.set(`filters[${filtroCampo}][$containsi]`, textoFiltro.trim());
    }
    return params;
  };

  const fetchAfiliadosPage = async (
    pagina: number,
    tamaño: number,
    opciones?: { incluirFoto?: boolean; incluirTodo?: boolean }
  ) => {
    const token = import.meta.env.VITE_API_TOKEN;
    if (!token) {
      throw new Error('Token no configurado. Verifica el archivo .env y reinicia el servidor.');
    }
    const params = construirParametros(pagina, tamaño, opciones);
    const response = await fetch(`https://mcdnorte.mx/api/afiliads?${params.toString()}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Error response:', errorText);
      throw new Error(`Error ${response.status}: Verifica que el token sea correcto`);
    }

    const result: AfiliadosApiResponse = await response.json();

    if (result.error) {
      throw new Error(result.error.message || 'Error al cargar datos');
    }

    if (!result.data) {
      throw new Error('No se encontraron datos');
    }

    return result;
  };

  const mapearAfiliados = (items: AfiliadoApiItem[]): Afiliado[] =>
    items.map((item) => ({
      key: String(item.documentId ?? item.id ?? ''),
      id: String(item.id ?? ''),
      nombre: item.nombre ?? '',
      paterno: item.paterno ?? '',
      materno: item.materno ?? '',
      telefono: item.telefono ?? '',
      tipoafiliacion: item.tipoafiliacion ?? '',
      seccional: item.seccional ?? '',
      municipio: item.municipio ?? '',
      foto: item.foto_frente?.formats?.thumbnail?.url ?? '',
      firma: item.firma?.formats?.thumbnail?.url ?? '',
    }));

  const procesarDatosParaGrafica = (afiliados: Afiliado[]): ChartData[] => {
    const conteo = afiliados.reduce((acc, afiliado) => {
      const municipio = afiliado.municipio || 'Sin municipio';
      acc[municipio] = (acc[municipio] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return Object.entries(conteo).map(([municipio, cantidad]) => ({
      municipio,
      cantidad,
    }));
  };

  const descargarBlob = (nombreArchivo: string, blob: Blob) => {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nombreArchivo;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  const crearImagenCircular = async (imageUrl: string, size: number) => {
    const response = await fetch(imageUrl);
    if (!response.ok) {
      throw new Error('No se pudo descargar la foto del afiliado.');
    }
    const blob = await response.blob();
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('No se pudo preparar el canvas para la credencial.');
    }
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(bitmap, 0, 0, size, size);
    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((output) => {
        if (output) {
          resolve(output);
        } else {
          reject(new Error('No se pudo generar la imagen circular.'));
        }
      }, 'image/png');
    });
    return pngBlob.arrayBuffer();
  };

  const obtenerUrlFoto = (foto: string) =>
    foto.startsWith('http') ? foto : `https://mcdnorte.mx${foto}`;

  const generarCredencial = async (registro: Afiliado) => {
    if (!registro.foto) {
      setError('El afiliado no tiene foto para generar la credencial.');
      return;
    }
    try {
      setGeneratingCredencialId(registro.id);
      const pdfResponse = await fetch(cabPdfUrl);
      if (!pdfResponse.ok) {
        throw new Error('No se pudo cargar el formato de credencial.');
      }
      const pdfBytes = await pdfResponse.arrayBuffer();
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const pagina = pdfDoc.getPages()[0];
      const size = 56;
      const centerX = 80;
      const centerY = 174;
      const imagenBytes = await crearImagenCircular(obtenerUrlFoto(registro.foto), size);
      const imagen = await pdfDoc.embedPng(imagenBytes);
      pagina.drawImage(imagen, {
        x: centerX - size / 2,
        y: centerY - size / 2,
        width: size,
        height: size,
      });
      const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const nombreCompleto = `${registro.nombre} ${registro.paterno} ${registro.materno}`.trim();
      const pageWidth = pagina.getWidth();
      let fontSize = 14;
      let textWidth = font.widthOfTextAtSize(nombreCompleto, fontSize);
      while (textWidth > pageWidth && fontSize > 1) {
        fontSize -= 1;
        textWidth = font.widthOfTextAtSize(nombreCompleto, fontSize);
      }
      const textX = (pageWidth - textWidth) / 2;
      pagina.drawText(nombreCompleto, {
        x: textX,
        y: 130,
        size: fontSize,
        font,
        color: rgb(58 / 255, 62 / 255, 114 / 255),
      });

      if (registro.firma) {
        const paginas = pdfDoc.getPages();
        if (paginas.length > 1) {
          const segundaPagina = paginas[1];
          const urlFirma = obtenerUrlFoto(registro.firma);
          try {
            const firmaBytesResponse = await fetch(urlFirma);
            if (firmaBytesResponse.ok) {
              const firmaBytes = await firmaBytesResponse.arrayBuffer();
              const imagenFirma = await pdfDoc.embedPng(firmaBytes).catch(() => pdfDoc.embedJpg(firmaBytes).catch(() => null));

              if (imagenFirma) {
                const signatureWidth = 105;
                const signatureHeight = 21;
                segundaPagina.drawImage(imagenFirma, {
                  x: 27,
                  y: 149,
                  width: signatureWidth,
                  height: signatureHeight,
                });
              } else {
                console.error("No se pudo incrustar la imagen de la firma.");
              }
            }
          } catch (e) {
            console.error("Error al incrustar la firma:", e);
          }
        }
      }

      const outputBytes = await pdfDoc.save();
      descargarBlob(`credencial-${registro.id || 'afiliado'}.pdf`, new Blob([new Uint8Array(outputBytes)], { type: 'application/pdf' }));
      setError('');
    } catch (error) {
      console.error('Error al generar credencial:', error);
      setError(error instanceof Error ? error.message : 'Error desconocido');
    } finally {
      setGeneratingCredencialId(null);
    }
  };

  const aplanarRegistro = (valor: unknown, prefijo = ''): Record<string, string> => {
    if (valor === null || valor === undefined) {
      return prefijo ? { [prefijo]: '' } : {};
    }
    if (Array.isArray(valor)) {
      return prefijo ? { [prefijo]: JSON.stringify(valor) } : {};
    }
    if (typeof valor !== 'object') {
      return prefijo ? { [prefijo]: String(valor) } : {};
    }

    const objeto = valor as Record<string, unknown>;
    const salida: Record<string, string> = {};

    Object.entries(objeto).forEach(([clave, contenido]) => {
      const ruta = prefijo ? `${prefijo}.${clave}` : clave;
      if (contenido === null || contenido === undefined) {
        salida[ruta] = '';
      } else if (Array.isArray(contenido)) {
        salida[ruta] = JSON.stringify(contenido);
      } else if (typeof contenido === 'object') {
        Object.assign(salida, aplanarRegistro(contenido, ruta));
      } else {
        salida[ruta] = String(contenido);
      }
    });

    return salida;
  };

  const exportarExcel = (afiliados: AfiliadoApiItem[]) => {
    const filasAplanadas = afiliados.map((item) => aplanarRegistro(item));
    const columnasSet = new Set<string>();
    filasAplanadas.forEach((fila) => {
      Object.keys(fila).forEach((columna) => columnasSet.add(columna));
    });
    const columnas = Array.from(columnasSet);
    const columnasPrioritarias = ['id', 'documentId'];
    const encabezados = [
      ...columnasPrioritarias.filter((columna) => columnas.includes(columna)),
      ...columnas.filter((columna) => !columnasPrioritarias.includes(columna)).sort(),
    ];
    const filas = filasAplanadas.map((fila) => encabezados.map((encabezado) => fila[encabezado] ?? ''));
    const escapar = (valor: string) => `"${String(valor).replace(/"/g, '""')}"`;
    const csv = [encabezados, ...filas].map((fila) => fila.map(escapar).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    descargarBlob('afiliados.csv', blob);
  };

  const exportarPdf = (afiliados: Afiliado[]) => {
    const htmlFilas = afiliados
      .map(
        (item) => `
          <tr>
            <td>${item.foto ? `<img src="https://mcdnorte.mx${item.foto}" />` : ''}</td>
            <td>${item.nombre}</td>
            <td>${item.paterno}</td>
            <td>${item.materno}</td>
            <td>${item.telefono}</td>
            <td>${item.tipoafiliacion}</td>
            <td>${item.seccional}</td>
            <td>${item.municipio}</td>
          </tr>
        `
      )
      .join('');

    const contenido = `
      <html>
        <head>
          <title>Listado de Afiliados</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 24px; }
            h1 { font-size: 18px; margin-bottom: 12px; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; }
            th, td { border: 1px solid #d9d9d9; padding: 6px; text-align: left; vertical-align: top; }
            th { background: #f5f5f5; }
            img { width: 48px; height: 48px; object-fit: cover; border-radius: 4px; }
          </style>
        </head>
        <body>
          <h1>Listado de Afiliados</h1>
          <table>
            <thead>
              <tr>
                <th>Foto</th>
                <th>Nombre</th>
                <th>Apellido Paterno</th>
                <th>Apellido Materno</th>
                <th>Teléfono</th>
                <th>Tipo afiliacion</th>
                <th>Seccional</th>
                <th>Municipio</th>
              </tr>
            </thead>
            <tbody>
              ${htmlFilas}
            </tbody>
          </table>
        </body>
      </html>
    `;

    const ventana = window.open('', '_blank');
    if (!ventana) {
      throw new Error('No se pudo abrir la ventana de impresión. Revisa el bloqueador de popups.');
    }
    ventana.document.write(contenido);
    ventana.document.close();
    ventana.focus();
    ventana.onload = () => {
      ventana.print();
    };
  };

  const columns: ColumnsType<Afiliado> = [
    {
      title: 'ID',
      dataIndex: 'id',
      key: 'id',
    },
    {
      title: 'Foto',
      dataIndex: 'foto',
      key: 'foto',
      render: (foto: string) => (
        <Avatar src={foto ? `https://mcdnorte.mx${foto}` : undefined} size={48} />
      ),
    },
    {
      title: 'Firma',
      dataIndex: 'firma',
      key: 'firma',
      render: (firma: string) => (
        <Avatar src={firma ? `https://mcdnorte.mx${firma}` : undefined} size={48} shape="square" />
      ),
    },
    {
      title: 'Nombre',
      dataIndex: 'nombre',
      key: 'nombre',
    },
    {
      title: 'Apellido Paterno',
      dataIndex: 'paterno',
      key: 'paterno',
    },
    {
      title: 'Apellido Materno',
      dataIndex: 'materno',
      key: 'materno',
    },
    {
      title: 'Teléfono',
      dataIndex: 'telefono',
      key: 'telefono',
    },
    {
      title: 'Tipo afiliacion',
      dataIndex: 'tipoafiliacion',
      key: 'tipoafiliacion',
    },
    {
      title: 'Seccional',
      dataIndex: 'seccional',
      key: 'seccional',
    },
    {
      title: 'Municipio',
      dataIndex: 'municipio',
      key: 'municipio',
    },
    {
      title: 'Credencial',
      key: 'credencial',
      render: (_, record) => (
        <Button
          onClick={() => generarCredencial(record)}
          loading={generatingCredencialId === record.id}
        >
          Credencial
        </Button>
      ),
    },
  ];

  const manejarReporte = async () => {
    try {
      setExporting(true);
      const incluirFoto = formatoSeleccionado === 'pdf';
      const incluirTodo = formatoSeleccionado === 'excel';
      const pageSizeExport = 100;
      let paginaActual = 1;
      let totalEsperado: number | undefined;
      const acumulado: Afiliado[] = [];
      const acumuladoPorId = new Map<string, AfiliadoApiItem>();

      while (true) {
        const result = await fetchAfiliadosPage(paginaActual, pageSizeExport, { incluirFoto, incluirTodo });
        const itemsCrudos = result.data ?? [];
        if (formatoSeleccionado === 'excel') {
          itemsCrudos.forEach((item, index) => {
            const llave = String(item.id ?? item.documentId ?? `${paginaActual}-${index}`);
            const previo = acumuladoPorId.get(llave) ?? {};
            acumuladoPorId.set(llave, { ...previo, ...item });
          });
        } else {
          acumulado.push(...mapearAfiliados(itemsCrudos));
        }
        const totalApi = result.meta?.pagination?.total;
        if (totalEsperado === undefined) {
          totalEsperado = totalApi;
        }
        if (!totalApi || paginaActual * pageSizeExport >= totalApi || itemsCrudos.length < pageSizeExport) {
          break;
        }
        paginaActual += 1;
      }

      if (formatoSeleccionado === 'excel') {
        exportarExcel(Array.from(acumuladoPorId.values()));
      } else {
        exportarPdf(acumulado);
      }
    } catch (error) {
      console.error('Error al exportar:', error);
      setError(error instanceof Error ? error.message : 'Error desconocido');
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    const fetchAfiliados = async () => {
      try {
        setLoading(true);
        const result = await fetchAfiliadosPage(page, pageSize, { incluirFoto: true });
        const afiliados = mapearAfiliados(result.data ?? []);

        setData(afiliados);
        setTotal(result.meta?.pagination?.total ?? 0);
        setError('');
      } catch (error) {
        console.error('Error al cargar afiliados:', error);
        setError(error instanceof Error ? error.message : 'Error desconocido');
      } finally {
        setLoading(false);
      }
    };

    fetchAfiliados();
  }, [page, pageSize, filtroSeleccionado, textoFiltro]);

  useEffect(() => {
    const fetchChartData = async () => {
      try {
        const pageSizeChart = 100;
        let paginaActual = 1;
        let totalEsperado: number | undefined;
        const acumulado: Afiliado[] = [];

        while (true) {
          const result = await fetchAfiliadosPage(paginaActual, pageSizeChart);
          const items = mapearAfiliados(result.data ?? []);
          acumulado.push(...items);
          const totalApi = result.meta?.pagination?.total;
          if (totalEsperado === undefined) {
            totalEsperado = totalApi;
          }
          if (!totalApi || acumulado.length >= totalApi || items.length < pageSizeChart) {
            break;
          }
          paginaActual += 1;
        }

        const allAfiliados = acumulado;
        setChartData(procesarDatosParaGrafica(allAfiliados));
      } catch (error) {
        console.error('Error al cargar datos para la gráfica:', error);
      }
    };

    fetchChartData();
    const intervalId = setInterval(fetchChartData, 5000);

    return () => clearInterval(intervalId);
  }, []);

  return (
    <section>
      <Typography.Title level={3} style={{ margin: 0 }}>
        Listado de Afiliados
      </Typography.Title>
      <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
        Consulta rápida de afiliados registrados.
      </Typography.Paragraph>

      <div style={{ marginTop: 24, marginBottom: 24 }}>
        <Typography.Title level={4}>Afiliados por Municipio</Typography.Title>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData}>
            <defs>
              <linearGradient id="colorOrangeGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ffbe7b" stopOpacity={0.8}/>
                <stop offset="95%" stopColor="#ff7e00" stopOpacity={0.8}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="municipio" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Bar dataKey="cantidad" fill="url(#colorOrangeGradient)" name="Cantidad de Afiliados">
              <LabelList dataKey="cantidad" position="top" />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {error && (
        <Alert
          message="Error"
          description={error}
          type="error"
          showIcon
          style={{ marginTop: 16 }}
        />
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', flex: '1 1 500px' }}>
          <fieldset style={{ border: '1px solid #d9d9d9', padding: '8px 12px', borderRadius: 4 }}>
            <legend style={{ padding: '0 6px' }}>Filtro</legend>
            <Radio.Group
              onChange={(event) => {
                setFiltroSeleccionado(event.target.value);
                setPage(1);
              }}
              value={filtroSeleccionado}
            >
              <Radio value="tipo">Tipo</Radio>
              <Radio value="seccional">Seccional</Radio>
              <Radio value="municipio">Municipio</Radio>
            </Radio.Group>
          </fieldset>
          <Input
            placeholder="Buscar..."
            style={{ width: 'auto', flexGrow: 1, minWidth: 150 }}
            value={textoBusqueda}
            onChange={(event) => setTextoBusqueda(event.target.value)}
            onPressEnter={() => {
              setTextoFiltro(textoBusqueda);
              setPage(1);
            }}
          />
          <Button
            onClick={() => {
              setTextoFiltro(textoBusqueda);
              setPage(1);
            }}
          >
            Filtrar
          </Button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', flex: '1 1 auto' }}>
          <fieldset style={{ border: '1px solid #d9d9d9', padding: '8px 12px', borderRadius: 4 }}>
            <legend style={{ padding: '0 6px' }}>Formato</legend>
            <Radio.Group
              onChange={(event) => setFormatoSeleccionado(event.target.value)}
              value={formatoSeleccionado}
            >
              <Radio value="pdf">PDF</Radio>
              <Radio value="excel">Excel</Radio>
            </Radio.Group>
          </fieldset>
          <Button onClick={manejarReporte} loading={exporting}>
            Reportar
          </Button>
        </div>
      </div>
      <Spin spinning={loading}>
        <Table
          columns={columns}
          dataSource={data}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            locale: { items_per_page: '/ página' },
            onChange: (nextPage, nextPageSize) => {
              setPage(nextPage);
              setPageSize(nextPageSize);
            },
          }}
          style={{ marginTop: 16 }}
        />
      </Spin>
    </section>
  );
};

export default Listado;
