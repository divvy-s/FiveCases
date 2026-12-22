import { createRoot } from 'react-dom/client';
import { App, Boundary } from './App';
import './style.css';

const root = document.getElementById('root');
async function start() {
  if (!root) return;
  const host = createRoot(root);
  if (window.parent !== window) {
    try {
      const { view } = await import('@forge/bridge');
      void view.theme.enable().catch(() => undefined);
      // Browser context selects the presentation only. No issue data goes into invoke.
      const context = await view.getContext();
      host.render(<Boundary><App related={context.moduleKey === 'practice-decision'} /></Boundary>);
    } catch {
      host.render(<main><h1>Couldn’t load Jira context</h1>
        <p role="alert">Practice is unavailable until Jira can open this view.</p>
        <button onClick={() => location.reload()}>Reload</button></main>);
    }
    return;
  }
  host.render(<Boundary><App /></Boundary>);
}
void start();
