import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (file: string) => readFileSync(file, 'utf8');
const fonts = read('src/ui/fonts.css');
const faces = fonts.match(/@font-face\s*\{[^}]+\}/g) ?? [];

it('게임과 선생님 페이지가 외부 글꼴 연결을 기다리지 않아요', () => {
  const shared = read('src/ui/styles.css');
  expect(shared).toContain('./fonts.css');
  for (const source of [read('index.html'), read('teacher.html'), shared, fonts]) {
    expect(source).not.toMatch(/fonts\.(googleapis|gstatic)\.com/i);
  }
  expect(shared).toMatch(/--font-title:.*Jua.*sans-serif/);
  expect(shared).toMatch(/--font-body:.*Gowun Dodum.*sans-serif/);
});

it('첫 화면의 글꼴을 작게 나누고 추가 글자가 필요할 때 나머지를 읽어요', () => {
  let initialBytes = 0;
  for (const family of ['Jua', 'Gowun Dodum']) {
    const name = family.replace(' ', '');
    const parts = faces.filter(face => face.includes(`'${family}'`));
    expect(parts).toHaveLength(2);
    for (const [i, part] of ['game', 'start'].entries()) {
      const url = `/fonts/${name}-${part}.woff2`;
      expect(parts[i]).toContain(url);
      expect(parts[i]).toMatch(/font-display:\s*swap/);
      const bytes = readFileSync('public' + url);
      expect(bytes.toString('ascii', 0, 4)).toBe('wOF2');
      expect(bytes.readUInt32BE(8)).toBe(bytes.length);
      if (part === 'start') initialBytes += bytes.length;
    }
    const ranges = [...parts[1].matchAll(/U\+([\dA-F]+)(?:-([\dA-F]+))?/gi)];
    const inStart = (c: string) => ranges.some(([, lo, hi]) => {
      const code = c.charCodeAt(0);
      return code >= parseInt(lo, 16) && code <= parseInt(hi ?? lo, 16);
    });
    expect([...'엘라이 섬 학급으로 입장 시연 시작 선생님 로그인'].every(inStart)).toBe(true);
    expect(inStart('옷')).toBe(false);
    expect(read(`public/fonts/${name}-OFL.txt`)).toContain('SIL OPEN FONT LICENSE');
  }
  expect(initialBytes).toBeLessThan(60 * 1024);
});
