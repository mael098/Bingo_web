import { useState } from 'react';
import { Alert, Button, Card, Progress, Space, Table, Typography, Upload } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import { importarSecciones, leerArchivo } from './importacion';
import type { FilaImportacion } from './importacion';
import { getSession } from './session';

export default function Importacion() {
  const [filas, setFilas] = useState<FilaImportacion[]>([]);
  const [archivo, setArchivo] = useState('');
  const [leyendo, setLeyendo] = useState(false);
  const [importando, setImportando] = useState(false);
  const [error, setError] = useState('');
  const [terminado, setTerminado] = useState(false);
  const [avance, setAvance] = useState({ completadas: 0, creadas: 0, actualizadas: 0 });

  async function seleccionar(file: File) {
    setLeyendo(true);
    setError('');
    setTerminado(false);
    setFilas([]);
    setArchivo(file.name);
    setAvance({ completadas: 0, creadas: 0, actualizadas: 0 });
    try {
      setFilas(await leerArchivo(file));
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo leer el archivo.');
    } finally {
      setLeyendo(false);
    }
  }

  async function importar() {
    setImportando(true);
    setError('');
    setTerminado(false);
    setAvance({ completadas: 0, creadas: 0, actualizadas: 0 });
    try {
      const jwt = getSession()?.jwt;
      if (!jwt) throw new Error('Inicia sesión nuevamente para importar.');
      await importarSecciones(filas, jwt, (completadas, creadas, actualizadas) => {
        setAvance({ completadas, creadas, actualizadas });
      });
      setTerminado(true);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo completar la importación.');
    } finally {
      setImportando(false);
    }
  }

  return (
    <section>
      <Typography.Title level={3} style={{ margin: 0 }}>Importación</Typography.Title>
      <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
        Sube un Excel (.xlsx, primera hoja) o CSV. La primera columna es sección y la segunda es votantes.
        Puedes incluir los encabezados seccion y votantes. Las secciones existentes se actualizarán y las nuevas se darán de alta.
      </Typography.Paragraph>
      <Card>
        <Space orientation="vertical" style={{ width: '100%' }} size="middle">
          <Upload accept=".xlsx,.csv,.cvs" maxCount={1} showUploadList={false} disabled={leyendo || importando}
            beforeUpload={(file) => { void seleccionar(file); return false; }}>
            <Button icon={<UploadOutlined />} loading={leyendo} disabled={importando}>Seleccionar archivo</Button>
          </Upload>
          {archivo && <Typography.Text>{archivo}</Typography.Text>}
          {error && <Alert type="error" showIcon title="Importación detenida" description={`${error} ${avance.completadas ? `Se guardaron ${avance.completadas} filas; no se deshicieron esos cambios.` : ''}`} />}
          {filas.length > 0 && <>
            <Typography.Text>{filas.length} secciones listas para importar.</Typography.Text>
            <Table<FilaImportacion> rowKey="fila" dataSource={filas} loading={leyendo} scroll={{ x: true }}
              pagination={{ pageSize: 10 }} columns={[
                { title: 'Sección', dataIndex: 'seccion' },
                { title: 'Votantes', dataIndex: 'votantes' },
              ]} />
            <Button type="primary" loading={importando} disabled={leyendo || terminado} onClick={() => void importar()}>
              {error ? 'Reintentar importación' : 'Importar secciones'}
            </Button>
          </>}
          {(importando || avance.completadas > 0) && <>
            <Progress percent={filas.length ? Math.round(avance.completadas / filas.length * 100) : 0}
              status={error ? 'exception' : terminado ? 'success' : 'active'} />
            <Typography.Text>{avance.creadas} creadas · {avance.actualizadas} actualizadas</Typography.Text>
          </>}
          {terminado && <Alert type="success" showIcon title="Importación completada" />}
        </Space>
      </Card>
    </section>
  );
}
