import React, { useEffect, useState } from 'react';
import { Table, Typography, Avatar, Spin, Alert } from 'antd';
import type { ColumnsType } from 'antd/es/table';

type Afiliado = {
  key: string;
  nombre: string;
  paterno: string;
  materno: string;
  telefono: string;
  tipoafiliacion: string;
  seccional: string;
  municipio: string;
  foto: string;
};

const columns: ColumnsType<Afiliado> = [
  {
    title: 'Foto',
    dataIndex: 'foto',
    key: 'foto',
    render: (foto: string) => (
      <Avatar src={foto ? `https://notasdeinteres.icu${foto}` : undefined} size={48} />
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
];

const Listado: React.FC = () => {
  const [data, setData] = useState<Afiliado[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    const fetchAfiliados = async () => {
      try {
        const token = import.meta.env.VITE_API_TOKEN;
        
        if (!token) {
          throw new Error('Token no configurado. Verifica el archivo .env y reinicia el servidor.');
        }
        
        console.log('Token cargado:', token ? `${token.substring(0, 10)}...` : 'NO ENCONTRADO');
        
        const response = await fetch('https://notasdeinteres.icu/api/afiliados?populate=foto_frente', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });
        
        if (!response.ok) {
          const errorText = await response.text();
          console.error('Error response:', errorText);
          throw new Error(`Error ${response.status}: Verifica que el token sea correcto`);
        }
        
        const result = await response.json();
        
        if (result.error) {
          throw new Error(result.error.message || 'Error al cargar datos');
        }
        
        if (!result.data) {
          throw new Error('No se encontraron datos');
        }
        
        const afiliados: Afiliado[] = result.data.map((item: any) => ({
          key: item.documentId || item.id,
          nombre: item.nombre || '',
          paterno: item.paterno || '',
          materno: item.materno || '',
          telefono: item.telefono || '',
          tipoafiliacion: item.tipoafiliacion || '',
          seccional: item.seccional || '',
          municipio: item.municipio || '',
          foto: item.foto_frente?.formats?.thumbnail?.url || '',
        }));
        
        setData(afiliados);
        setError('');
      } catch (error) {
        console.error('Error al cargar afiliados:', error);
        setError(error instanceof Error ? error.message : 'Error desconocido');
      } finally {
        setLoading(false);
      }
    };

    fetchAfiliados();
  }, []);

  return (
    <section>
      <Typography.Title level={3} style={{ margin: 0 }}>
        Listado de Afiliados
      </Typography.Title>
      <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
        Consulta rápida de afiliados registrados.
      </Typography.Paragraph>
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
          pagination={{ pageSize: 10 }}
          style={{ marginTop: 16 }}
        />
      </Spin>
    </section>
  );
};

export default Listado;
