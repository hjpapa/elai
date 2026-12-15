# Codex 작업 C31 — 연습 대결과 전리품

## 목표
정화한 몹과 **연습 대결**을 다시 할 수 있게 해요. 같은 장의 개념으로 겨루니 복습이 되고, 이기면 그 장의 **재료**를 모아요(전리품). 전투에는 별 평가·연속 막기·완벽 같은 **손맛**을 더해요. 뒤의 작업(C32 공방, C33 그림, C34 도전)이 쓸 아이템·저장·그림 키도 이 작업에서 만들어요.

| 단계 | 내용 |
|---|---|
| 1 | 자료와 규칙: 재료 8종, 연습 대결 저장, 전리품·한도·별 평가 순수 함수, 새 그림 키 35개 |
| 2 | 연습 대결 흐름: 정화한 몹에게 말 걸기 → 연습 대결, 체력·경험치·쓰러짐 처리 |
| 3 | 전리품과 결과 화면: 별 평가, 희귀도 빛, 새 아이템 표시, 하루 한도 안내 |
| 4 | 전투 손맛: 연속 막기, 완벽!, 강타 막기 반짝임, 소리 |
| 5 | 정리: 진행 기록, 화면 크기별 확인 |

**차례대로 하고 단계마다 커밋해요.**

## 먼저 읽을 것
1. `AGENTS.md`, [codex-31-34-common.md](codex-31-34-common.md)(**공통 규칙과 설계, 아이템 목록, 연습 대결 숫자**가 있어요)
2. 몹과 전투: `src/data/rpg/mobs.ts`, `src/game/battle/sim.ts`, `src/missions/battle/runBattle.ts`, `src/game/scenes/BattleScene.ts`
3. 맵에서 몹을 만나고 정화하는 곳: `src/game/scenes/WorldScene.ts`의 `fightMob`, `ACTION_LABEL`, 몹 그리기(`frameOverride`), `src/game/iso/mapRuntime.ts`의 `objFlag`
4. 보상: `src/game/rpg/state.ts`의 `applyReward`·`addItem`, `src/ui/rewards.ts`의 `showResult`
5. 아이템·그림: `src/data/rpg/items.ts`, `src/game/assets.ts`(`icon`, `overlay`, `prop` 도우미), `docs/asset-spec.md`
6. 테스트: `tests/battle.test.ts`(학습 우회 방지), `tests/dex-sources.test.ts`, `tests/state.test.ts`, `tests/student-text.test.ts`

## 작업 폴더와 포트
- 작업 폴더 `C:\code\elai-wt\codex-31`, 브랜치 `codex/31-practice-loot`(지금의 `main`에서 시작했고, 이 지시서가 들어 있어요)
- 개발 서버 `npm run dev -- --port 5191 --strictPort`. **5173은 쓰지 않아요.**
- 확인: `/?demo` → **시연 → 장으로 가기**로 장을 마친 상태를 만들고, 그 장 맵의 몹을 정화한 뒤 다시 말을 걸어요. 일반 모드(이 기기에서 체험)에서도 한 번 확인해요.

## 고쳐도 되는 파일
| 단계 | 파일 |
|---|---|
| 모든 단계 | `docs/tasks/codex-31-progress.md`, 새 테스트 `tests/practice-loot.test.ts` |
| 1 | `src/data/schema.ts`·`src/game/assets.ts`(아래 "미리 승인한 계약 변경"만), `src/data/rpg/items.ts`(재료 8개를 **끝에** 더하기만), 새 파일 `src/data/rpg/loot.ts`, 새 파일 `src/game/rpg/practice.ts`, `tests/dex-sources.test.ts`(아래 "미리 승인한 테스트 변경"만) |
| 2 | `src/game/scenes/WorldScene.ts`(`fightMob`, 가까운 물체의 행동 말, 정화한 몹 표시), `src/missions/battle/runBattle.ts`(`BattleOptions`에 연습 대결 선택 사항), `src/game/rpg/state.ts`(새 메서드를 **더하기만**) |
| 3 | `src/ui/rewards.ts`, 새 파일 `src/ui/rewards.css` |
| 4 | `src/game/scenes/BattleScene.ts`, `src/game/battle/sim.ts`(차례 기록에 **필드를 더하기만**, 계산 결과는 그대로), `src/fx/sfx.ts`(`rare`·`combo` 소리 모양만) |

다른 파일, 특히 몹 자료(`mobs.ts`)의 수치, 미션 자료, `src/teacher/**`, `src/services/**`는 고치지 않아요.

## 미리 승인한 계약 변경
- `src/data/schema.ts`
  - 새 타입 `PracticeState`와 `SaveData.practice?: PracticeState`를 더해요. 모양(이름은 바꿔도 돼요):
    ```ts
    export interface PracticeState {
      /** 하루 셈의 날짜(기기 지역 시간 YYYY-MM-DD) */
      day: string;
      /** 오늘 전리품을 받은 횟수 · 오늘 받은 별가루 · 오늘 연승 */
      loot: number;
      coins: number;
      streak: number;
      /** 무지개 조각 없이 전리품을 받은 횟수(천장 셈, 날이 바뀌어도 이어져요) */
      sinceRare: number;
      /** 몹 id → 연습 대결 최고 별 */
      best?: Record<string, 1 | 2 | 3>;
      /** 다음 전리품 한 번에 쓰는 도구(C32가 켜요): 재료 바구니·행운 클로버 */
      buffs?: { basket?: boolean; clover?: boolean };
    }
    ```
  - 이 밖의 타입은 바꾸지 않아요.
- `src/game/assets.ts`: [공통 문서](codex-31-34-common.md)의 새 그림 키 **35개**를 그 표의 크기 그대로 더해요(아이콘 23개는 `icon`, 겹침 8개는 `overlay`, 소품 4개는 `prop(32, 32)`·`prop(32, 24)`·`prop(24, 32)`·`prop(24, 32)`). 설명은 그림을 그릴 사람이 읽는 한 줄이고, 색은 임시 그림 색이에요. 기존 키는 바꾸지 않아요. 그림이 없는 키는 임시 그림으로 보여요(`npm run assets`는 돌리지 않아요).

## 미리 승인한 테스트 변경
- `tests/dex-sources.test.ts`: 연습 대결 전리품(`src/data/rpg/loot.ts`의 재료와 무지개 조각)을 도감 경로에 더해요. 다른 검사는 그대로 둬요.

## 1단계: 자료와 규칙
- `items.ts` 끝에 재료 8개(`echoCrystal`~`rainbowShard`)를 공통 문서 표대로 더해요. `kind: 'material'`, 설명은 어디서 얻는지와 쓰임("공방에서 쓰는 재료예요" 같은 말)을 2줄로 써요. `vine`은 그대로 둬요.
- `src/data/rpg/loot.ts`: 몹 id → 재료 id 표(`vineSlime`·`bugWorm` → `vine`, … `fakeShadow` → `fairStone`)와 공통 문서의 숫자(하루 6번, 하루 30개, 10%·20%, 천장 7번, 연승 3·6, 별 평가 30%)를 상수로 둬요. 대장(`boss`)과 맵에 없는 몹은 표에 넣지 않아요.
- `src/game/rpg/practice.ts`(순수 함수, 화면·`app`을 쓰지 않아요):
  - `todayKey(now: Date)` → `YYYY-MM-DD`(지역 시간)
  - `practiceFor(save, day)` → 날짜가 바뀌었으면 하루 셈(`loot`, `coins`, `streak`)을 0으로 한 상태(`sinceRare`, `best`, `buffs`는 이어져요)
  - `practiceOpen(save, mapId, obj)` → 그 몹을 정화했고(`objFlag.mob`) 그 몹의 장을 마쳤는지(`<chapter>-clear`)
  - `rateBattle(report)` → 1·2·3(공통 문서의 별 평가)
  - `rollPracticeLoot(state, mobId, stars, rng)` → `{ items, coins, rare, next }`: 기본 재료·★3 보너스·재료 바구니·연승 보너스·무지개 조각(행운 클로버, 천장)·별가루 한도·하루 전리품 한도를 모두 여기서 정하고, 쓴 도구(`buffs`)는 끄고 셈을 늘린 다음 상태(`next`)를 돌려줘요. 한도가 지났으면 전리품·별가루가 없고 `next`만 돌려줘요.
  - 지는 경우·물러나는 경우의 연승 끊기도 함수로 둬요.
- `tests/practice-loot.test.ts`에서 확인해요: 날짜가 바뀌면 하루 셈이 처음으로 · 기본 재료는 늘 나옴 · ★3과 재료 바구니 보너스 · 3·6연승 보너스 · 행운 클로버가 확률을 두 배로 · 천장 7번째에 꼭 무지개 조각 · 하루 6번 뒤에는 전리품 없음 · 별가루 하루 30개 · 대장과 정화 전·장을 마치기 전의 몹은 열리지 않음 · `rng`가 같으면 결과가 같음.
- **경험치가 바뀌지 않는지** 테스트로 지켜요: 장 자료의 모든 미션 보상 경험치(1,342) + 맵에 놓인 몹 26곳의 첫 정화 경험치(`MOBS[o.mob].xp`, 490) + 상자 보상 경험치(205) = 2,037이고 `levelForXp(2037)`은 18이에요. 연습 대결 함수는 경험치를 돌려주지 않아요.

## 2단계: 연습 대결 흐름
- 정화한 몹에게 말을 걸면 지금처럼 정화 뒤 말을 해요. `practiceOpen`이면 이어서 "연습 대결을 해 볼까요?"를 묻고(`app.ui.confirm`, 예: '겨뤄 볼게요'·'다음에요'), 장을 아직 마치지 않았으면 지금과 같아요(맵에 처음 들어온 뒤 한 번만 "장을 마치면 연습 대결을 할 수 있어요" 같은 안내를 덧붙여도 돼요).
- 가까이 갔을 때 행동 단추·안내 말은 정화 전 '정화하기', 정화 뒤 연습할 수 있으면 '연습 대결', 아니면 '말하기'로 보여요.
- 연습 대결은 같은 몹 자료·같은 전투 규칙을 써요(`runBattle(mobId, { practice: true, canFlee: true, floor, intro })`). 시작 글은 "연습 대결이에요. 져도 괜찮아요!"처럼 써요.
  - 체력은 **가득 찬 채** 시작하고, 끝나도 **지금 체력은 그대로**예요(이기든 지든 `setHp`를 하지 않아요).
  - 지거나 지쳐도 입구로 보내지 않아요. "연습이 끝났어요. 다시 해 봐요!"처럼 알려 주고 그 자리에 있어요. 연승은 끊겨요.
  - 경험치는 주지 않고, 처음 정화 때의 `drops`도 다시 주지 않아요.
  - 정화한 몹을 다시 정화하지 않아요(플래그·도감·몹의 모습은 그대로예요).
  - 물러나기 단추는 연습 대결에서 '그만하기'라고 보여요(정화 전투의 '도망가기'는 그대로예요).
- 몹이 돌아다니는 동작(`wanderMobs`), 목표 안내, 길 안내는 바꾸지 않아요.

## 3단계: 전리품과 결과 화면
- 이기면 `rollPracticeLoot`로 정하고 `state`에 더해요(경험치 0). 별가루와 아이템은 지금 보상 길(`applyReward` 또는 `addItem`)을 써서 도감·저장이 저절로 바뀌게 해요. 연습 대결 최고 별(`best`)도 남겨요.
- 결과 화면(`showResult`)을 넓혀요(기존 화면 모양은 그대로, 선택 사항만 더해요):
  - 별 평가 ★1~3(처음 정화 결과에도 보여 줘요. 보여 주기만 하고 보상은 그대로예요)
  - 아이템 알약에 희귀도 색 테두리와 빛(common 회색·uncommon 초록·rare 파랑·legend 금빛 무지개처럼), 처음 얻은 아이템은 "새 아이템!" 표시
  - 무지개 조각을 얻으면 `rare` 소리와 반짝임, 연승 보너스는 "3연승!"처럼 한 줄
  - 오늘 한도가 지났으면 "오늘 전리품은 다 모았어요. 내일 또 겨뤄요!"처럼 알려 줘요.
- 동작 줄이기(`prefers-reduced-motion`)에서는 반짝임·흔들림을 끄고 색·글자로만 보여 줘요.

## 4단계: 전투 손맛
- 막기 카드가 몹의 공격·강타를 막을 때마다 연속 막기를 세어 2번째부터 "연속 막기 ×2"처럼 조금 크게 보여 주고 `combo` 소리를 내요. 막지 못하면 처음부터 세요.
- 한 번 실행(한 판의 카드 묶음)에서 피해를 받지 않으면 "완벽!"을 보여 줘요. 강타를 막으면 더 큰 반짝임을 보여 줘요.
- 계산(피해·승패)은 바꾸지 않아요. 필요하면 `sim.ts`의 차례 기록에 "막았음" 같은 필드를 **더하기만** 하고, `tests/battle.test.ts`가 그대로 통과해야 해요.
- 일반 정화 전투와 미션 전투(대장)에도 같은 손맛이 보여요. 글은 짧게(한 줄 10자 안팎) 써요.

## 5단계: 정리
- `docs/tasks/codex-31-progress.md`에 단계별 한 일, 정한 숫자, 확인 결과(1366×768·390×844·320×640, 동작 줄이기), 남은 문제를 적어요.
- 연습 대결 한 판을 처음부터 끝까지(정화 → 장 마침 → 연습 대결 승리·패배·물러나기 → 하루 한도) 브라우저로 확인해요. 시연 저장과 일반 저장이 섞이지 않는지도 봐요.

## 하지 않는 것
- 몹 수치·처음 정화 보상·미션 보상·레벨 곡선 바꾸기, 경험치를 주는 연습 대결
- 공방 만들기·연습 도구 아이템·꾸미기·강화(C32), 그림 그리기·`npm run assets`(C33), 오늘의 도전(C34)
- 교사 페이지, 학급 저장 코드

## 최종 보고
[공통 문서](codex-31-34-common.md)의 "최종 보고" 항목을 남겨요. 특히 정한 숫자(확률·한도), 결과 화면을 바꾼 곳, `sim.ts`에 더한 필드를 적어요.
