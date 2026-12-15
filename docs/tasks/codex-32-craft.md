# Codex 작업 C32 — 마을 공방 만들기

## 목표
연습 대결로 모은 재료를 **마을 공방 작업대**에서 쓰게 해요. 연습 도구를 만들고, 모자 모양만 바꾸는 꾸미기를 만들고, 마을에 놓는 새 장식을 만들고, 장비를 ★1~3으로 강화해요. 만들기와 강화는 **늘 정해진 결과**예요(뽑기가 아니에요).

| 단계 | 내용 |
|---|---|
| 1 | 자료와 규칙: 새 아이템 10개, 만들기·강화 표, 저장 필드, 순수 함수와 테스트 |
| 2 | 공방 작업대 화면: 도구·꾸미기·장식·강화 탭, 만들기 |
| 3 | 연습 도구와 꾸미기: 전투 아이템 줄, 재료 바구니·행운 클로버, 모자 모양 바꾸기 |
| 4 | 강화와 새 장식: 강화 능력치, 학습 우회 방지 테스트, 마을 장식 3개 |
| 5 | 정리: 진행 기록, 화면 크기별 확인 |

**C31이 main에 합쳐진 뒤 시작해요.** 차례대로 하고 단계마다 커밋해요. 그림(C33)은 다른 창에서 동시에 그려요. 이 작업은 C31이 넣어 둔 그림 키(임시 그림)를 그대로 써요.

## 먼저 읽을 것
1. `AGENTS.md`, [codex-31-34-common.md](codex-31-34-common.md)(**공통 규칙, 아이템 목록**), `docs/tasks/codex-31-progress.md`(C31에서 만든 연습 대결·전리품)
2. 아이템과 상태: `src/data/rpg/items.ts`, `src/data/rpg/shop.ts`(장식 `DECORATIONS`·`decor:<id>` 플래그), `src/game/rpg/state.ts`(`useItem`, `equip`, `buyDecor`), `src/game/rpg/stats.ts`(`derivedStats`), `src/game/rpg/practice.ts`, `src/data/rpg/loot.ts`
3. 화면: `src/ui/shop.ts`·`src/ui/shop.css`(가게 화면, 만들기 화면의 본보기), `src/ui/inventory.ts`(가방), `src/ui/portraits.ts`(`playerLook`)
4. 모자 겹침을 그리는 세 곳: `src/game/scenes/WorldScene.ts`의 `playerOverlays`, `src/game/scenes/BattleScene.ts`(장비 겹침), `src/ui/portraits.ts`의 `playerLook`
5. 전투 아이템 단추: `src/missions/battle/runBattle.ts`(사과·젤리 단추)
6. 맵: `src/data/maps/workroom.ts`(작업대 `workbench`), `src/data/maps/village.ts`(장식 물체 `decor-*`)
7. 테스트: `tests/battle.test.ts`(학습 우회 방지), `tests/shop.test.ts`, `tests/village-life.test.ts`, `tests/dex-sources.test.ts`, `tests/student-text.test.ts`

## 작업 폴더와 포트
- 작업 폴더 `C:\code\elai-wt\codex-32`, 브랜치 `codex/32-craft`(C31을 합친 `main`에서 시작해요)
- 개발 서버 `npm run dev -- --port 5192 --strictPort`. **5173은 쓰지 않아요.**
- 마을 공방은 분홍 지붕 집이에요(마을 문 `to-workroom`, 처음부터 열려 있어요). 재료는 `__app.state.addItem('echoCrystal', 5)`처럼 넣어 시험해요(그 포트의 이 기기 저장에만 남아요).

## 고쳐도 되는 파일
| 단계 | 파일 |
|---|---|
| 모든 단계 | `docs/tasks/codex-32-progress.md`, 새 테스트 `tests/craft.test.ts` |
| 1 | `src/data/schema.ts`(아래 "미리 승인한 계약 변경"만), `src/data/rpg/items.ts`(새 아이템 10개를 **끝에** 더하기만), 새 파일 `src/data/rpg/recipes.ts`, 새 파일 `src/game/rpg/craft.ts`, `src/game/rpg/state.ts`(새 메서드 더하기, `useItem`이 새 효과를 알게 하기), `tests/dex-sources.test.ts`(아래 "미리 승인한 테스트 변경"만) |
| 2 | 새 파일 `src/ui/craft.ts`·`src/ui/craft.css`, `src/data/maps/workroom.ts`(`workbench` 한 줄), `src/game/scenes/WorldScene.ts`(새 물체 종류 `craft` 처리·행동 말), `src/game/iso/mapRuntime.ts`(`objectSolid`에 `craft` 더하기) |
| 3 | `src/missions/battle/runBattle.ts`(아이템 단추 줄), `src/ui/inventory.ts`(꾸미기 탭·도구 쓰기), 새 파일 `src/game/rpg/look.ts`, `src/ui/portraits.ts`·`src/game/scenes/BattleScene.ts`·`src/game/scenes/WorldScene.ts`(모자 겹침을 `look.ts`로 고르기만), `src/game/rpg/practice.ts`(도구 켜짐을 읽는 곳만) |
| 4 | `src/game/rpg/stats.ts`(강화 체력), `src/data/maps/village.ts`(새 장식 물체 3개를 장식 물체 옆에 더하기만), `tests/battle.test.ts`·`tests/village-life.test.ts`(아래 "미리 승인한 테스트 변경"만) |

새 물체 종류 `craft` 때문에 타입 오류가 나는 다른 `switch`가 있으면 그 줄만 고치고, 파일과 까닭을 진행 기록에 적어요. 몹·미션 자료, 가게의 기존 상품·가격, `src/teacher/**`, `src/services/**`는 고치지 않아요.

## 미리 승인한 계약 변경(`src/data/schema.ts`)
- `ItemDef['kind']`에 `'cosmetic'`(꾸미기: 자리 `slot`과 겹침 `overlay`만 있고 능력치 없음)을 더해요.
- `ItemEffect`에 다음을 더해요(이름은 바꿔도 돼요):
  - `practiceOnly?: boolean` — 연습 대결에서만 쓰는 회복·에너지(꿀 사과, 큰 에너지 젤리)
  - `practiceBuff?: 'basket' | 'clover'` — 가방에서 쓰면 다음 연습 대결 전리품 한 번에 켜지는 도구
- `MapObject`에 `(ObjectBase & { type: 'craft'; sprite: string; frame?: number })`를 더해요.
- `SaveData`에 `look?: { hat?: string }`(쓰고 있는 꾸미기 모자 id)와 `upgrades?: Record<string, 1 | 2 | 3>`(장비 id → 강화 별)를 더해요.
- 이 밖의 타입은 바꾸지 않아요.

## 미리 승인한 테스트 변경
- `tests/dex-sources.test.ts`: 공방에서 만드는 아이템(`recipes.ts`)을 도감 경로에 더해요.
- `tests/battle.test.ts`: 우회 방지 테스트를 **새로 더해요**(기존 테스트는 그대로). Lv18, 기존 테스트의 좋은 장비 네 개를 모두 ★3으로 강화하고, 로비 부품 다섯 개를 단 상태에서 `shapeSlime`·`shiftKing`을 공격만 반복하면 이기지 못해요.
- `tests/village-life.test.ts`: 첫 테스트에서 만든 장식의 플래그도 켜고, 모든 `decor-` 물체가 보이고 자리가 겹치지 않으며 길·시설이 막히지 않는지 함께 검사해요(테스트 이름은 그에 맞게 바꿔도 돼요).

## 만들기 표(처음 값, 플레이해 보고 바꿔도 돼요)
| 묶음 | 만드는 것 | 재료 | 별가루 | 몇 번 |
|---|---|---|---|---|
| 도구 | 꿀 사과 `honeyApple` | 회복 사과 1 · 덩굴 조각 2 | 5 | 여러 번(가방에 5개까지) |
| 도구 | 큰 에너지 젤리 `bigJelly` | 에너지 젤리 1 · 메아리 수정 2 | 5 | 여러 번(3개까지) |
| 도구 | 재료 바구니 `lootBasket` | 덩굴 조각 3 · 신기루 모래 2 | 10 | 여러 번(3개까지) |
| 도구 | 행운 클로버 `luckyClover` | 숫자 조개 2 · 렌즈 조각 2 | 15 | 여러 번(3개까지) |
| 꾸미기 | 꽃 화관 `flowerCrown` | 덩굴 조각 5 · 메아리 수정 3 | 30 | 한 번 |
| 꾸미기 | 수정 머리띠 `crystalBand` | 메아리 수정 5 · 렌즈 조각 3 | 40 | 한 번 |
| 꾸미기 | 사막 두건 `sandHood` | 신기루 모래 5 · 숫자 조개 3 | 40 | 한 번 |
| 꾸미기 | 깃털 모자 `featherCap` | 말풍선 깃털 5 · 꼬리별 조각 3 | 60 | 한 번 |
| 꾸미기 | 별 털모자 `starBeanie` | 꼬리별 조각 5 · 균형 돌 3 | 60 | 한 번 |
| 꾸미기 | 무지개 모자 `rainbowCap` | 무지개 조각 3 · 균형 돌 3 · 말풍선 깃털 3 | 100 | 한 번 |
| 장식 | 꽃 아치 `flowerArch` | 덩굴 조각 6 · 숫자 조개 4 | 60 | 한 번 |
| 장식 | 무지개 연못 `rainbowPond` | 무지개 조각 2 · 렌즈 조각 4 | 80 | 한 번 |
| 장식 | 로비 동상 `robiStatue` | 균형 돌 4 · 꼬리별 조각 4 · 말풍선 깃털 4 | 120 | 한 번 |

| 강화 | 재료(그 장비를 얻는 장의 재료) | 별가루 | 최대 체력 |
|---|---|---|---|
| ★1 | 장 재료 3 | 20 | +2 |
| ★2 | 장 재료 5 | 40 | +4 |
| ★3 | 장 재료 3 · 무지개 조각 1 | 60 | +6 |

- 장비마다 "그 장의 재료"를 `recipes.ts`의 표로 정해요(가게의 잎 모자·나무 망치와 1장 장비는 덩굴 조각, 2장은 메아리 수정 … 8장은 균형 돌). 강화 체력은 ★까지의 합이에요(★3이면 +6). 장착한 장비의 강화만 셈에 들어가요.
- 새 아이템 설명(`desc`)에 효과와 "연습 대결에서만 써요" 같은 쓰임을 적어요.

## 1단계: 자료와 규칙
- 새 아이템 10개(도구 4, 꾸미기 6)를 공통 문서의 이름·키·희귀도로 `items.ts` 끝에 더해요. 꿀 사과는 `{ heal: 20, practiceOnly: true }`, 큰 에너지 젤리는 `{ energy: 4, practiceOnly: true }`, 재료 바구니·행운 클로버는 `practiceBuff`예요. 꾸미기는 `kind: 'cosmetic'`, `slot: 'hat'`, `overlay`, 능력치 없음이에요.
- `recipes.ts`: 위 표를 자료로 둬요(도구·꾸미기·장식, 강화 단계, 장비 → 재료 표). 장식은 `{ id, name, icon(그림 키), flag: 'decor:<id>' }`처럼 둬요.
- `craft.ts`(순수 함수): 만들 수 있는지와 까닭(재료가 모자라요 · 별가루가 모자라요 · 이미 만들었어요 · 가방이 가득 찼어요), 모자란 재료 목록, 강화 다음 단계와 비용, 강화 체력 합. 화면·`app`을 쓰지 않아요.
- `state.ts`: `craft(recipeId)`, `upgrade(itemId)`, `setLookHat(id | null)`, 연습 도구 켜기(`useItem`이 `practiceBuff`를 알게)를 더해요. 재료와 별가루를 빼고 결과를 주는 일은 **한 번에** 해요(중간에 실패하면 아무것도 바뀌지 않아요). 저장 이벤트는 지금 메서드들처럼 내요.
- `tests/craft.test.ts`: 재료·별가루가 정확히 빠지고 결과가 들어와요 · 모자라면 아무것도 바뀌지 않아요 · 한 번만 만드는 것은 두 번 안 돼요 · 가방 한도 · 강화 ★1→★3과 ★3 다음은 없음 · 장착한 장비의 강화만 체력에 더해짐 · 꾸미기는 장착 칸과 능력치를 바꾸지 않음 · 행운 클로버·재료 바구니를 켜면 다음 전리품 한 번에만 쓰임 · `practiceOnly` 도구는 연습 대결이 아니면 쓰이지 않음 · 옛 저장(`look`·`upgrades`·`practice` 없음)을 불러와도 돼요.

## 2단계: 공방 작업대 화면
- `workroom.ts`의 `workbench`를 **같은 id·자리·그림**으로 `type: 'craft'`로 바꿔요. 가까이 가면 행동 단추가 '만들기'예요.
- 작업대를 누르면 만들기 창(`src/ui/craft.ts`)이 열려요. 가게 창과 같은 틀(제목, 내 별가루, 닫기)을 써요.
  - 탭: 도구 · 꾸미기 · 장식 · 강화
  - 칸마다 만드는 것의 아이콘·이름·짧은 설명, 재료 아이콘과 "가진 수/필요한 수"(모자라면 붉은 글씨), 별가루, '만들기' 단추
  - 모자란 재료를 누르면 "2장 메아리 박쥐와 연습 대결에서 모아요"처럼 어디서 얻는지 알려 줘요(아직 그 장을 마치지 않았으면 "2장을 마치면 모을 수 있어요").
  - 만들면 `craft` 소리, 결과 아이템이 작업대에서 튀어나오는 짧은 움직임(동작 줄이기에서는 끄기), "꽃 화관을 만들었어요!"
  - 강화 탭은 가진 장비만 보여 주고, 지금 별(★0~3)과 다음 강화의 재료·별가루·체력 변화를 보여 줘요.
- 작업대는 지금처럼 길을 막고(`objectSolid`), 공방에 들어온 곳에서 작업대 옆까지 걸어갈 수 있어요. `tests/craft.test.ts`에서 확인해요.
- 공방 손님(`visitor-ranger`)의 말은 바꾸지 않아요.

## 3단계: 연습 도구와 꾸미기
- **전투 아이템 줄**: 사과·젤리 단추를 묶어 "쓸 수 있는 소모품" 목록으로 만들어요. 정화 전투·미션 전투에서는 지금처럼 회복 사과·에너지 젤리만, 연습 대결에서는 꿀 사과·큰 에너지 젤리도 보여요. 지금 단추의 글·동작·한 판 사용 규칙은 그대로예요. 좁은 화면(320px)에서 줄이 넘치지 않게 해요.
- **재료 바구니·행운 클로버**: 가방의 소모품 탭에서 '쓰기'를 누르면 다음 연습 대결 전리품에 켜져요(`practice.buffs`). 이미 켜져 있으면 "이미 준비했어요"라고 알려 주고 쓰지 않아요. 연습 대결 결과 화면에 "재료 바구니를 썼어요"처럼 보여요(C31의 결과 화면에 한 줄 더하기).
- **꾸미기 모자**: 가방에 '꾸미기' 탭을 더해요. 꾸미기 모자를 '쓰기'하면 모습만 바뀌고(`look.hat`), 장착한 모자의 능력치는 그대로예요. '벗기'를 하면 장착한 모자의 모습으로 돌아가요.
  - `src/game/rpg/look.ts`에 "지금 보이는 모자 겹침"을 고르는 함수를 두고, 맵·전투·초상화 세 곳이 모두 이 함수를 써요. 꾸미기 모자를 가지고 있지 않으면(옛 저장, 잘못된 id) 장착한 모자를 보여요.

## 4단계: 강화와 새 장식
- `derivedStats`가 장착한 장비의 강화 체력을 더해요. 가방의 장비 칸과 아이템 칸에 ★을 보여요(예: "별길 모자 ★2 · 체력 +4").
- 학습 우회 방지 테스트를 위 "미리 승인한 테스트 변경"대로 더하고, 기존 전투·가게 테스트가 그대로 통과해야 해요. 통과하지 않으면 강화 체력을 줄여요.
- **새 장식**: 만들면 `decor:<id>` 플래그가 켜지고 마을에 장식 물체가 나타나요(`village.ts`, id는 `decor-`로 시작, `when: { flag }`). 자리는 길·문·인물·표지판·상자·다른 장식과 겹치지 않고, 하루와 모든 시설까지 걸어갈 수 있어야 해요. 장식 그림은 C33이 그리고, 그림자·불빛 목록은 Claude가 합칠 때 채워요.
- 장식은 가게의 장식(별가루로 사는 6개)과 같은 플래그 방식이라, 마을 복구·시연 모드와 부딪히지 않는지 확인해요.

## 5단계: 정리
- `docs/tasks/codex-32-progress.md`에 단계별 한 일, 바꾼 숫자와 까닭, 확인 결과(1366×768·390×844·320×640, 동작 줄이기), 남은 문제를 적어요.
- 처음부터 끝까지 확인해요: 연습 대결로 재료 모으기 → 공방에서 도구 만들기 → 연습 대결에서 꿀 사과 쓰기 → 꾸미기 모자 쓰고 맵·전투·가방에서 모습 확인 → 강화 → 장식 만들기 → 마을에서 장식 보기.

## 하지 않는 것
- 무작위 결과(뽑기, 성공 확률이 있는 강화), 별가루를 거는 놀이
- 공격·방어·에너지 강화, 새 소모품을 정화·미션 전투에서 쓰게 하기
- 그림 그리기·`npm run assets`(C33), 오늘의 도전·놀이 기록(C34)
- 가게의 기존 상품·가격·장식 바꾸기

## 최종 보고
[공통 문서](codex-31-34-common.md)의 "최종 보고" 항목을 남겨요. 특히 바꾼 만들기·강화 숫자, 전투 아이템 줄을 바꾼 방법, 새 장식 자리(좌표), 타입 오류 때문에 고친 다른 파일을 적어요.
