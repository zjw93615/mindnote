import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { ConfigProvider, App as AntApp } from 'antd';
import Login from './pages/Login';
import Register from './pages/Register';
import Notebooks from './pages/Notebooks';
import Editor from './pages/Editor';
import { useAuthStore } from './store/authStore';
import { themeConfig } from './theme/themeConfig';

const ProtectedRoute = () => {
  const token = useAuthStore((state) => state.accessToken);
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
};

function App() {
  return (
    <ConfigProvider theme={themeConfig}>
      <AntApp>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/notebooks" element={<Notebooks />} />
              <Route path="/editor/:id" element={<Editor />} />
              <Route path="/" element={<Navigate to="/notebooks" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AntApp>
    </ConfigProvider>
  );
}

export default App;
