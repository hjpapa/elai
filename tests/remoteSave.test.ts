import { createClient } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { freshSave } from '../src/game/rpg/state';
import { ensureFirstSave, fetchRemoteSave } from '../src/services/remote';
import { getSupabase } from '../src/services/supabase';

vi.mock('../src/services/supabase', () => ({ getSupabase: vi.fn() }));

// 실제 클라이언트의 빈 본문·빈 목록 처리까지 검증하고, 통신만 가짜 응답으로 바꿔요.
const request = vi.fn<typeof fetch>();
const client = createClient('https://example.invalid', 'test', {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  db: { retry: false },
  global: { fetch: request },
});
const save = freshSave('별빛');
const row = { version: 1, data: save };
const response = (body: unknown, range: string) => Response.json(body, { headers: { 'Content-Range': range } });

beforeEach(() => {
  request.mockReset();
  vi.mocked(getSupabase).mockReturnValue(client);
});

describe('학급 저장 불러오기', () => {
  it('학생별로 조회하고 정상 응답이 0건일 때만 첫 저장을 허용해요', async () => {
    request.mockResolvedValueOnce(response([row], '0-0/1')).mockResolvedValueOnce(response([], '*/0'));
    expect(await fetchRemoteSave('stu-1')).toEqual(save);
    expect(await fetchRemoteSave('stu-2')).toBeNull();
    const [url, options] = request.mock.calls[1];
    expect(new URL(String(url)).searchParams.get('student_id')).toBe('eq.stu-2');
    expect(new Headers(options?.headers).get('prefer')).toContain('count=exact');
  });

  it('서버 설정이 없거나 연결이 끊겨도 저장이 없다고 판단하지 않아요', async () => {
    vi.mocked(getSupabase).mockReturnValueOnce(null);
    await expect(fetchRemoteSave('stu-1')).rejects.toBeDefined();
    request.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(fetchRemoteSave('stu-1')).rejects.toBeDefined();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['읽기 권한 오류', Response.json({ message: 'denied' }, { status: 403 })],
    ['본문이 없는 응답', new Response(null, { status: 204 })],
    ['건수 확인이 안 된 빈 목록', Response.json([])],
    ['잘린 응답', new Response('[{"data":')],
    ['중복 행', response([row, row], '0-1/2')],
    ['다른 버전의 행', response([{ ...row, version: 2 }], '0-0/1')],
    ['다른 버전의 저장', response([{ ...row, data: { ...save, version: 2 } }], '0-0/1')],
    ['빈 저장', response([{ ...row, data: null }], '0-0/1')],
    ['진도 누락', response([{ ...row, data: { ...save, missions: null } }], '0-0/1')],
    ['잘못된 시각', response([{ ...row, data: { ...save, updatedAt: '?' } }], '0-0/1')],
  ] as const)('%s이면 저장을 시작하지 않아요', async (_, reply) => {
    request.mockResolvedValueOnce(reply);
    await expect(fetchRemoteSave('stu-1')).rejects.toBeDefined();
    expect(request.mock.calls.map(([, options]) => options?.method)).toEqual(['GET']);
  });

  it('조회 직후 다른 기기가 먼저 저장했다면 덮어쓰지 않아요', async () => {
    request.mockResolvedValueOnce(Response.json({ code: '23505' }, { status: 409 }));
    await expect(ensureFirstSave('stu-1', save)).rejects.toMatchObject({ code: '23505' });
    expect(request).toHaveBeenCalledTimes(1);
    const [, options] = request.mock.calls[0];
    expect(options?.method).toBe('POST');
    expect(new Headers(options?.headers).get('prefer')).not.toContain('merge-duplicates');
  });

  it('첫 저장이 해당 학생에게 만들어진 것을 확인해요', async () => {
    request.mockResolvedValueOnce(Response.json({ student_id: 'stu-1' }, { status: 201 }));
    await expect(ensureFirstSave('stu-1', save)).resolves.toBeUndefined();
    expect(JSON.parse(String(request.mock.calls[0][1]?.body))).toEqual({ student_id: 'stu-1', ...row });
    request.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(ensureFirstSave('stu-1', save)).rejects.toBeDefined();
  });
});
