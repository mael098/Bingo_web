import React from 'react';
import { Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';

type Registro = {
  key: string;
  nombre: string;
  correo: string;
  rol: string;
  estado: 'Activo' | 'Inactivo';
  ingreso: string;
};

const columns: ColumnsType<Registro> = [
  {
    title: 'Nombre',
    dataIndex: 'nombre',
    key: 'nombre',
  },
  {
    title: 'Correo',
    dataIndex: 'correo',
    key: 'correo',
  },
  {
    title: 'Rol',
    dataIndex: 'rol',
    key: 'rol',
  },
  {
    title: 'Estado',
    dataIndex: 'estado',
    key: 'estado',
    render: (estado) => (
      <Tag color={estado === 'Activo' ? 'green' : 'volcano'}>{estado}</Tag>
    ),
  },
  {
    title: 'Ingreso',
    dataIndex: 'ingreso',
    key: 'ingreso',
  },
];

const data: Registro[] = [
  {
    key: '1',
    nombre: 'Ana Torres',
    correo: 'ana.torres@empresa.com',
    rol: 'Admin',
    estado: 'Activo',
    ingreso: '12/01/2024',
  },
  {
    key: '2',
    nombre: 'Luis Ortega',
    correo: 'luis.ortega@empresa.com',
    rol: 'Operador',
    estado: 'Activo',
    ingreso: '18/02/2024',
  },
  {
    key: '3',
    nombre: 'Mariana Ruiz',
    correo: 'mariana.ruiz@empresa.com',
    rol: 'Supervisor',
    estado: 'Inactivo',
    ingreso: '07/03/2024',
  },
  {
    key: '4',
    nombre: 'Carlos Rojas',
    correo: 'carlos.rojas@empresa.com',
    rol: 'Operador',
    estado: 'Activo',
    ingreso: '22/03/2024',
  },
];

const Listado: React.FC = () => {
  return (
    <section>
      <Typography.Title level={3} style={{ margin: 0 }}>
        Listado de usuarios
      </Typography.Title>
      <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
        Consulta rapida del estado y rol de cada usuario registrado.
      </Typography.Paragraph>
      <Table
        columns={columns}
        dataSource={data}
        pagination={{ pageSize: 5 }}
        style={{ marginTop: 16 }}
      />
    </section>
  );
};

export default Listado;
