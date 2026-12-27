import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './App.tsx';
import { ToastProvider } from './components/toast.tsx';
import './index.css';
import { ApiError } from './lib/api.ts';
import { SessionProvider } from './lib/session.tsx';

const client = new QueryClient({ defaultOptions: { queries: { staleTime: 20_000, retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500) } } });
createRoot(document.getElementById('root')!).render(
  <StrictMode><QueryClientProvider client={client}><MotionConfig reducedMotion="user"><BrowserRouter><ToastProvider><SessionProvider><App /></SessionProvider></ToastProvider></BrowserRouter></MotionConfig></QueryClientProvider></StrictMode>,
);
