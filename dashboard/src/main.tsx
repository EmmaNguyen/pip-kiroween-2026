import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import Welcome from './Welcome.tsx'

// "/" is the public welcome page with the live summary; "/dashboard" is the full
// dashboard, which needs the read token.
const isDashboard = /^\/dashboard\/?$/.test(window.location.pathname)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isDashboard ? <App /> : <Welcome />}
  </StrictMode>,
)
