import React from 'react';
import ReactDOM from 'react-dom/client';
import StaffApp from './StaffApp';
import { StudioProvider } from './store/StudioContext';
import { installZoomLock } from './utils/zoomLock';
import './styles/index.css';

installZoomLock();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <StudioProvider portalMode="staff">
      <StaffApp />
    </StudioProvider>
  </React.StrictMode>
);
