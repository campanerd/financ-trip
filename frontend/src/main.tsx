import { render } from 'preact';
import { App } from './App';

// Ponto de entrada: monta o app na div do index.html
render(<App />, document.getElementById('app')!);
