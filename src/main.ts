import './ui/styles.css';
import { GameApp } from './ui/app';

const mountEl = document.getElementById('app');
if (mountEl) {
  new GameApp(mountEl);
}
