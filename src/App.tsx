import React, { useState } from 'react';
import { LaptopOutlined, MenuOutlined, NotificationOutlined, UserOutlined } from '@ant-design/icons';
import type { MenuProps } from 'antd';
import { Layout, Menu, theme } from 'antd';
import { Outlet } from "react-router-dom";

const { Header, Content, Sider } = Layout;

const items1: MenuProps['items'] = ['1', '2', '3'].map((key) => ({
  key,
  label: `nav ${key}`,
}));

const items2: MenuProps['items'] = [UserOutlined, LaptopOutlined, NotificationOutlined].map(
  (icon, index) => {
    const key = String(index + 1);

    const isUsers = key === '1';
    const label = isUsers ? 'Usuarios' : `subnav ${key}`;
    const childrenCount = isUsers ? 2 : 4;

    return {
      key: `sub${key}`,
      icon: React.createElement(icon),
      label,
      children: Array.from({ length: childrenCount }).map((_, j) => {
        const subKey = index * 4 + j + 1;
        return {
          key: subKey,
          label: subKey === 1 ? 'Listado' : `option${subKey}`,
        };
      }),
    };
  },
);

const App: React.FC = () => {
  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <Layout>
      <Header
        style={{
          display: 'flex',
          alignItems: 'center',
          padding: 0,
          background: 'linear-gradient(90deg, #ffb347 0%, #ff7a18 100%)',
        }}
      >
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
        <Menu
          theme="dark"
          mode="horizontal"
          defaultSelectedKeys={['2']}
          items={items1}
          style={{ flex: 1, minWidth: 0, background: 'transparent' }}
        />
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
              defaultSelectedKeys={['1']}
              defaultOpenKeys={['sub1']}
              style={{ height: '100%' }}
              items={items2}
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
