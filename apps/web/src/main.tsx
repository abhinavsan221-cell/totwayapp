import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { StudioProvider } from './store/StudioContext';
import './styles/index.css';

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root container #root not found.');
}

createRoot(rootEl).render(
  <React.StrictMode>
    <StudioProvider>
      <App />
    </StudioProvider>
  </React.StrictMode>
);
