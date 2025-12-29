import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import 'antd/dist/reset.css' // ✅ Ant Design v5
import './index.css'


import App from './App.tsx'
import Login from './Login.tsx'    // crea este archivo en src/
import RequireAuth from './RequireAuth.tsx'
import Listado from './Listado.tsx'
import Ubicaciones from './Ubicaciones.tsx'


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
        ],
      },
    ],
  },
]);


createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
);
