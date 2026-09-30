import { Navigate, Outlet } from "react-router-dom";
import { getSession } from "./session";

export default function RequireAuth() {
  return getSession() ? <Outlet /> : <Navigate to="/login" replace />;
}
