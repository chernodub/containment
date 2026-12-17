import './style.css';
import {app, el, mountShell} from './ui/shell';
import {showStartup} from './ui/loading/Startup';
import {syncAssetCache} from './ui/loading/assetCache';

// Paint a functional loading screen while the engine bundle is in flight.
mountShell();
const startup = showStartup();
try {
  await syncAssetCache();
  const {bootstrap} = await import('./ui/application');
  await bootstrap(startup);
} catch (error) {
  if (!document.getElementById('system-retry')) {
    app.innerHTML = '<div id="loading" role="alert">Loading interrupted. Check your connection.<button id="system-retry">Try again</button></div>';
    el('system-retry').addEventListener('click', () => location.reload());
  }
  console.error(error);
}
