import { createRoot } from 'react-dom/client'
import App from './App'
import { storeInvite } from './invite'
import './index.css'
const invite = new URLSearchParams(location.hash.slice(1)).get('invite')
if (invite) { storeInvite(invite); history.replaceState(null, '', location.pathname) }
createRoot(document.getElementById('root')!).render(<App />)
