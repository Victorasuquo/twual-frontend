import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App'
import { installLinkInterceptor } from './lib/router'
import { PwaPrompts, captureInstallPrompt, registerPwa } from './landing/PwaPrompts'

installLinkInterceptor()
captureInstallPrompt()
registerPwa()
createRoot(document.getElementById('root')!).render(<StrictMode><App /><PwaPrompts /></StrictMode>)
