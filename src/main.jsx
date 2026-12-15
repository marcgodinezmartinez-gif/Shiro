import React from 'react';
import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import './styles.css';
import App from './App.jsx';
import { registerSW } from './pwa.jsx';
registerSW();
createRoot(document.getElementById('root')).render(<><App /><Analytics /></>);
