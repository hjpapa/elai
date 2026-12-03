import './ui/styles.css';
import { app, isDemoSearch } from './game/app';
import { TitleScreen } from './game/scenes/TitleScreen';
import { UI } from './ui/ui';

app.demo = isDemoSearch(location.search);
app.ui = new UI(document.getElementById('ui')!);
const ready = import('./main').then(game => game.titleReady);
if (new URLSearchParams(location.search).has('gallery')) {
  void ready.catch(() => app.ui.toast('그림을 불러오지 못했어요. 다시 열어 주세요.'));
} else {
  new TitleScreen(ready);
}
