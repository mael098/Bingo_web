import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import 'antd/dist/reset.css' // ✅ Ant Design v5
import './index.css'


import App from './App.tsx'
import Login from './Login.tsx'    // crea este archivo en src/
import RequireAuth from './RequireAuth.tsx'


const router = createBrowserRouter([
  { path: "/login", element: <Login /> },
  {
    element: <RequireAuth />,
    children: [{ path: "/", element: <App /> }],
  },
]);


createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
);
