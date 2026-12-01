import { render } from 'preact';
import { App } from './App';
import './styles/tokens.css';
import './styles/app.css';

// Ponto de entrada: monta o app na div do index.html
render(<App />, document.getElementById('app')!);
