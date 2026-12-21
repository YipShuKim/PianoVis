import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { installGlobalErrorHandlers } from './utils/clientErrorLogger';
import {
  installModulePreloadErrorHandler,
  registerServiceWorker,
} from './utils/modulePreload';
import './styles/app.css';

installGlobalErrorHandlers();
installModulePreloadErrorHandler();
registerServiceWorker();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
