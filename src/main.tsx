import { render } from 'preact';
import { App } from './app/App';
import { preloadWindowApi } from './lib/tauri/window';
import '@fontsource-variable/nunito/wght.css';
import './styles/tokens.css';
import './styles/app.css';

const root = document.getElementById('root');
if (!root) throw new Error('#root introuvable');

preloadWindowApi();

render(<App />, root);
