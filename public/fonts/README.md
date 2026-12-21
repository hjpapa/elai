# 엘라이 섬 글꼴

- 제목은 [Jua-Regular.ttf](https://github.com/google/fonts/tree/main/ofl/jua)를 사용해요. 저작권과 SIL Open Font License 1.1 전문은 [Jua-OFL.txt](Jua-OFL.txt)에 있어요.
- 본문은 [GowunDodum-Regular.ttf](https://github.com/google/fonts/tree/main/ofl/gowundodum)를 사용해요. 저작권과 같은 라이선스 전문은 [GowunDodum-OFL.txt](GowunDodum-OFL.txt)에 있어요.

두 원본에서 힌팅을 빼고 필요한 글자만 담은 WOFF2 파일을 만들었어요. `start`는 학생·시연·선생님 첫 화면에 쓰는 글자이고, `game`은 나머지 글자예요. 원본에 없는 기호와 목록에 없는 별명에는 기기의 대체 글꼴을 써요.

## 글자 추가

1. 원본 TTF 두 개를 임시 폴더에 받아요. 아래 코드를 저장소 루트에서 실행해 글자 목록을 만들어요. 출력 파일은 임시 폴더에 둬요.

   ```python
   from pathlib import Path
   from tempfile import gettempdir
   start = set(map(chr, range(32, 127))) | set('·…가게고그급기꼭내는니님다대돼드때라로록른를름리만메면명모밀번별보비사상새생서선섬세숫시신실써안어억에엘연요용으은을음이인일임입있자작장저정제주준중지처체코탐태페필하학할해험호확')
   sources = [Path('index.html'), Path('teacher.html'), *Path('src').rglob('*.ts'), *Path('src').rglob('*.css')]
   game = {c for p in sources for c in p.read_text('utf-8') if ord(c) >= 160} - start
   for name, chars in [('start', start), ('game', game)]:
       (Path(gettempdir()) / f'elai-{name}.txt').write_text(''.join(sorted(chars)), encoding='utf-8')
   ```

2. 임시 폴더에서 FontTools와 Brotli로 `pyftsubset Jua-Regular.ttf --text-file=elai-start.txt --flavor=woff2 --no-hinting --output-file=Jua-start.woff2`를 실행해요. 두 글꼴과 두 글자 목록에 각각 같은 방법을 사용하고 결과를 여기에 복사해요.
3. 첫 화면 글자나 지원 기호가 바뀌면 `src/ui/fonts.css`의 `unicode-range`도 맞춰요. 같은 글꼴에서 뒤에 선언한 `start`가 우선해요. 게임에서만 쓰는 한글은 이미 `U+AC00-D7A3` 범위에 들어가요.
