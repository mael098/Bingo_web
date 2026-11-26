import React, { useEffect, useState } from 'react';
import { Alert, Button, Card, Form, InputNumber, Space, Spin, Typography } from 'antd';
import {
  CONFIGURACION_DEFAULT,
  cargarPersistencia,
  guardarPersistencia,
} from './persistencia';
import type { ConfiguracionPersistencia } from './persistencia';

const Configuracion: React.FC = () => {
  const [form] = Form.useForm<ConfiguracionPersistencia>();
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const cargar = async () => {
      try {
        setCargando(true);
        const config = await cargarPersistencia(controller.signal);
        if (controller.signal.aborted) return;
        form.setFieldsValue(config);
        setError('');
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'No se pudo cargar la configuración.');
      } finally {
        if (!controller.signal.aborted) setCargando(false);
      }
    };
    void cargar();
    return () => controller.abort();
  }, [form]);

  const guardar = async (valores: ConfiguracionPersistencia) => {
    try {
      setGuardando(true);
      setError('');
      setMensajeExito('');
      const { config, destino } = await guardarPersistencia(valores);
      form.setFieldsValue(config);
      setMensajeExito(
        destino === 'archivo'
          ? 'Configuración guardada en persistencia.json. Los nuevos valores se aplicarán en el próximo refresco de Listado.'
          : 'Configuración guardada en este navegador. Los nuevos valores se aplicarán en el próximo refresco de Listado.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la configuración.');
    } finally {
      setGuardando(false);
    }
  };

  const restablecer = async () => {
    await guardar(CONFIGURACION_DEFAULT);
  };

  return (
    <section style={{ maxWidth: 640 }}>
      <Typography.Title level={3} style={{ margin: 0 }}>
        Configuración
      </Typography.Title>
      <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
        Define los porcentajes de las gráficas y el intervalo de refresco de la página Listado.
        Los cambios se guardan en <code>persistencia.json</code> y se aplican en el próximo refresco.
      </Typography.Paragraph>

      <Card style={{ marginTop: 16 }}>
        <Spin spinning={cargando} tip="Cargando configuración...">
          <Space orientation="vertical" style={{ width: '100%' }} size="middle">
            {error && <Alert type="error" showIcon title={error} />}
            {mensajeExito && <Alert type="success" showIcon title={mensajeExito} />}

            <Form<ConfiguracionPersistencia>
              form={form}
              layout="vertical"
              initialValues={CONFIGURACION_DEFAULT}
              onFinish={(valores) => void guardar(valores)}
            >
              <Form.Item
                label="Meta de promoción (%)"
                name="metaPromocion"
                extra="Porcentaje del peso electoral usado para calcular la Meta de promoción (por defecto: 60%)."
                rules={[
                  { required: true, message: 'Ingresa el porcentaje de Meta de promoción.' },
                  { type: 'number', min: 0, max: 100, message: 'Debe estar entre 0 y 100.' },
                ]}
              >
                <InputNumber min={0} max={100} precision={2} suffix="%" style={{ width: '100%' }} />
              </Form.Item>

              <Form.Item
                label="Meta de votación (%)"
                name="metaVotacion"
                extra="Porcentaje del peso electoral usado para calcular la Meta de votación (por defecto: 30%)."
                rules={[
                  { required: true, message: 'Ingresa el porcentaje de Meta de votación.' },
                  { type: 'number', min: 0, max: 100, message: 'Debe estar entre 0 y 100.' },
                ]}
              >
                <InputNumber min={0} max={100} precision={2} suffix="%" style={{ width: '100%' }} />
              </Form.Item>

              <Form.Item
                label="Refresco de Listado (segundos)"
                name="refrescoSegundos"
                extra="Cada cuántos segundos se actualizan automáticamente las gráficas de Listado (por defecto: 12 s)."
                rules={[
                  { required: true, message: 'Ingresa el intervalo de refresco.' },
                  { type: 'number', min: 1, max: 3600, message: 'Debe estar entre 1 y 3600 segundos.' },
                ]}
              >
                <InputNumber min={1} max={3600} precision={0} suffix="s" style={{ width: '100%' }} />
              </Form.Item>

              <Form.Item style={{ marginBottom: 0 }}>
                <Space wrap>
                  <Button type="primary" htmlType="submit" loading={guardando} disabled={cargando}>
                    Guardar configuración
                  </Button>
                  <Button onClick={() => void restablecer()} disabled={cargando || guardando}>
                    Restablecer valores por defecto
                  </Button>
                </Space>
              </Form.Item>
            </Form>
          </Space>
        </Spin>
      </Card>
    </section>
  );
};

export default Configuracion;
