import React, { useState } from 'react';
import { IdcardOutlined, MenuOutlined, UserOutlined } from '@ant-design/icons';
import type { MenuProps } from 'antd';
import { Layout, Menu, theme, Button } from 'antd';
import { Outlet, useLocation, useNavigate } from "react-router-dom";

const { Header, Content, Sider } = Layout;

const items2: MenuProps['items'] = [UserOutlined, IdcardOutlined].map((icon, index) => {
    const key = String(index + 1);

    const isUsers = key === '1';
    const label = isUsers ? 'Usuarios' : 'Credenciales';
    const children = isUsers
      ? [
          { key: '/listado', label: 'Listado' },
          { key: '/ubicaciones', label: 'Ubicaciones' },
        ]
      : [
          { key: 'option5', label: 'option5' },
          { key: 'option6', label: 'option6' },
        ];

    return {
      key: `sub${key}`,
      icon: React.createElement(icon),
      label,
      children,
    };
  },
);

const App: React.FC = () => {
  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken();
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const selectedKeys = [location.pathname];

  return (
    <Layout>
      <Header
        style={{
          display: 'flex',
          alignItems: 'center',
          padding: 0,
          background: 'linear-gradient(90deg, #ffb347 0%, #ff7a18 100%)',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Abrir menu' : 'Cerrar menu'}
            style={{
              width: 40,
              height: 40,
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              color: '#fff',
              fontSize: 18,
              marginRight: 8,
              padding: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              lineHeight: 1,
            }}
          >
            <MenuOutlined />
          </button>
          <div className="demo-logo" />
        </div>
        <Button
          type="text"
          onClick={() => {
            // Implement actual logout logic here, e.g., clearing tokens
            navigate('/login');
          }}
          style={{
            color: '#fff',
            marginRight: '16px',
          }}
        >
          Salir
        </Button>
        
      </Header>
      <div style={{ padding: 0 }}>
        <Layout
          style={{ padding: '24px 0', background: colorBgContainer, borderRadius: borderRadiusLG }}
        >
          <Sider
            style={{ background: colorBgContainer }}
            width={200}
            collapsible
            collapsed={collapsed}
            onCollapse={(value) => setCollapsed(value)}
            trigger={null}
            breakpoint="lg"
            collapsedWidth={0}
          >
            <Menu
              mode="inline"
              selectedKeys={selectedKeys}
              defaultOpenKeys={['sub1']}
              style={{ height: '100%' }}
              items={items2}
              onClick={({ key }) => {
                if (typeof key === 'string' && key.startsWith('/')) {
                  navigate(key);
                }
              }}
            />
          </Sider>
          <Content style={{ padding: "0 24px", minHeight: 280 }}>
               <Outlet />
          </Content>
        </Layout>
      </div>
    </Layout>
  );
};

export default App;
