import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initSound } from './fx/sound';
import './net/api'; // opens the socket and restores a saved seat
import './styles/index.css';

initSound();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
