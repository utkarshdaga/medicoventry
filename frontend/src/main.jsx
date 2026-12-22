import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './index.css'
import App from './App.jsx'
import { ready } from './lib/transport'

// In the web demo this sets up the in-browser database first (index.html shows
// a loading screen meanwhile); in the desktop app it resolves immediately.
ready()
  .then(() => {
    createRoot(document.getElementById('root')).render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  })
  .catch((err) => {
    document.getElementById('boot-status').textContent =
      `Could not start the demo: ${err.message}. Try a recent version of Chrome, Edge, Firefox or Safari.`
  })
