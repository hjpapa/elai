import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameState, freshSave } from '../src/game/rpg/state';
import { startRemoteSync } from '../src/services/remote';
import { initAutosave, loadLocal, saveNow, setSaveProfile } from '../src/services/save';
import type { SaveData } from '../src/data/schema';

const upsert = vi.fn<(payload: { student_id: string; data: SaveData }) => Promise<{ error: Error | null }>>();
vi.mock('../src/services/supabase', () => ({ getSupabase: () => ({ from: () => ({ upsert }) }) }));

const link = { studentId: 'test', className: '시험', nickname: '나무', unlocked: [] };
function enter() {
  const state = new GameState(freshSave(link.nickname));
  setSaveProfile(link.studentId);
  initAutosave(state, startRemoteSync(state, link));
  return state;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
  const items = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => items.get(key), setItem: (key: string, val: string) => items.set(key, val) });
  upsert.mockReset().mockResolvedValue({ error: null });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setSaveProfile(null);
});

describe('학급 꾸미기 저장', () => {
  it('입장 직후라도 모자와 옷을 함께 저장하고, 대기 중이던 자동 저장은 중복 전송하지 않아요', async () => {
    const state = enter();
    state.setLocation('village', 1, 1);
    await vi.advanceTimersByTimeAsync(800);
    state.setLocation('village', 2, 2);
    await vi.advanceTimersByTimeAsync(800);
    expect(upsert).toHaveBeenCalledTimes(1);
    const look = { hat: 'bunnyBand', outfit: 'sunHood' };
    state.setLook(look);
    await saveNow();
    expect(loadLocal()?.look).toEqual(look);
    expect(upsert).toHaveBeenCalledTimes(2);
    const sent = upsert.mock.calls[1][0];
    expect(sent.student_id).toBe(link.studentId);
    expect(sent.data.look).toEqual(look);
    const restored = new GameState(structuredClone(sent.data));
    restored.setLook(look);
    for (const id of Object.values(look)) {
      expect(restored.itemQty(id)).toBe(1);
      expect(restored.data.dex.items.filter(item => item === id)).toHaveLength(1);
    }
    await vi.advanceTimersByTimeAsync(11000);
    expect(upsert).toHaveBeenCalledTimes(2);
  });

  it('먼저 보낸 저장이 끝난 뒤 최신 옷을 보내 이전 모습으로 되돌아가지 않아요', async () => {
    const state = enter();
    let finish!: () => void;
    upsert.mockImplementationOnce(() => new Promise(resolve => { finish = () => resolve({ error: null }); }));
    state.setLook({ outfit: 'sunHood' });
    const first = saveNow();
    await vi.advanceTimersByTimeAsync(0);
    state.setLook({ outfit: 'sproutOveralls' });
    const second = saveNow();
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(loadLocal()?.look?.outfit).toBe('sproutOveralls');
    expect(upsert.mock.calls[0][0].data.look?.outfit).toBe('sunHood');
    finish();
    await Promise.all([first, second]);
    expect(upsert).toHaveBeenCalledTimes(2);
    expect(upsert.mock.calls[1][0].data.look?.outfit).toBe('sproutOveralls');
  });

  it('서버 거절을 알리고 이 기기 기록을 지켜 곧바로 다시 저장할 수 있어요', async () => {
    const state = enter();
    state.setLook({ hat: 'bunnyBand' });
    upsert.mockResolvedValueOnce({ error: new Error('denied') });
    await expect(saveNow()).rejects.toThrow('denied');
    expect(loadLocal()?.look?.hat).toBe('bunnyBand');
    await expect(saveNow()).resolves.toBeUndefined();
    expect(upsert).toHaveBeenCalledTimes(2);
  });

  it('평소 이동은 10초 간격을 유지하고 마지막 위치만 보내요', async () => {
    const state = enter();
    state.setLocation('village', 1, 1);
    await vi.advanceTimersByTimeAsync(800);
    state.setLocation('village', 2, 2);
    await vi.advanceTimersByTimeAsync(900);
    state.setLocation('village', 3, 3);
    await vi.advanceTimersByTimeAsync(9099);
    expect(upsert).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(upsert).toHaveBeenCalledTimes(2);
    expect(upsert.mock.calls[1][0].data.location).toEqual({ map: 'village', x: 3, y: 3 });
  });

  it('체험 모드에서는 학급 요청 없이 이 기기에 바로 저장해요', () => {
    const state = new GameState(freshSave('나무'));
    initAutosave(state);
    state.setLook({ outfit: 'sunHood' });
    expect(saveNow()).toBeUndefined();
    expect(loadLocal()?.look?.outfit).toBe('sunHood');
    expect(upsert).not.toHaveBeenCalled();
  });
});
