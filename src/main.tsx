import { StrictMode } from 'react'
import { ConfigProvider, theme } from 'antd'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import 'antd/dist/reset.css' // ✅ Ant Design v5
import './index.css'


import App from './App.tsx'
import Login from './Login.tsx'    // crea este archivo en src/
import RequireAuth from './RequireAuth.tsx'
import Listado from './Listado.tsx'
import Ubicaciones from './Ubicaciones.tsx'
import Bingo from './Bingo.tsx'
import Capturas from './Capturas.tsx'
import Importacion from './Importacion.tsx'
import Configuracion from './Configuracion.tsx'
import ManejoUsuarios from './ManejoUsuarios.tsx'


const router = createBrowserRouter([
  { path: "/login", element: <Login /> },
  {
    element: <RequireAuth />,
    children: [
      {
        path: "/",
        element: <App />,
        children: [
          { index: true, element: <Navigate to="/listado" replace /> },
          { path: "listado", element: <Listado /> },
          { path: "ubicaciones", element: <Ubicaciones /> },
          { path: "bingo", element: <Bingo /> },
          { path: "capturas", element: <Capturas /> },
          { path: "importacion", element: <Importacion /> },
          { path: "configuracion", element: <Configuracion /> },
          { path: "manejo-de-usuarios", element: <ManejoUsuarios /> },
        ],
      },
    ],
  },
]);


createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConfigProvider theme={{
      algorithm: theme.darkAlgorithm,
      token: {
        colorPrimary: '#e600a9',
        colorInfo: '#e600a9',
        colorBgBase: '#000000',
        colorBgLayout: '#000000',
        colorBgContainer: '#0a0a0a',
        colorBgElevated: '#141014',
        colorBorder: '#c02691',
        colorBorderSecondary: '#702052',
        colorText: '#f5f0f5',
        colorTextSecondary: '#cfc3cf',
        colorTextPlaceholder: '#a99aa9',
        colorTextDisabled: '#8c808c',
        colorLink: '#ff80d5',
        colorLinkHover: '#ffb3e6',
        colorPrimaryText: '#ff80d5',
      },
      components: {
        Layout: { headerBg: '#080808', siderBg: '#0a0a0a' },
        Menu: { itemSelectedBg: '#360b29', itemSelectedColor: '#ff9dde' },
        Button: { primaryColor: '#ffffff' },
        Table: { headerBg: '#1c0b17', rowHoverBg: '#240c1c' },
      },
    }}>
      <RouterProvider router={router} />
    </ConfigProvider>
  </StrictMode>
);
