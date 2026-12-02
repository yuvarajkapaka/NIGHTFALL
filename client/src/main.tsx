import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { isBackgroundId } from './fx/backgrounds';
import { initSound } from './fx/sound';
import './net/api'; // opens the socket and restores a saved seat
import './styles/index.css';
import { usePrefs } from './store/usePrefs';

initSound();

// ?bg=noir|forest|gothic|smoke|village picks a background (handy for demos and share links).
const bg = new URLSearchParams(location.search).get('bg');
if (isBackgroundId(bg)) usePrefs.getState().set({ background: bg });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
