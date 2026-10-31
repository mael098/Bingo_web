import { useEffect, useState } from 'react';
import { Alert, Button, Segmented, Spin, Table, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { cargarColeccion } from './personas';
import { agruparCapturas } from './capturasTabla';
import type { CapturaFila } from './capturasTabla';
import { getSession } from './session';
import CapturasArbol from './CapturasArbol';

const columns: ColumnsType<CapturaFila> = [
  {
    title: 'Seccional / Padre / Hijo', dataIndex: 'nombre', key: 'nombre', width: 360,
    render: (value: string, fila) => <Typography.Text strong={!!fila.children}>{value}</Typography.Text>,
  },
  { title: 'Capturas', dataIndex: 'cantidad', key: 'cantidad', width: 100 },
  { title: 'ID', dataIndex: 'id', key: 'id' },
  { title: 'Teléfono', dataIndex: 'telefono', key: 'telefono' },
  { title: 'Tipo afiliación', dataIndex: 'tipoafiliacion', key: 'tipoafiliacion' },
  { title: 'Municipio', dataIndex: 'municipio', key: 'municipio' },
];

const Capturas = () => {
  const [vista, setVista] = useState<string | number>('tabla');
  const [data, setData] = useState<CapturaFila[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const cargar = async () => {
      setLoading(true);
      setError('');
      try {
        const jwt = getSession()?.jwt;
        if (!jwt) throw new Error('Inicia sesión nuevamente para cargar las capturas.');
        const personas = await cargarColeccion('personas', jwt, controller.signal, 'padre');
        if (!controller.signal.aborted) setData(agruparCapturas(personas));
      } catch (error) {
        if (!controller.signal.aborted) {
          setData([]);
          setError(error instanceof Error ? error.message : 'No se pudieron cargar las capturas.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void cargar();
    return () => controller.abort();
  }, [intento]);

  return (
    <section>
      <Typography.Title level={3} style={{ margin: 0 }}>Capturas</Typography.Title>
      <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
        Registros agrupados por seccional y padre. Usa + para desplegar los padres y sus hijos.
      </Typography.Paragraph>
      {error && <Alert type="error" showIcon title="Error al cargar capturas" description={error}
        action={<Button onClick={() => setIntento((value) => value + 1)}>Reintentar</Button>} />}
      <Segmented value={vista} onChange={setVista} options={[
        { label: 'Tabla por seccional', value: 'tabla' },
        { label: 'Árbol desde padres', value: 'arbol' },
      ]} style={{ marginTop: 16 }} />
      {vista === 'arbol' ? (
        <Spin spinning={loading} tip="Cargando todas las páginas de personas...">
          <CapturasArbol data={data} />
        </Spin>
      ) : <Table<CapturaFila>
        columns={columns}
        dataSource={data}
        loading={{ spinning: loading, tip: 'Cargando todas las páginas de personas...' }}
        pagination={false}
        expandable={{ defaultExpandAllRows: false, indentSize: 24 }}
        scroll={{ x: 1000 }}
        locale={{ emptyText: error ? 'No se pudieron cargar los registros.' : 'No hay capturas para mostrar.' }}
        style={{ marginTop: 16 }}
      />}
    </section>
  );
};

export default Capturas;
