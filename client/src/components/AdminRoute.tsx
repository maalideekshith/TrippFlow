import { Navigate, Outlet } from "react-router-dom";
import { useSelector } from "react-redux";
import type { RootState } from "../redux/store";

const AdminRoute = () => {
  const { user } = useSelector(
    (state: RootState) => state.auth
  );

  if (!user || user.isGuest || user.role !== "ADMIN") {
    return <Navigate to="/home" replace />;
  }

  return <Outlet />;
};

export default AdminRoute;