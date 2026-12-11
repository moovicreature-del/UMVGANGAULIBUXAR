import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import SchoolPortalRoot from './SchoolPortalRoot5.tsx';
import './schoolPortal.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SchoolPortalRoot />
  </StrictMode>
);
