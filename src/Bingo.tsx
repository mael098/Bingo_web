import React, { useEffect, useState } from 'react';
import { getSession } from './session';
import { agruparPorSeccion, cargarColeccion } from './personas';
import type { SeccionCount } from './personas';
import { Table, Typography, Spin, Alert } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LabelList } from 'recharts';

import { mapearPersonas } from './personasTabla';
import type { PersonaFila as Integrante, PersonaApiItem as IntegranteApiItem } from './personasTabla';

type BingosApiResponse = {
  data?: IntegranteApiItem[];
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

const columns: ColumnsType<Integrante> = [
  { title: 'ID', dataIndex: 'id', key: 'id' },
  { title: 'Nombre', dataIndex: 'nombre', key: 'nombre' },
  { title: 'Apellido Paterno', dataIndex: 'paterno', key: 'paterno' },
  { title: 'Apellido Materno', dataIndex: 'materno', key: 'materno' },
  { title: 'Teléfono', dataIndex: 'telefono', key: 'telefono' },
  { title: 'Seccional', dataIndex: 'seccional', key: 'seccional' },
  { title: 'Municipio', dataIndex: 'municipio', key: 'municipio' },
];

const Bingo: React.FC = () => {
  const [data, setData] = useState<Integrante[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [chartData, setChartData] = useState<SeccionCount[]>([]);
  const [chartLoading, setChartLoading] = useState(true);
  const [chartError, setChartError] = useState('');

  // Tabla: respeta el paginado que entrega Strapi.
  useEffect(() => {
    const controller = new AbortController();
    const fetchIntegrantes = async () => {
      try {
        setLoading(true);
        const token = getSession()?.jwt;
        if (!token) throw new Error('Inicia sesión nuevamente para cargar el bingo.');
        const params = new URLSearchParams({
          'pagination[page]': String(page),
          'pagination[pageSize]': String(pageSize),
          'sort[0]': 'id:asc',
        });
        const response = await fetch(`https://bkend-tampico.icu/api/bingos?${params.toString()}`, {
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });
        if (!response.ok) {
          const errorBody = await response.json().catch(() => null);
          const detail = typeof errorBody?.error?.message === 'string'
            ? errorBody.error.message
            : 'El servidor rechazó la solicitud de bingos.';
          throw new Error(`Error ${response.status}: ${detail}`);
        }
        const result: BingosApiResponse = await response.json();
        if (result.error) throw new Error(result.error.message || 'Error al cargar datos');
        if (!Array.isArray(result.data)) throw new Error('No se encontraron datos');
        if (controller.signal.aborted) return;

        setData(mapearPersonas(result.data));
        setTotal(result.meta?.pagination?.total ?? 0);
        setError('');
      } catch (error) {
        if (controller.signal.aborted) return;
        setData([]);
        setTotal(0);
        console.error('Error al cargar bingos:', error);
        setError(error instanceof Error ? error.message : 'Error desconocido');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    fetchIntegrantes();
    return () => controller.abort();
  }, [page, pageSize]);

  // Gráfica: recorre todas las páginas de la colección bingos.
  useEffect(() => {
    const controller = new AbortController();
    let fetching = false;
    const fetchChartData = async () => {
      if (fetching || controller.signal.aborted) return;
      fetching = true;
      try {
        const session = getSession();
        if (!session) throw new Error('Inicia sesión nuevamente para cargar la gráfica.');
        const integrantes = await cargarColeccion('bingos', session.jwt, controller.signal);
        if (!controller.signal.aborted) {
          setChartData(agruparPorSeccion(integrantes));
          setChartError('');
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setChartError(error instanceof Error ? error.message : 'No se pudo cargar la gráfica.');
        }
      } finally {
        fetching = false;
        if (!controller.signal.aborted) setChartLoading(false);
      }
    };
    void fetchChartData();
    const intervalId = window.setInterval(() => void fetchChartData(), 3000);
    return () => {
      window.clearInterval(intervalId);
      controller.abort();
    };
  }, []);

  return (
    <section>
      <Typography.Title level={3} style={{ margin: 0 }}>
        Bingo
      </Typography.Title>
      <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
        Integrantes registrados en el bingo.
      </Typography.Paragraph>

      <div style={{ marginTop: 24, marginBottom: 24 }}>
        <Typography.Title level={4}>Integrantes por sección</Typography.Title>
        {chartError && <Alert type="error" showIcon message={chartError} />}
        {!chartLoading && !chartError && chartData.length === 0 && (
          <Typography.Paragraph>No hay integrantes registrados para graficar.</Typography.Paragraph>
        )}
        <Spin spinning={chartLoading} tip="Cargando todos los integrantes...">
        <div>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData}>
            <defs>
              <linearGradient id="colorMagentaGradientBingo" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ff80d5" stopOpacity={0.8}/>
                <stop offset="95%" stopColor="#e600a9" stopOpacity={0.8}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#702052" />
            <XAxis dataKey="seccion" stroke="#cfc3cf" />
            <YAxis allowDecimals={false} stroke="#cfc3cf" />
            <Tooltip contentStyle={{ background: '#141014', border: '1px solid #c02691', color: '#f5f0f5' }} itemStyle={{ color: '#ff9dde' }} cursor={{ fill: '#360b29' }} />
            <Legend />
            <Bar dataKey="cantidad" fill="url(#colorMagentaGradientBingo)" name="Cantidad de integrantes">
              <LabelList dataKey="cantidad" position="top" fill="#f5f0f5" />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        </div>
        </Spin>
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

export default Bingo;
