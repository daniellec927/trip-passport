import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fonts are bundled (not loaded from Google) so the app works offline from the first launch.
import '@fontsource-variable/fraunces/opsz.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/caveat/latin-500.css'
import '@fontsource/caveat/latin-700.css'
import '@fontsource/abril-fatface/latin-400.css'
import '@fontsource/special-elite/latin-400.css'
// Korean and Japanese partners for each look (about 5.6 MB, cached for offline with the app).
// Each one only downloads when Korean or Japanese text is on screen, since the English fonts come first.
import '@fontsource/gaegu/korean-400.css'
import '@fontsource/gaegu/korean-700.css'
import '@fontsource/yomogi/japanese-400.css'
import '@fontsource/nanum-myeongjo/korean-800.css'
import '@fontsource/shippori-mincho/japanese-800.css'
import '@fontsource/black-han-sans/korean-400.css'
import '@fontsource/dela-gothic-one/japanese-400.css'
import './styles/global.css'
import App from './App'

// Ask Safari not to evict IndexedDB data (honored for home-screen apps).
navigator.storage?.persist?.().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
