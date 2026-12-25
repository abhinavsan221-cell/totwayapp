import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { StudioProvider } from './store/StudioContext';
import { installZoomLock } from './utils/zoomLock';
import './styles/index.css';

installZoomLock();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <StudioProvider portalMode="chooser">
      <App />
    </StudioProvider>
  </React.StrictMode>
);
