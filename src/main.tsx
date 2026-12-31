import '@fontsource-variable/fraunces/wght.css';
import '@fontsource-variable/figtree/wght.css';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { session } from './ui/session';
import './ui/styles.css';

const root = document.getElementById('root');
const stage = document.getElementById('stage');
if (root && stage) {
  createRoot(root).render(<App />);
  session.start(stage).catch((error: unknown) => {
    console.error(error);
    stage.innerHTML = '<p class="no-graphics">Long Train Home needs WebGL to draw the train. Try turning on hardware acceleration in your browser settings, or use another browser.</p>';
  });
}
