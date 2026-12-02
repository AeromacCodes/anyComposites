import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { initReveal } from './reveal'
import { initSmoothScroll } from './smoothScroll'
import 'lenis/dist/lenis.css'

// a refresh always starts the site from the beginning (top of the landing film), not where the visitor was
if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
{
  const h = window.location.hash;
  if (h && h !== '#about-us' && h !== '#careers') {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  window.scrollTo(0, 0);
  window.addEventListener('pageshow', () => window.scrollTo(0, 0));
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ color: 'red', padding: '50px', background: 'black', height: '100vh', width: '100vw', boxSizing: 'border-box' }}>
          <h1>React Crashed!</h1>
          <pre style={{ whiteSpace: 'pre-wrap' }}>{this.state.error?.toString()}</pre>
          <pre style={{ whiteSpace: 'pre-wrap', marginTop: '20px' }}>{this.state.error?.stack}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)

initReveal()
initSmoothScroll()
