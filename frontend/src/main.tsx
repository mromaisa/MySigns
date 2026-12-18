import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
const invite = new URLSearchParams(location.hash.slice(1)).get('invite')
if (invite) { sessionStorage.setItem('invite', invite); history.replaceState(null, '', location.pathname) }
createRoot(document.getElementById('root')!).render(<App />)
