# Codex 작업 C33 — 새 아이템·꾸미기·장식 그림

## 목표
C31이 넣어 둔 새 그림 키 **35개**를 고해상도(2배) 픽셀아트로 그려요. 재료·연습 도구·꾸미기 모자·마을 장식·오늘의 도전 게시판과, 지금 다른 장비의 그림을 빌려 쓰는 장비 다섯 개의 자기 그림이에요. 그림만 그리고 게임 코드는 거의 고치지 않아요(마지막 단계의 아이템 그림 연결만).

**C31이 main에 합쳐진 뒤 시작해요.** C32(공방 만들기)와 **동시에** 해도 돼요. 서로 고치는 파일이 겹치지 않아요(이 작업의 `items.ts` 변경은 다섯 아이템의 그림 이름 두 칸뿐이에요).

## 먼저 읽을 것
1. `AGENTS.md`, [codex-31-34-common.md](codex-31-34-common.md)(**아이템 목록과 그림 키 표**, 이름과 쓰임을 보고 그려요)
2. `docs/asset-spec.md` — "고해상도 그림(2배 밀도)"
3. `src/game/assets.ts` — C31이 더한 35개 키의 크기·프레임·설명(계약)
4. 바로 앞의 그림 작업: `docs/tasks/codex-20-fruitshop.md`·`codex-20-progress.md`(검토판·검사 도구 방식), `docs/tasks/codex-16-progress.md`(겹침 정렬 검사 `assets-src/tools/check-c16-robi.mjs`)
5. 참고만(고치지 않아요): 지금 아이템 아이콘(`assets-src/hires/icon/icon-item-*.txt`), 모자·도구 겹침(`assets-src/hires/overlay/equip-hat-*.txt`, `equip-tool-*.txt`), 주인공(`char-player`), 마을 장식(`prop-fountain`, `prop-crystal`, `prop-banner`), 희귀도 색(`src/ui/rewards.css`의 C31 희귀도 테두리)

## 작업 폴더와 포트
- 작업 폴더 `C:\code\elai-wt\codex-33`, 브랜치 `codex/33-item-art`(C31을 합친 `main`에서 시작해요)
- 개발 서버 `npm run dev -- --port 5193 --strictPort`. **5173은 쓰지 않아요.** 그림만 볼 때 `http://localhost:5193/?gallery`

## 고쳐도 되는 파일
- `assets-src/**`(단, `palette.json`은 바꾸지 않아요), `scripts/build-assets.mjs`, `public/assets/**`(스크립트가 만드는 결과물)
- `docs/tasks/codex-33-progress.md`(진행 기록, 새로 만들어요)
- 5단계만: `src/data/rpg/items.ts`의 `dataVest`·`researchBoots`·`starCap`·`scribeBrush`·`ethicsCloak`의 `icon`·`overlay` 값

그 밖의 파일(`src/**`, `tests/**`, 다른 `docs/**`, `package.json` 등)은 고치지 않아요. 키·크기·프레임 수는 `assets.ts` 목록 그대로예요. 바꿔야 할 것 같으면 진행 기록과 최종 보고의 "필요한 변경"에 적어요.

## 공통 규칙
- **팔레트**: 64색이 가득 찼어요. 지금 색만 써요. 무지개 모자·무지개 조각·무지개 연못도 지금 색을 이어서 무지개를 만들어요.
- **원본**: 2배 원본은 `assets-src/hires/<kind>/<key>.txt`예요. 원본이 없는 키는 `npm run assets`가 건너뛰어요(게임은 임시 그림). 그래서 단계마다 그린 키만으로도 통과해요.
- **규격**: 크기는 정확히 목록 × 2, 반투명 픽셀 없음, 발밑 그림자 없음(게임이 그려요). 소품은 발이 아래 가운데에서 4px 위예요.
- **스타일**: C11~C30처럼 빛은 왼쪽 위, 바깥 외곽선, 재질마다 3~4단 명암이에요.
- **아이콘(32×32 PNG)**: 가방·가게·결과 화면에서 24~48px로 보여요. 테두리 1~2px 안쪽에 한 물건을 크게, 어두운 창과 크림 바탕 위 모두에서 잘 보이게 그려요.
  - 재료 아홉 가지는 **모양만 보고도** 서로 구별돼요(색만 다르게 하지 않아요). 이름의 뜻을 살려요: 메아리 수정(소리 물결이 보이는 수정), 신기루 모래(아른거리는 모래 주머니), 숫자 조개(숫자 무늬 조개), 렌즈 조각(반짝이는 둥근 유리 조각), 꼬리별 조각(꼬리가 있는 작은 별 조각), 말풍선 깃털(말풍선 모양 무늬 깃털), 균형 돌(저울처럼 반반 나뉜 돌), 무지개 조각(무지개빛 결정, 가장 화려하게).
  - 희귀도가 높을수록 조금 더 반짝이게 하되, 희귀도 테두리는 화면이 그려요(아이콘에 테두리 색을 넣지 않아요).
- **겹침(16×24 ×10프레임 → 32×48 ×10)**: 지금 `equip-hat-*`처럼 주인공(`char-player`)의 10프레임 머리 위치를 정확히 따라가요. 걷기·전투 프레임에서 모자가 머리에서 떨어지거나 얼굴을 가리지 않아요. `equip-tool-scribe`는 지금 `equip-tool-*`처럼 손 위치를 따라가요.
- **장식·게시판(소품)**: 마을 소품과 같은 크기 느낌이에요. 꽃 아치(아치 위 꽃), 무지개 연못(작은 둥근 연못, 무지갯빛 물), 로비 동상(받침 위 로비, 돌 색), 오늘의 도전 게시판(나무 게시판에 종이 세 장과 별 도장 — 글자는 그리지 않아요).
- 실제 브랜드·로고·글자·숫자 가격표·돈 모양은 그리지 않아요(숫자 조개의 무늬는 작은 점·선으로 숫자 느낌만 내요).

## 단계(차례대로 해요)
| 단계 | 이름 | 키(2배 PNG 크기) |
|---|---|---|
| 1 | 재료 아이콘(8) | `icon-item-echo-crystal`, `icon-item-mirage-sand`, `icon-item-number-shell`, `icon-item-lens-shard`, `icon-item-comet-piece`, `icon-item-word-feather`, `icon-item-fair-stone`, `icon-item-rainbow-shard` 32×32 |
| 2 | 연습 도구·꾸미기 아이콘(10) | `icon-item-honey-apple`, `icon-item-big-jelly`, `icon-item-basket`, `icon-item-clover`, `icon-item-flower-crown`, `icon-item-crystal-band`, `icon-item-sand-hood`, `icon-item-feather-cap`, `icon-item-star-beanie`, `icon-item-rainbow-cap` 32×32 |
| 3 | 꾸미기 모자 겹침(6) | `equip-hat-flower`, `equip-hat-crystal`, `equip-hat-sand`, `equip-hat-feather`, `equip-hat-beanie`, `equip-hat-rainbow` 32×48(10프레임) |
| 4 | 장식과 게시판(4) | `prop-flower-arch` 64×64, `prop-rainbow-pond` 64×48, `prop-robi-statue` 48×64, `prop-challenge-board` 48×64 |
| 5 | 장비 자기 그림(7) | `icon-item-data-vest`, `icon-item-research-boots`, `icon-item-star-cap`, `icon-item-scribe-brush`, `icon-item-ethics-cloak` 32×32, `equip-hat-star`·`equip-tool-scribe` 32×48(10프레임). 다 그리면 `items.ts`의 다섯 아이템이 새 그림을 쓰게 바꿔요 |

꿀 사과·큰 에너지 젤리·꾸미기 모자 아이콘은 기존 회복 사과·에너지 젤리·모자 아이콘과 같은 집안처럼 보이면서 한눈에 달라요. 꾸미기 모자 아이콘은 겹침 그림과 같은 모자예요.

## 단계마다 할 일
1. 그 단계의 2배 원본을 그려요.
2. `npm run assets && npm test && npm run build`가 통과해야 해요.
3. 검토판 `assets-preview/compare-33-<단계 번호>.png`를 만들어요(커밋되지 않아요).
   - **왼쪽 임시 그림 / 오른쪽 새 그림**으로 나란히 보여 줘요.
   - 아이콘은 어두운 창·크림 바탕 위 48px·24px로 보여 줘요. 1단계는 재료 아홉 개(덩굴 조각 포함)를 한 줄로 놓아 모양이 서로 구별되는지 보여 줘요.
   - 겹침은 주인공 10프레임 위에 겹친 모습을 보여 줘요. 기존 모자 하나도 함께 놓아 크기·높이를 비교해요. `check-c16-robi.mjs`처럼 겹침이 주인공 머리·손을 따라가는지 검사하는 도구를 만들어도 돼요(`assets-src/tools/check-c33.mjs`).
   - 소품은 마을 바닥 타일 위에 놓은 모습과 같은 크기의 이웃 소품(분수·수정·깃발)을 함께 보여 줘요.
4. 진행 기록 `docs/tasks/codex-33-progress.md`에 결과를 적어요(아래 형식).
5. 사용자가 단계마다 커밋하라고 했으면 작업 브랜치 `codex/33-item-art`에 커밋 하나를 해요. 메시지는 `C33-<단계>: <이름>`이에요(예: `C33-1: 재료 아이콘 2배 그림`).

중간에 멈췄다가 다시 시작하면 진행 기록을 먼저 읽고 끝나지 않은 단계부터 이어서 해요.

## 게임에서 보기(포트 5193만 써요)
- 그림만 볼 때: `http://localhost:5193/?gallery`
- 가방에서 보기: "이 기기에서 체험"으로 시작해 콘솔에 `__app.state.addItem('rainbowShard', 1)`처럼 넣고 가방을 열어요(5193의 이 기기 저장에만 남아요).
- 모자 겹침: C32가 아직 합쳐지지 않았으면 꾸미기 탭이 없어요. 갤러리와 검토판으로 확인하고, 콘솔에서 `__app.state.data.equipment.hat = 'starCap'`처럼 장착 모자를 바꿔 5단계의 `equip-hat-star`를 맵에서 봐요.
- 장식·게시판은 C32·C34가 맵에 놓아요. 이 작업에서는 갤러리와 검토판으로 확인해요.

## 진행 기록 형식(`docs/tasks/codex-33-progress.md`)
단계마다 아래를 적어요.
- 완료한 키 / 못 한 키, 아틀라스 크기
- 그림자·불빛 표(4단계 소품만). Claude가 이 표를 보고 `shadow.ts`, `light.ts` 목록을 맞춰요.

  | 키 | 발밑 그림자 너비(논리 px, 없으면 "없음") | 불빛(높이: 아래에서 그림 높이의 %, 반지름 논리 px, 색) |
  |---|---|---|
  | 예: `prop-rainbow-pond` | 없음(바닥에 붙은 연못) | 20%, 10, 하늘색 |

- 더 있으면 좋을 색, Claude가 봐 줬으면 하는 그림, 고민한 점

## 완료 기준(단계마다)
- 그 단계의 키가 모두 `density: 2`이고 PNG·아틀라스 프레임이 정확히 2배예요.
- 아틀라스가 한 장 4096×4096 이내예요(지금 2048×2048. 넘치면 멈추고 보고해요).
- `npm test`와 `npm run build`가 통과해요.
- 팔레트가 그대로예요(`assets-src/palette.json`을 바꾸지 않았어요).
- 겹침이 10프레임 모두 주인공 머리(손)에 맞아요.

## 확인 명령
```bash
npm run assets && npm test && npm run build
```

## 최종 보고(마지막 메시지: 모든 단계를 마쳤거나 멈출 때)
- 단계별로 그린 키와 남은 키, 커밋 목록, 아틀라스 크기
- `npm test`·`npm run build` 결과와 테스트 수
- 그림자·불빛 표(4단계)
- 검토판 경로와 Claude가 특히 봐 줬으면 하는 그림
- 필요한 변경(지시서 범위 밖이라 고치지 않은 것)
