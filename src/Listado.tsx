import React, { useCallback, useEffect, useState } from 'react';
import { getSession } from './session';
import { API_BASE_URL } from './api';
import { agruparPorSeccion, cargarColeccion, cargarPersonas } from './personas';
import { CONFIGURACION_DEFAULT, cargarPersistencia } from './persistencia';
import { Table, Typography, Image, Spin, Alert, Radio, Button, Input, Modal } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LabelList } from 'recharts';

import { mapearPersonas } from './personasTabla';
import type { PersonaFila as Afiliado, PersonaApiItem as AfiliadoApiItem } from './personasTabla';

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
      pageCount?: number;
    };
  };
};

function colorPersonas(personas: number, votantes: number, porcentajeMetaPromocion: number): string {
  const meta = votantes * (porcentajeMetaPromocion / 100);
  if (meta <= 0) return '#52c41a';
  if (personas <= meta * 0.5) return '#ff4d4f';
  if (personas <= meta * 0.75) return '#fadb14';
  return '#52c41a';
}

const ORDEN_TOOLTIP: Record<string, number> = {
  metaPromocion: 0,
  unicos: 1,
  personas: 2,
  votantes: 3,
};

function ordenarTooltip(item: { dataKey?: unknown }): number {
  return typeof item.dataKey === 'string' && item.dataKey in ORDEN_TOOLTIP
    ? ORDEN_TOOLTIP[item.dataKey]
    : Number.MAX_SAFE_INTEGER;
}

type TooltipItem = {
  dataKey?: unknown;
  payload?: {
    unicos?: number;
  };
};

function formatearValorTooltip(
  value: unknown,
  name: string | number | undefined,
  item: TooltipItem,
): React.ReactNode {
  const valor = Math.trunc(Number(value ?? 0));
  if (item.dataKey === 'personas' || name === 'Únicos') {
    const metaVotacion = Math.trunc(Number(item.payload?.unicos ?? 0));
    const porcentaje = metaVotacion > 0 ? (valor / metaVotacion) * 100 : 0;
    return (
      <>
        {valor}
        <span style={{ marginLeft: 12 }}>{porcentaje.toFixed(2)}% de MV</span>
      </>
    );
  }
  return String(valor);
}

const Listado: React.FC = () => {
  const [data, setData] = useState<Afiliado[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string>('');
  const [filtroSeleccionado, setFiltroSeleccionado] = useState<string>('tipo');
  const [textoBusqueda, setTextoBusqueda] = useState('');
  const [textoFiltro, setTextoFiltro] = useState('');
  const [formatoSeleccionado, setFormatoSeleccionado] = useState<'pdf' | 'excel'>('excel');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [chartData, setChartData] = useState<{
    seccion: string;
    votantes: number;
    metaPromocion: number;
    unicos: number;
    personas: number;
  }[]>([]);
  const [seccionSeleccionada, setSeccionSeleccionada] = useState<string | null>(null);
  const seccionAmpliada = chartData.find((item) => item.seccion === seccionSeleccionada);

  const [chartLoading, setChartLoading] = useState(true);
  const [chartError, setChartError] = useState('');
  const [porcentajeMetaPromocion, setPorcentajeMetaPromocion] = useState(CONFIGURACION_DEFAULT.metaPromocion);

  const fetchAfiliadosPage = useCallback(async (
    pagina: number,
    tamaño: number,
    opciones?: { incluirFoto?: boolean; incluirTodo?: boolean; signal?: AbortSignal }
  ) => {
    const { incluirFoto = false, incluirTodo = false, signal } = opciones ?? {};
    const token = getSession()?.jwt;
    if (!token) throw new Error('Inicia sesión nuevamente para cargar las personas.');
    const params = new URLSearchParams({
      'pagination[page]': String(pagina),
      'pagination[pageSize]': String(tamaño),
      'sort[0]': 'id:desc',
    });
    if (incluirTodo) {
      params.set('populate', '*');
    } else if (incluirFoto) {
      params.set('populate[0]', 'foto_frente');
    }
    if (textoFiltro.trim()) {
      const filtroCampo = filtroSeleccionado === 'tipo' ? 'tipoafiliacion' : filtroSeleccionado;
      params.set(`filters[${filtroCampo}][$containsi]`, textoFiltro.trim());
    }
    const response = await fetch(`${API_BASE_URL}/api/personas?${params.toString()}`, {
      signal,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => null);
      const detail = typeof errorBody?.error?.message === 'string'
        ? errorBody.error.message
        : 'El servidor rechazó la solicitud de personas.';
      throw new Error(`Error ${response.status}: ${detail}`);
    }

    const result: AfiliadosApiResponse = await response.json();

    if (result.error) {
      throw new Error(result.error.message || 'Error al cargar datos');
    }

    if (!Array.isArray(result.data)) {
      throw new Error('No se encontraron datos');
    }

    return result;
  }, [filtroSeleccionado, textoFiltro]);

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
    descargarBlob('promovidos.csv', blob);
  };

  const exportarPdf = (afiliados: Afiliado[]) => {
    const htmlFilas = afiliados
      .map(
        (item) => `
          <tr>
            <td>${item.foto ? `<img src="${item.foto}" />` : ''}</td>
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
          <title>Listado de Promovidos</title>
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
          <h1>Listado de Promovidos</h1>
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
      key: 'foto_frente',
      dataIndex: 'foto',
      render: (foto: string) => foto ? (
        <Image src={foto} width={64} height={48} style={{ objectFit: 'contain' }}
          alt="Foto frontal" preview={false} />
      ) : <Typography.Text type="secondary">Sin imagen</Typography.Text>,
    },
  ];

  const manejarReporte = async () => {
    try {
      setExporting(true);
      const incluirFoto = formatoSeleccionado === 'pdf';
      const incluirTodo = formatoSeleccionado === 'excel';
      const pageSizeExport = 100;
      let paginaActual = 1;
      let registrosCargados = 0;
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
          acumulado.push(...mapearPersonas(itemsCrudos));
        }
        registrosCargados += itemsCrudos.length;
        const pagination = result.meta?.pagination;
        if (
          itemsCrudos.length === 0 ||
          (pagination?.pageCount !== undefined && paginaActual >= pagination.pageCount) ||
          (pagination?.total !== undefined && registrosCargados >= pagination.total)
        ) break;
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
    const controller = new AbortController();
    const fetchAfiliados = async () => {
      try {
        setLoading(true);
        const result = await fetchAfiliadosPage(page, pageSize, { incluirFoto: true, signal: controller.signal });
        if (controller.signal.aborted) return;
        const afiliados = mapearPersonas(result.data ?? []);

        setData(afiliados);
        setTotal(result.meta?.pagination?.total ?? 0);
        setError('');
      } catch (error) {
        if (controller.signal.aborted) return;
        setData([]);
        setTotal(0);
        console.error('Error al cargar personas:', error);
        setError(error instanceof Error ? error.message : 'Error desconocido');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    fetchAfiliados();
    return () => controller.abort();
  }, [page, pageSize, fetchAfiliadosPage]);

  useEffect(() => {
    const controller = new AbortController();
    let fetching = false;
    let timeoutId: number | undefined;
    let refrescoSegundos = CONFIGURACION_DEFAULT.refrescoSegundos;

    const programarSiguiente = () => {
      if (controller.signal.aborted) return;
      timeoutId = window.setTimeout(() => {
        void fetchChartData();
      }, Math.max(1, refrescoSegundos) * 1000);
    };

    const fetchChartData = async () => {
      if (fetching || controller.signal.aborted) return;
      fetching = true;
      try {
        const session = getSession();
        if (!session) throw new Error('Inicia sesión nuevamente para cargar la gráfica.');
        const [secciones, personas, config] = await Promise.all([
          cargarColeccion('secciones', session.jwt, controller.signal),
          cargarPersonas(session.jwt, controller.signal),
          cargarPersistencia(controller.signal),
        ]);
        refrescoSegundos = config.refrescoSegundos;
        const personasPorSeccion = new Map(
          agruparPorSeccion(personas).map(({ seccion, cantidad }) => [seccion, cantidad]),
        );
        const factorPromocion = config.metaPromocion / 100;
        const factorVotacion = config.metaVotacion / 100;
        const datos = secciones.map((registro) => {
          const campos = registro.attributes && typeof registro.attributes === 'object'
            ? registro.attributes as Record<string, unknown> : registro;
          const seccion = String(campos.seccion ?? '').trim();
          const votantes = Number(campos.votantes);
          if (!seccion || campos.votantes == null || !Number.isSafeInteger(votantes) || votantes < 0) {
            throw new Error('La respuesta de secciones contiene una sección o cantidad de votantes inválida.');
          }
          return {
            seccion,
            votantes,
            metaPromocion: Math.trunc(votantes * factorPromocion),
            unicos: Math.trunc(votantes * factorVotacion),
            personas: personasPorSeccion.get(seccion) ?? 0,
          };
        }).sort((a, b) => a.seccion.localeCompare(b.seccion, 'es', { numeric: true }));
        if (!controller.signal.aborted) {
          setPorcentajeMetaPromocion(config.metaPromocion);
          setChartData(datos);
          setChartError('');
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setChartError(error instanceof Error ? error.message : 'No se pudo cargar la gráfica.');
        }
      } finally {
        fetching = false;
        if (!controller.signal.aborted) {
          setChartLoading(false);
          programarSiguiente();
        }
      }
    };
    void fetchChartData();
    return () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, []);

  return (
    <section style={{ minWidth: 0, maxWidth: '100%' }}>
      <Typography.Title level={3} style={{ margin: 0 }}>
        Listado de Promovidos
      </Typography.Title>
      <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
        Consulta rápida de promovidos registrados.
      </Typography.Paragraph>

      <div style={{ marginTop: 24, marginBottom: 24 }}>
        <Typography.Title level={4}>Peso electoral por Sección</Typography.Title>
        <Typography.Paragraph type="secondary">Haz clic en el nombre de una sección en la base para ampliar su gráfica.</Typography.Paragraph>
        {chartError && <Alert type="error" showIcon message={chartError} />}
        {!chartLoading && !chartError && chartData.length === 0 && (
          <Typography.Paragraph>No hay secciones registradas para graficar.</Typography.Paragraph>
        )}
        <Spin spinning={chartLoading} tip="Cargando secciones...">
        <div style={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-label="Gráfica de votantes por sección con desplazamiento horizontal">
        <div style={{ minWidth: Math.max(600, chartData.length * 88 + 80) }}>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData} barGap={-40} margin={{ top: 24, right: 24, bottom: 8, left: 8 }}>
            <defs>
              <linearGradient id="colorMagentaGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ff80d5" stopOpacity={0.8}/>
                <stop offset="95%" stopColor="#e600a9" stopOpacity={0.8}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#702052" />
            <XAxis dataKey="seccion" stroke="#cfc3cf" interval={0}
              tick={(props) => {
                const seccion = String(props.payload.value);
                return (
                  <g transform={`translate(${props.x},${props.y})`} role="button" tabIndex={0}
                    aria-label={`Ampliar gráfica de la sección ${seccion}`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSeccionSeleccionada(seccion)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setSeccionSeleccionada(seccion);
                      }
                    }}>
                    <rect x={-40} y={0} width={80} height={28} fill="transparent" />
                    <text x={0} y={16} textAnchor="middle" fill="#cfc3cf" textDecoration="underline">{seccion}</text>
                  </g>
                );
              }}
            />
            <YAxis
              allowDecimals={false}
              stroke="#cfc3cf"
              tick={(props) => {
                const valor = props.payload.value;
                const esCero = Number(valor) === 0;
                return (
                  <g transform={`translate(${props.x},${props.y})`}>
                    <text x={0} y={0} dy={4} textAnchor="end" fill="#cfc3cf">
                      {valor}
                    </text>
                    {esCero && (
                      <text x={24} y={24} textAnchor="end" fill="#cfc3cf">
                        Sección
                      </text>
                    )}
                  </g>
                );
              }}
            />
            <Tooltip
              itemSorter={ordenarTooltip}
              labelFormatter={(label) => `Sección ${label}`}
              formatter={formatearValorTooltip}
              contentStyle={{ background: '#141014', border: '1px solid #c02691', color: '#f5f0f5' }}
              itemStyle={{ color: '#ff9dde' }}
              cursor={{ fill: '#360b29' }}
            />
            <Legend />
            <Bar
              dataKey="votantes"
              barSize={40}
              fill="url(#colorMagentaGradient)"
              name="Peso electoral"
            >
              <LabelList dataKey="votantes" position="insideTop" fill="#fff" />
            </Bar>
            <Bar dataKey="metaPromocion" barSize={40} fill="#1677ff" name="Meta de promoción">
              <LabelList dataKey="metaPromocion" position="insideTop" fill="#fff" formatter={(value) => Math.trunc(Number(value))} />
            </Bar>
            <Bar dataKey="unicos" barSize={40} fill="#389e0d" name="Meta de votación">
              <LabelList dataKey="unicos" position="insideTop" fill="#fff" formatter={(value) => Math.trunc(Number(value))} />
            </Bar>
            <Bar dataKey="personas" barSize={40} fill="#d46b08" name="Únicos" zIndex={1500}>
              {chartData.map((item) => (
                <Cell key={item.seccion} fill={colorPersonas(item.personas, item.votantes, porcentajeMetaPromocion)} />
              ))}
              <LabelList dataKey="personas" position="top" offset={10} fill="#fff" />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        </div>
        </div>
        </Spin>
      </div>

      <Modal
        title={`Votantes de la sección ${seccionSeleccionada ?? ''}`}
        open={seccionSeleccionada !== null}
        onCancel={() => setSeccionSeleccionada(null)}
        footer={<Button onClick={() => setSeccionSeleccionada(null)}>Volver a todas las secciones</Button>}
        width={900}
        centered
      >
        {seccionAmpliada ? (
          <ResponsiveContainer width="100%" height={420}>
            <BarChart data={[seccionAmpliada]} barGap={-120} margin={{ top: 32, right: 24, bottom: 16, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#702052" />
              <XAxis dataKey="seccion" stroke="#cfc3cf" />
              <YAxis
              allowDecimals={false}
              stroke="#cfc3cf"
              tick={(props) => {
                const valor = props.payload.value;
                const esCero = Number(valor) === 0;
                return (
                  <g transform={`translate(${props.x},${props.y})`}>
                    <text x={0} y={0} dy={4} textAnchor="end" fill="#cfc3cf">
                      {valor}
                    </text>
                    {esCero && (
                      <text x={24} y={24} textAnchor="end" fill="#cfc3cf">
                        Sección
                      </text>
                    )}
                  </g>
                );
              }}
            />
              <Tooltip
              itemSorter={ordenarTooltip}
              labelFormatter={(label) => `Sección ${label}`}
              formatter={formatearValorTooltip}
              contentStyle={{ background: '#141014', border: '1px solid #c02691', color: '#f5f0f5' }}
              itemStyle={{ color: '#ff9dde' }}
              cursor={{ fill: '#360b29' }}
            />
              <Legend />
              <Bar dataKey="votantes" barSize={120} fill="#e600a9" name="Peso electoral">
                <LabelList dataKey="votantes" position="insideTop" fill="#fff" />
              </Bar>
              <Bar dataKey="metaPromocion" barSize={120} fill="#1677ff" name="Meta de promoción">
                <LabelList dataKey="metaPromocion" position="insideTop" fill="#fff" formatter={(value) => Math.trunc(Number(value))} />
              </Bar>
              <Bar dataKey="unicos" barSize={120} fill="#389e0d" name="Meta de votación">
                <LabelList dataKey="unicos" position="insideTop" fill="#fff" formatter={(value) => Math.trunc(Number(value))} />
              </Bar>
              <Bar dataKey="personas" barSize={120} fill="#d46b08" name="Únicos" zIndex={1500}>
                <Cell fill={colorPersonas(seccionAmpliada.personas, seccionAmpliada.votantes, porcentajeMetaPromocion)} />
                <LabelList dataKey="personas" position="top" offset={10} fill="#fff" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <Typography.Paragraph>Esta sección ya no está disponible.</Typography.Paragraph>
        )}
      </Modal>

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
          <fieldset style={{ border: '1px solid #c02691', padding: '8px 12px', borderRadius: 4 }}>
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
          <fieldset style={{ border: '1px solid #c02691', padding: '8px 12px', borderRadius: 4 }}>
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
