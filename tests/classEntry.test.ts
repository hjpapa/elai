import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaveData } from '../src/data/schema';
import { freshSave } from '../src/game/rpg/state';
import type { TitleScene } from '../src/game/scenes/TitleScene';
import type { ClassLink } from '../src/services/remote';
import { loadLocal, saveLocal, setSaveProfile } from '../src/services/save';

const link: ClassLink = { studentId: 'stu-1', nickname: '별빛', className: '테스트', unlocked: [] };
const remote = {
  loadLink: vi.fn<() => ClassLink | null>(),
  joinClass: vi.fn(async () => link),
  checkLink: vi.fn(async () => true),
  refreshUnlocked: vi.fn(async () => false),
  fetchRemoteSave: vi.fn<(id: string) => Promise<SaveData | null>>(),
  ensureFirstSave: vi.fn<(id: string, save: SaveData) => Promise<void>>(),
};
vi.mock('../src/services/remote', () => remote);
vi.mock('../src/game/app', () => ({ app: { demo: false, ui: { dock: { append() {} } } } }));

// 제목 화면의 실제 클릭 처리와 저장 선택을 시험해요. 화면 배치만 흉내 내요.
const elements: Control[] = [];
const controls = () => elements.filter(el => el.tag === 'button' || el.tag === 'input');
class Control extends EventTarget {
  disabled = false;
  isConnected = true;
  value = '';
  constructor(readonly tag: string, readonly props: Record<string, unknown>, public textContent: string) { super(); }
  append() {}
  before() {}
  remove() {}
  querySelectorAll() { return controls(); }
  async click() {
    if (!this.disabled) this.dispatchEvent(new Event('click'));
    await vi.dynamicImportSettled();
  }
}
vi.mock('../src/ui/dom', () => ({
  h(tag: string, props: Record<string, unknown>, text?: unknown) {
    const el = new Control(tag, props, typeof text === 'string' ? text : '');
    elements.push(el);
    return el;
  },
  append() {},
  clear() {},
}));

const begin = vi.fn<TitleScene['begin']>();
const records = new Map<string, string>();
const setItem = vi.fn((key: string, value: string) => records.set(key, value));
beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.invalid');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test');
  vi.stubGlobal('localStorage', { getItem: (key: string) => records.get(key) ?? null, setItem });
  elements.length = 0;
  records.clear();
  vi.clearAllMocks();
  remote.ensureFirstSave.mockResolvedValue(undefined);
});
afterEach(() => {
  setSaveProfile(null);
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

async function open(resume = false) {
  remote.loadLink.mockReturnValue(resume ? link : null);
  const { TitleScreen } = await import('../src/game/scenes/TitleScreen');
  new TitleScreen(Promise.resolve({ begin } as unknown as TitleScene));
  await vi.dynamicImportSettled();
  if (!resume) {
    const fill = (label: string, value: string) => { elements.find(el => el.props['aria-label'] === label)!.value = value; };
    fill('학급 코드', 'ABCDEF');
    fill('별명', link.nickname);
    fill('비밀 숫자', '1234');
  }
  return elements.find(el => el.tag === 'button' && el.textContent.startsWith(resume ? '이어하기' : '학급으로 입장'))!;
}

function seedLocal(save: SaveData) {
  setSaveProfile(link.studentId);
  saveLocal(save);
  setSaveProfile(null);
  setItem.mockClear();
}

describe('학급 저장을 확인한 뒤에만 게임과 자동 저장을 시작해요', () => {
  it.each([
    ['코드 입장', true], ['코드 입장', false],
    ['이어하기', true], ['이어하기', false],
  ] as const)('%s에서 조회에 실패하면 입장을 멈추고 다시 시도할 수 있어요 (기기 기록 %s)', async (mode, hasLocal) => {
    const resume = mode === '이어하기';
    const local = { ...freshSave(link.nickname), updatedAt: '2026-01-01T00:00:00.000Z' };
    if (hasLocal) seedLocal(local);
    const server = { ...freshSave(link.nickname), level: 7, updatedAt: '2026-01-02T00:00:00.000Z' };
    remote.fetchRemoteSave.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(server);
    const button = await open(resume);
    await button.click();
    expect(remote.fetchRemoteSave).toHaveBeenCalledWith(link.studentId);
    expect(begin).not.toHaveBeenCalled();
    expect(remote.ensureFirstSave).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    expect(loadLocal()).toBeNull();
    expect(controls().every(el => !el.disabled)).toBe(true);
    expect(elements.find(el => el.props['aria-live'] === 'polite')?.textContent).toMatch(/기록.*다시/s);

    await button.click();
    expect(begin).toHaveBeenCalledExactlyOnceWith(server, link, !resume);
    expect(loadLocal()).toEqual(hasLocal ? local : null);
  });

  it('서버 기록을 읽고 열린 장만 못 받았으면 더 최근의 기기 기록으로 이어가요', async () => {
    const local = { ...freshSave(link.nickname), level: 5, updatedAt: '2026-01-02T00:00:00.000Z' };
    seedLocal(local);
    remote.fetchRemoteSave.mockResolvedValueOnce({ ...freshSave(link.nickname), updatedAt: '2026-01-01T00:00:00.000Z' });
    remote.refreshUnlocked.mockRejectedValueOnce(new Error('offline'));
    const button = await open(true);
    await button.click();
    expect(remote.refreshUnlocked).toHaveBeenCalledWith(link);
    expect(remote.ensureFirstSave).not.toHaveBeenCalled();
    expect(begin).toHaveBeenCalledExactlyOnceWith(local, link, false);
  });

  it('저장 기록이 없는 첫 입장에서는 새 기록을 만든 뒤 시작해요', async () => {
    remote.fetchRemoteSave.mockResolvedValueOnce(null);
    await (await open()).click();
    const initial = expect.objectContaining({ version: 1, nickname: link.nickname, level: 1 });
    expect(remote.ensureFirstSave).toHaveBeenCalledExactlyOnceWith(link.studentId, initial);
    expect(begin).toHaveBeenCalledExactlyOnceWith(initial, link, true);
  });

  it('첫 저장 중 다른 기기가 먼저 저장했으면 다시 읽기 전까지 입장을 막아요', async () => {
    const server = { ...freshSave(link.nickname), level: 4 };
    remote.fetchRemoteSave.mockResolvedValueOnce(null).mockResolvedValueOnce(server);
    remote.ensureFirstSave.mockRejectedValueOnce(new Error('conflict'));
    const button = await open();
    await button.click();
    expect(begin).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    await button.click();
    expect(begin).toHaveBeenCalledExactlyOnceWith(server, link, true);
    expect(remote.ensureFirstSave).toHaveBeenCalledTimes(1);
  });
});
