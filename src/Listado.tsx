import React, { useEffect, useState } from 'react';
import { Table, Typography, Avatar, Spin, Alert, Radio, Button, Input } from 'antd';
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

type AfiliadoApiItem = {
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
  const [filtroSeleccionado, setFiltroSeleccionado] = useState<string>('tipo');
  const [textoBusqueda, setTextoBusqueda] = useState('');
  const [textoFiltro, setTextoFiltro] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    const fetchAfiliados = async () => {
      try {
        const token = import.meta.env.VITE_API_TOKEN;
        
        if (!token) {
          throw new Error('Token no configurado. Verifica el archivo .env y reinicia el servidor.');
        }
        
        console.log('Token cargado:', token ? `${token.substring(0, 10)}...` : 'NO ENCONTRADO');
        
        const filtroCampo =
          filtroSeleccionado === 'tipo'
            ? 'tipoafiliacion'
            : filtroSeleccionado === 'seccional'
              ? 'seccional'
              : 'municipio';
        const params = new URLSearchParams({
          'populate': 'foto_frente',
          'pagination[page]': String(page),
          'pagination[pageSize]': String(pageSize),
        });
        if (textoFiltro.trim()) {
          params.set(`filters[${filtroCampo}][$containsi]`, textoFiltro.trim());
        }
        const response = await fetch(`https://notasdeinteres.icu/api/afiliados?${params.toString()}`, {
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
        
        const result: AfiliadosApiResponse = await response.json();
        
        if (result.error) {
          throw new Error(result.error.message || 'Error al cargar datos');
        }
        
        if (!result.data) {
          throw new Error('No se encontraron datos');
        }
        
        const afiliados: Afiliado[] = result.data.map((item) => ({
          key: String(item.documentId ?? item.id ?? ''),
          nombre: item.nombre ?? '',
          paterno: item.paterno ?? '',
          materno: item.materno ?? '',
          telefono: item.telefono ?? '',
          tipoafiliacion: item.tipoafiliacion ?? '',
          seccional: item.seccional ?? '',
          municipio: item.municipio ?? '',
          foto: item.foto_frente?.formats?.thumbnail?.url ?? '',
        }));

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
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 16 }}>
        <fieldset style={{ border: '1px solid #d9d9d9', padding: '8px 12px' }}>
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
          style={{ width: 220 }}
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
        <fieldset style={{ border: '1px solid #d9d9d9', padding: '8px 12px' }}>
          <legend style={{ padding: '0 6px' }}>Formato</legend>
          <Radio.Group>
            <Radio value="pdf">PDF</Radio>
            <Radio value="excel">Excel</Radio>
          </Radio.Group>
        </fieldset>
        <Button>Reportar</Button>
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
