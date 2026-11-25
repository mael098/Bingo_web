import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Segmented, Space, Spin, Table, Typography } from 'antd';
import { FileExcelOutlined, FilePdfOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { cargarColeccion } from './personas';
import { agruparCapturas } from './capturasTabla';
import type { CapturaFila } from './capturasTabla';
import { exportarGrupoExcel, exportarGrupoPdf } from './capturasExport';
import { getSession } from './session';
import CapturasArbol from './CapturasArbol';

const Capturas = () => {
  const [vista, setVista] = useState<'tabla' | 'arbol'>('tabla');
  const [data, setData] = useState<CapturaFila[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exportError, setExportError] = useState('');
  const [exportandoPdfKey, setExportandoPdfKey] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  const manejarExportarExcel = useCallback((fila: CapturaFila) => {
    setExportError('');
    try {
      exportarGrupoExcel(fila);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'No se pudo exportar a Excel.');
    }
  }, []);

  const manejarExportarPdf = useCallback(async (fila: CapturaFila) => {
    setExportError('');
    setExportandoPdfKey(fila.key);
    try {
      await exportarGrupoPdf(fila);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'No se pudo exportar a PDF.');
    } finally {
      setExportandoPdfKey((actual) => (actual === fila.key ? null : actual));
    }
  }, []);

  const columns: ColumnsType<CapturaFila> = useMemo(() => [
    {
      title: 'Seccional / Padre / Hijo',
      dataIndex: 'nombre',
      key: 'nombre',
      width: 340,
      render: (value: string, fila) => (
        <Typography.Text strong={!!fila.children?.length}>{value}</Typography.Text>
      ),
    },
    { title: 'Capturas', dataIndex: 'cantidad', key: 'cantidad', width: 95 },
    { title: 'ID', dataIndex: 'id', key: 'id', width: 90 },
    { title: 'Teléfono', dataIndex: 'telefono', key: 'telefono', width: 130 },
    { title: 'Tipo afiliación', dataIndex: 'tipoafiliacion', key: 'tipoafiliacion', width: 150 },
    { title: 'Municipio', dataIndex: 'municipio', key: 'municipio', width: 150 },
    {
      title: 'Exportar',
      key: 'exportar',
      width: 190,
      render: (_value, fila) => {
        if (!fila.children?.length) return null;
        return (
          <Space size="small">
            <Button
              size="small"
              icon={<FileExcelOutlined />}
              onClick={(event) => {
                event.stopPropagation();
                manejarExportarExcel(fila);
              }}
            >
              Excel
            </Button>
            <Button
              size="small"
              icon={<FilePdfOutlined />}
              loading={exportandoPdfKey === fila.key}
              onClick={(event) => {
                event.stopPropagation();
                void manejarExportarPdf(fila);
              }}
            >
              PDF
            </Button>
          </Space>
        );
      },
    },
  ], [exportandoPdfKey, manejarExportarExcel, manejarExportarPdf]);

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
      } catch (err) {
        if (!controller.signal.aborted) {
          setData([]);
          setError(err instanceof Error ? err.message : 'No se pudieron cargar las capturas.');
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
      {error && (
        <Alert
          type="error"
          showIcon
          title="Error al cargar capturas"
          description={error}
          action={<Button onClick={() => setIntento((value) => value + 1)}>Reintentar</Button>}
        />
      )}
      {exportError && (
        <Alert
          type="error"
          showIcon
          closable
          title="Error al exportar"
          description={exportError}
          onClose={() => setExportError('')}
          style={{ marginTop: 12 }}
        />
      )}
      <Segmented<'tabla' | 'arbol'>
        value={vista}
        onChange={setVista}
        options={[
          { label: 'Tabla por seccional', value: 'tabla' },
          { label: 'Árbol desde padres', value: 'arbol' },
        ]}
        style={{ marginTop: 16 }}
      />
      {vista === 'arbol' ? (
        <Spin spinning={loading} tip="Cargando todas las páginas de personas...">
          <CapturasArbol data={data} />
        </Spin>
      ) : (
        <Table<CapturaFila>
          columns={columns}
          dataSource={data}
          loading={{ spinning: loading, tip: 'Cargando todas las páginas de personas...' }}
          pagination={false}
          expandable={{ defaultExpandAllRows: false, indentSize: 24 }}
          scroll={{ x: 1160 }}
          locale={{ emptyText: error ? 'No se pudieron cargar los registros.' : 'No hay capturas para mostrar.' }}
          style={{ marginTop: 16 }}
        />
      )}
    </section>
  );
};

export default Capturas;
