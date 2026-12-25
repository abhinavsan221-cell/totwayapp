import React from 'react';
import ReactDOM from 'react-dom/client';
import AdminApp from './AdminApp';
import { StudioProvider } from './store/StudioContext';
import { installZoomLock } from './utils/zoomLock';
import './styles/index.css';

installZoomLock();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <StudioProvider portalMode="admin">
      <AdminApp />
    </StudioProvider>
  </React.StrictMode>
);
