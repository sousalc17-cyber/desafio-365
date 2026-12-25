import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/screens.css';
import './styles/shell.css';
import { iniciarApp } from './ui/app';

const raiz = document.getElementById('app');

if (raiz) {
  iniciarApp(raiz);
}

document.documentElement.dataset.app = 'pronto';
