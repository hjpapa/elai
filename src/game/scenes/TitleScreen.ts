import type { SaveData } from '../../data/schema';
import type { ClassLink } from '../../services/remote';
import { loadLocal, newer, setSaveProfile } from '../../services/save';
import { append, clear, h } from '../../ui/dom';
import { app } from '../app';
import type { TitleScene } from './TitleScene';

// 학급 탭의 유무는 빌드 설정으로 알 수 있어요. 로그인 모듈은 입력과 동시에 준비해요.
const supabaseConfigured = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
type Mode = 'class' | 'local';

/** 게임 엔진을 받는 동안에도 입력·인증할 수 있는 제목 화면. */
export class TitleScreen {
  private readonly dom: HTMLElement;
  private readonly status = h('div', { class: 'note', role: 'status', hidden: true });
  private entering = false;
  private readonly box: HTMLElement;
  private mode: Mode = supabaseConfigured ? 'class' : 'local';

  constructor(private readonly ready: Promise<TitleScene>) {
    this.box = h('div', { class: 'title-box' });
    this.dom = h(
      'div',
      { class: 'title-screen' },
      h('h1', {}, '엘라이 섬'),
      h('div', { class: 'sub' }, 'AI·SW 탐험 RPG'),
      this.box, this.status,
      h('div', { class: 'title-foot' }, h('a', { href: '/teacher.html' }, '선생님 페이지')),
    );
    app.ui.dock.append(this.dom);
    this.render();
    void ready.catch(() => this.loadFailed());
  }

  private loadFailed(): void {
    this.status.hidden = false;
    this.status.replaceChildren('게임을 불러오지 못했어요. ',
      h('button', { class: 'btn', onclick: () => location.reload() }, '다시 열기'));
  }

  private render(): void {
    clear(this.box);
    if (app.demo) {
      setSaveProfile('demo');
      const saved = loadLocal();
      this.box.append(h('h2', {}, '시연 모드'),
        h('button', { class: 'btn primary', onclick: () => this.begin(async () => saved ?? (await import('../rpg/demo')).buildDemoSave(0), null) }, '시연 시작'),
        h('button', { class: 'btn', onclick: () => this.begin(async () => (await import('../rpg/demo')).buildDemoSave(0, saved?.settings), null) }, '처음 상태로 시작'));
      return;
    }
    if (supabaseConfigured) {
      const tab = (m: Mode, label: string) =>
        h(
          'button',
          {
            class: `tab ${this.mode === m ? 'on' : ''}`,
            onclick: () => {
              this.mode = m;
              this.render();
            },
          },
          label,
        );
      this.box.append(h('div', { class: 'tabs', style: 'margin:0' }, tab('class', '학급으로 시작'), tab('local', '이 기기에서 체험')));
    }
    if (this.mode === 'class') this.renderClass();
    else this.renderLocal();
  }

  private renderClass(): void {
    const remote = import('../../services/remote');
    const error = h('div', { class: 'note', 'aria-live': 'polite', style: 'color:#ff9a8f;white-space:pre-line' });
    const code = h('input', { maxlength: 6, placeholder: '학급 코드 6자리', 'aria-label': '학급 코드', autocapitalize: 'characters' }) as HTMLInputElement;
    const nick = h('input', { maxlength: 10, placeholder: '별명', 'aria-label': '별명' }) as HTMLInputElement;
    const pin = h('input', { maxlength: 4, placeholder: '비밀 숫자 4자리', 'aria-label': '비밀 숫자', inputmode: 'numeric', type: 'password', autocomplete: 'off' }) as HTMLInputElement;
    code.addEventListener('input', () => (code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, '')));
    pin.addEventListener('input', () => (pin.value = pin.value.replace(/\D/g, '')));
    const go = h('button', { class: 'btn primary' }, '학급으로 입장');
    const setBusy = (b: boolean) => {
      this.status.hidden = !b;
      this.status.textContent = b ? '학급 정보를 확인하고 있어요.' : '';
      for (const el of this.box.querySelectorAll('button, input')) (el as HTMLButtonElement).disabled = b;
    };
    const startClass = async (link: ClassLink, joinedWithCode = false) => {
      let save: SaveData;
      try {
        const { fetchRemoteSave, ensureFirstSave, refreshUnlocked } = await remote;
        // 코드 입장 때는 이미 열린 장을 받았어요. 장 목록만 실패하면 기존 목록을 써요.
        const [loaded] = await Promise.allSettled([
          fetchRemoteSave(link.studentId),
          joinedWithCode ? undefined : refreshUnlocked(link),
        ]);
        if (loaded.status === 'rejected') throw loaded.reason;
        setSaveProfile(link.studentId);
        save = newer(loadLocal(), loaded.value) ?? (await import('../rpg/state')).freshSave(link.nickname);
        save.nickname = link.nickname;
        if (loaded.value === null) await ensureFirstSave(link.studentId, save);
      } catch {
        // 게임을 시작하면 바로 자동 저장되므로, 조회 실패 시 기기 기록만으로 시작하지 않아요.
        error.textContent = '기록을 불러오지 못했어요.\n다시 시도해 주세요.';
        setBusy(false);
        return;
      }
      await this.begin(save, link, joinedWithCode);
    };
    const enter = async () => {
      if (go.disabled) return;
      error.textContent = '';
      if (code.value.length !== 6) return void (error.textContent = '학급 코드 6자리를 써 주세요.');
      if (!nick.value.trim()) return void (error.textContent = '별명을 써 주세요.');
      if (!/^\d{4}$/.test(pin.value)) return void (error.textContent = '비밀 숫자 4자리를 써 주세요.');
      setBusy(true);
      try {
        const l = await (await remote).joinClass(code.value, nick.value, pin.value);
        await startClass(l, true);
      } catch (e) {
        error.textContent = await import('../../services/supabase').then(m => m.friendlyError(e), () => '인터넷 연결을 확인하고 다시 열어 주세요.');
        setBusy(false);
      }
    };
    go.addEventListener('click', () => void enter());
    pin.addEventListener('keydown', (e) => e.key === 'Enter' && void enter());

    void remote.then(({ loadLink, checkLink }) => {
      const link = loadLink();
      if (!link || !code.isConnected) return;
      const resume = h('button', { class: 'btn primary' }, `이어하기 · ${link.nickname} (${link.className})`);
      resume.disabled = code.disabled;
      resume.addEventListener('click', async () => {
        error.textContent = '';
        setBusy(true);
        try {
          if (await checkLink(link)) return startClass(link);
          error.textContent = '다시 입장해 주세요. (다른 기기에서 들어갔거나 로그인이 끝났어요)';
          code.value = '';
          nick.value = link.nickname;
        } catch (e) {
          error.textContent = await import('../../services/supabase').then(m => m.friendlyError(e), () => '인터넷 연결을 확인하고 다시 열어 주세요.');
        }
        setBusy(false);
      });
      // 학급 탭 아래, 새 입장 칸 위에 둬요.
      code.before(resume, h('div', { class: 'note' }, '다른 학생이라면 아래에 새로 입장해요.'));
    }).catch(() => this.loadFailed());
    append(this.box, [
      code,
      nick,
      pin,
      go,
      h('div', { class: 'note' }, '처음이면 비밀 숫자를 새로 정해요. 다른 기기에서 이어할 때 필요하니 꼭 기억해요.\n실제 이름 대신 별명을 써요.'),
      error,
    ]);
  }

  private renderLocal(): void {
    setSaveProfile(null);
    const saved = loadLocal();
    const input = h('input', { maxlength: 10, placeholder: '별명을 써 주세요', 'aria-label': '별명' }) as HTMLInputElement;
    const error = h('div', { class: 'note', 'aria-live': 'polite' });
    const startNew = async () => {
      const name = input.value.trim();
      if (!name) {
        error.textContent = '별명을 한 글자 이상 써 주세요.';
        input.focus();
        return;
      }
      if (saved && !(await app.ui.confirm(`새로 시작하면 "${saved.nickname}"의 기록이 지워져요.\n그래도 새로 시작할까요?`, '새로 시작', '취소'))) return;
      await this.begin(async () => (await import('../rpg/state')).freshSave(name), null);
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') void startNew();
    });
    append(this.box, [
      saved ? h('button', { class: 'btn primary', onclick: () => this.begin(saved, null) }, `이어하기 · ${saved.nickname} (Lv ${saved.level})`) : null,
      input,
      h('button', { class: `btn ${saved ? '' : 'primary'}`, onclick: () => void startNew() }, '새로 시작하기'),
      h('div', { class: 'note' }, '실제 이름 대신 별명을 써요. 기록은 이 기기에만 저장돼요.'),
      error,
    ]);
  }

  private async begin(save: SaveData | (() => Promise<SaveData>), link: ClassLink | null, hasFreshUnlocks = false): Promise<void> {
    if (this.entering) return;
    this.entering = true;
    for (const control of this.box.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button,input')) control.disabled = true;
    this.status.hidden = false;
    this.status.textContent = '게임을 준비하고 있어요.';
    try {
      const [scene, data] = await Promise.all([this.ready, typeof save === 'function' ? save() : save]);
      scene.begin(data, link, hasFreshUnlocks);
      this.dom.remove();
    } catch {
      this.loadFailed();
    }
  }
}
