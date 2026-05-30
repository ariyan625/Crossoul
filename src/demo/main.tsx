import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import DemoApp from './DemoApp'
import './vibes.css'

const el = document.getElementById('demo-root')
if (el) createRoot(el).render(<StrictMode><DemoApp /></StrictMode>)
