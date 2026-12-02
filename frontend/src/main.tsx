import { render } from 'preact';
import { App } from './App';
import { followGoalTheme } from './theme';
import './styles/tokens.css';
import './styles/app.css';

// Ponto de entrada: aplica a cor do tipo de meta e monta o app na div do index.html
followGoalTheme();
render(<App />, document.getElementById('app')!);
