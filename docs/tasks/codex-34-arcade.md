# Codex 작업 C34 — 오늘의 도전과 놀이 기록

## 목표
매일 들어와 볼 까닭과 "한 번 더!" 하는 재미를 만들어요. 날마다 바뀌는 **오늘의 도전** 세 가지, 마을 놀이의 **내 기록 깨기**, 모으면 받는 **수집 칭호**예요. 모두 자기 기록만 보여 주고, 학급 순위나 다른 학생과의 비교는 만들지 않아요.

| 단계 | 내용 |
|---|---|
| 1 | 자료와 규칙: 도전 목록, 오늘의 도전 고르기·진행·보상 순수 함수, 저장 필드 |
| 2 | 오늘의 도전 화면: 마을 게시판, 메뉴 단추, 진행 알림, 도장과 칭호 |
| 3 | 놀이 기록: 판마다 가장 빠른 기록, "새 기록!", 도감에 기록 |
| 4 | 수집 칭호와 도감 진행 |
| 5 | 정리: 진행 기록, 화면 크기별 확인 |

**C32가 main에 합쳐진 뒤 시작해요**(만들기·연습 도구를 도전에 써요). 차례대로 하고 단계마다 커밋해요.

## 먼저 읽을 것
1. `AGENTS.md`, [codex-31-34-common.md](codex-31-34-common.md)(**공통 규칙, 하루 한도**), `docs/tasks/codex-31-progress.md`, `docs/tasks/codex-32-progress.md`
2. 연습 대결과 만들기: `src/game/rpg/practice.ts`, `src/data/rpg/loot.ts`, `src/game/rpg/craft.ts`, `src/data/rpg/recipes.ts`, `src/game/rpg/state.ts`
3. 전투 결과: `src/missions/battle/runBattle.ts`(`BattleReport`), `src/game/scenes/BattleScene.ts`(C31의 연속 막기·완벽!)
4. 마을 놀이: `src/minigames/types.ts`(`MinigameContext`), `src/minigames/host.ts`, `src/minigames/catalog.ts`, 놀이 엔진 7개(`src/minigames/*/…Game.ts`)
5. 화면: `src/ui/menu.ts`(메뉴), `src/ui/dex.ts`(도감, '배지·칭호'·'마을 놀이' 탭), `src/ui/ui.ts`(`toast`), `src/data/maps/village.ts`
6. 테스트: `tests/village-life.test.ts`, `tests/student-text.test.ts`, 마을 놀이 테스트(`tests/*minigame*.test.ts`, `tests/claw*.test.ts` 등)

## 작업 폴더와 포트
- 작업 폴더 `C:\code\elai-wt\codex-34`, 브랜치 `codex/34-arcade`(C32를 합친 `main`에서 시작해요)
- 개발 서버 `npm run dev -- --port 5194 --strictPort`. **5173은 쓰지 않아요.**
- 날짜를 바꿔 시험할 때는 순수 함수 테스트로 해요. 브라우저에서는 콘솔로 `__app.state.data.daily.day = '2000-01-01'`처럼 바꾼 뒤 게시판을 다시 열어 하루가 바뀌는지 봐요.

## 고쳐도 되는 파일
| 단계 | 파일 |
|---|---|
| 모든 단계 | `docs/tasks/codex-34-progress.md`, 새 테스트 `tests/daily.test.ts` |
| 1 | `src/data/schema.ts`(아래 "미리 승인한 계약 변경"만), 새 파일 `src/data/rpg/challenges.ts`, 새 파일 `src/game/rpg/daily.ts`, `src/game/rpg/state.ts`(새 메서드 더하기, 연습 대결·만들기·재료 얻기에서 도전 진행을 알리는 한 줄), `src/missions/battle/runBattle.ts`(`BattleReport`에 연속 막기 최고·완벽 횟수 필드 더하기) |
| 2 | 새 파일 `src/ui/daily.ts`·`src/ui/daily.css`, `src/ui/menu.ts`(단추 하나), `src/data/maps/village.ts`(게시판 물체 하나), `src/game/scenes/WorldScene.ts`(새 물체 종류 `board` 처리·행동 말), `src/game/iso/mapRuntime.ts`(`objectSolid`에 `board` 더하기), `tests/village-life.test.ts`(아래 "미리 승인한 테스트 변경"만) |
| 3 | `src/minigames/types.ts`, `src/minigames/host.ts`, 놀이 엔진 7개(판을 시작할 때 알리는 줄만), `src/game/rpg/state.ts`(기록 메서드) |
| 4 | 새 파일 `src/game/rpg/collection.ts`, `src/ui/dex.ts`(기록·수집 진행 보여 주기) |

새 물체 종류 `board` 때문에 타입 오류가 나는 다른 `switch`가 있으면 그 줄만 고치고 진행 기록에 적어요. 몹·미션 자료, 놀이 판의 문제·답·별 기준, `src/teacher/**`, `src/services/**`는 고치지 않아요.

## 미리 승인한 계약 변경(`src/data/schema.ts`)
- `SaveData`에 다음 선택 필드를 더해요(이름은 바꿔도 돼요):
  - `daily?: { day: string; picks: string[]; progress: Record<string, number>; done: string[]; coins: number; stamps: number }` — 오늘 고른 도전, 진행, 끝낸 도전, 오늘 받은 별가루, 모은 도장 수(도장은 날이 바뀌어도 남아요)
  - `minigameTimes?: Record<string, Record<string, number>>` — 놀이 id → 판 id → 가장 빠른 기록(밀리초)
- `MapObject`에 `(ObjectBase & { type: 'board'; sprite: string; frame?: number })`를 더해요.
- 이 밖의 타입은 바꾸지 않아요. `minigames`(판별 가장 좋은 별)는 그대로 둬요.

## 미리 승인한 테스트 변경
- `tests/village-life.test.ts`: 마을의 닿아야 하는 물체 종류(`portal`, `npc`, `chest`, `sign`)에 `board`를 더해요.

## 1단계: 자료와 규칙
- **도전 목록**(`challenges.ts`, 처음 값): 한 도전은 `{ id, text, kind, goal, need? }`이에요. `text`는 한 줄 20자 안팎이에요.
  | 종류 | 예 | 열리는 조건 |
  |---|---|---|
  | 연습 대결 이기기 | "연습 대결 두 번 이기기" | 1장을 마침 |
  | ★3 연습 대결 | "다치지 않고 한 번 이기기" | 1장을 마침 |
  | 정한 장의 몹 | "3장 몹과 겨루어 이기기" | 그 장을 마침(마친 장 가운데에서 골라요) |
  | 연속 막기 | "연속 막기 ×3 만들기" | 1장을 마침 |
  | 완벽 | "완벽! 두 번 보기" | 1장을 마침 |
  | 마을 놀이 | "마을 놀이 한 판 깨기"(다시 하기도 셈) | 열린 놀이가 있음 |
  | 내 기록 깨기 | "놀이 기록 하나 줄이기" | 기록이 있는 판이 있음 |
  | 만들기 | "공방에서 하나 만들기" | 지금 만들 수 있는 것이 있음 |
  | 재료 모으기 | "재료 다섯 개 모으기" | 1장을 마침 |
- **오늘의 도전 고르기**(`daily.ts`, 순수 함수): 오늘 날짜로 정해지는 해시로 열린 도전 가운데 **겹치지 않게 세 개**를 골라요. 같은 날 같은 진도면 같은 도전이에요. 하루에 한 번 고르면 저장에 남기고 그날은 바뀌지 않아요. 1장을 마치기 전에는 고르지 않아요(게시판이 "1장을 마치면 도전이 열려요"라고 알려 줘요).
- **진행과 보상**: 연습 대결 결과, 전투 결과(연속 막기 최고·완벽 횟수), 놀이 깨기·새 기록, 만들기, 재료 얻기가 도전 진행을 알려요. 도전 하나를 끝내면 별가루 10개(하루 30개까지)와 마친 장의 재료 하나(날짜로 정해요), 세 개를 다 끝내면 **도장** 하나예요. 도장 5·15·30개에 칭호 '도전 새싹'·'꾸준한 도전자'·'도전 달인'을 줘요(이름은 바꿔도 돼요).
- 날짜가 바뀌면 진행·끝낸 도전·오늘 별가루는 처음으로 돌아가고 도장은 남아요. 경험치는 주지 않아요.
- `tests/daily.test.ts`: 같은 날·같은 진도면 같은 세 도전 · 세 도전은 서로 달라요 · 1장 전에는 없음 · 열리지 않은 도전(마치지 않은 장, 만들 것이 없음)은 고르지 않음 · 진행이 목표에 닿으면 한 번만 보상 · 하루 별가루 30개 · 날이 바뀌면 처음으로(도장은 남음) · 도장 칭호 · 옛 저장(`daily` 없음)을 불러와도 돼요.

## 2단계: 오늘의 도전 화면
- 마을 광장 가까이에 게시판(`type: 'board'`, 그림 `prop-challenge-board`)을 놓아요. 길·문·인물·장식과 겹치지 않고 닿을 수 있는 자리예요. 행동 단추는 '보기'예요.
- 게시판과 메뉴의 '오늘의 도전' 단추가 같은 창(`src/ui/daily.ts`)을 열어요: 오늘의 세 도전(진행 막대 "1/2", 끝내면 별 도장), 오늘 받은 별가루, 모은 도장 수와 다음 칭호까지 남은 수.
- 도전을 끝낸 순간 짧은 알림(`toast`, "도전 완료! 연습 대결 두 번 이기기")과 `success` 소리를 내요. 세 개를 다 끝내면 도장 찍는 움직임을 보여요(동작 줄이기에서는 끄기).
- 시연 모드에서도 열리지만 시연 저장에만 남아요.

## 3단계: 놀이 기록
- `MinigameContext`에 **선택 메서드** `roundStarted?(roundId: string): void`를 더하고, 놀이 엔진마다 판을 시작하거나 다시 시작할 때 `ctx.roundStarted?.(id)`로 부르게 해요(선택 메서드라서 `tests/minigameLifecycle.test.ts`처럼 맥락을 직접 만드는 테스트가 그대로 돌아요). 주인(`host.ts`)이 시작 시각을 재고, `clear`에서 걸린 시간을 계산해 가장 빠른 기록을 남겨요.
- 처음 성공한 판은 기록만 남기고, 다시 해서 기록을 줄이면 "새 기록! 32초 → 28초"를 보여 주고 `combo` 소리를 내요. 별 기준·첫 보상·칭호는 지금과 같아요(시간은 별에 들어가지 않아요).
- 기록이 어울리지 않는 놀이(예: 미로를 만드는 놀이)는 빼도 돼요. 뺀 놀이와 까닭을 진행 기록에 적어요.
- 도감 '마을 놀이' 탭에 판마다 가장 빠른 기록을 보여 줘요. 다른 학생의 기록은 보여 주지 않아요.

## 4단계: 수집 칭호와 도감 진행
- `collection.ts`(순수 함수): 모은 재료 아홉 가지 전부 → '재료 수집가', 꾸미기 모자 여섯 개 전부 → '꾸미기 장인', 공방 장식 세 개 전부 → '마을 꾸밈이', 도감의 아이템 전부 → '아이템 도감 완성'(이름은 바꿔도 돼요). 조건을 채우는 순간 한 번만 칭호를 주고 알림을 보여요.
- 도감 '아이템' 탭 위에 "아이템 27/39"처럼 진행을 보여 주고, 재료 칸에는 어디서 모으는지 한 줄을 보여요.
- 지금 칭호(미션·놀이 칭호)와 이름이 겹치지 않게 해요.

## 5단계: 정리
- `docs/tasks/codex-34-progress.md`에 단계별 한 일, 정한 숫자(도전 목록, 보상, 칭호 조건)와 까닭, 확인 결과(1366×768·390×844·320×640, 동작 줄이기), 남은 문제를 적어요.
- 하루를 처음부터 확인해요: 게시판 열기 → 연습 대결로 도전 하나 끝내기 → 놀이 다시 해서 새 기록 → 공방에서 만들기 → 세 도전을 다 끝내고 도장 → 날짜를 바꿔 새 도전.

## 하지 않는 것
- 학급 순위표, 다른 학생과 기록 비교, 교사 페이지·학급 서버 변경
- 접속하지 않은 날에 벌을 주거나 연속 출석을 끊는 규칙(도장은 날이 이어지지 않아도 쌓여요)
- 놀이의 별 기준·문제 바꾸기, 시간을 별에 넣기, 경험치 주기
- 그림 그리기·`npm run assets`(게시판 그림은 C33이 그려요)

## 최종 보고
[공통 문서](codex-31-34-common.md)의 "최종 보고" 항목을 남겨요. 특히 도전 목록과 보상 숫자, 기록에서 뺀 놀이, `MinigameContext`와 엔진 7개에 더한 줄, 새 칭호 이름을 적어요.
