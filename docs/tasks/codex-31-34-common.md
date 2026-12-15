# C31~C34 공통 규칙과 설계 — 게임성 확장(연습 대결·전리품·공방·아케이드 도전)

먼저 끝낸 학생이 **다시 하고 싶은 거리**를 만들어요. 정화한 몹과 연습 대결을 하고(복습), 재료를 모아, 마을 공방에서 도구·꾸미기·장식을 만들고, 매일 도전과 기록을 쌓아요. 사용자가 정해서 이번에는 **엔진까지 Codex가** 지시서대로 만들어요. Claude는 지시서·계약 준비·검토와 병합을 맡아요.

| 작업 | 지시서 | 작업 폴더 · 브랜치 | 포트 | 시작 조건 |
|---|---|---|---|---|
| C31 | [codex-31-practice-loot.md](codex-31-practice-loot.md) 연습 대결과 전리품, 전투 손맛, 새 그림 키 | `C:\code\elai-wt\codex-31` · `codex/31-practice-loot` | 5191 | 바로 |
| C32 | [codex-32-craft.md](codex-32-craft.md) 마을 공방 만들기·꾸미기·연습 도구·장비 강화·새 장식 | `C:\code\elai-wt\codex-32` · `codex/32-craft` | 5192 | C31이 main에 합쳐진 뒤 |
| C33 | [codex-33-item-art.md](codex-33-item-art.md) 새 아이템·꾸미기·장식 그림 | `C:\code\elai-wt\codex-33` · `codex/33-item-art` | 5193 | C31이 합쳐진 뒤(C32와 **동시에** 해도 돼요) |
| C34 | [codex-34-arcade.md](codex-34-arcade.md) 오늘의 도전·놀이 기록 도전·수집 칭호 | `C:\code\elai-wt\codex-34` · `codex/34-arcade` | 5194 | C32가 합쳐진 뒤 |

작업 폴더는 앞 작업이 main에 합쳐진 뒤 Claude가 만들어요. 각 창은 자기 지시서와 이 문서를 함께 따라요.

## 절대 하지 않는 것
- **`main` 체크아웃·커밋·머지·push, 브랜치 바꾸기, 배포를 하지 않아요.** 끝나면 Claude가 검토한 뒤 합쳐요.
- `codex exec`처럼 다른 Codex를 띄우지 않아요.
- `supabase/**`, `src/services/**`, `src/teacher/**`, `src/missions/core/types.ts`, `docs/asset-spec.md`, `package.json`·잠금 파일, `vercel.json`, `vite.config.ts`, `index.html`, `teacher.html`, `assets-src/palette.json`은 고치지 않아요.
- 새 라이브러리를 넣지 않아요. 브라우저 자동화 도구나 그 결과물을 저장소에 넣지 않아요.
- `src/data/schema.ts`, `src/game/assets.ts`는 **자기 지시서의 "미리 승인한 계약 변경"에 적힌 곳만** 고쳐요.
- 효과음 이름(`SfxName`)은 Claude가 미리 `rare`(희귀 전리품), `combo`(연속 막기), `craft`(만들기)를 넣어 두었어요. 소리 모양은 `src/fx/sfx.ts`의 `CUES`에서 다듬어도 돼요. 새 이름은 더하지 않아요.

## 학습과 성장 규칙(가장 중요해요)
1. **처음 정화와 미션은 그대로예요.** 몹의 체력·공격·방어·행동 순서·경험치·동전·처음 정화 때의 `drops`, 미션 보상, 레벨 성장 곡선(`src/data/rpg/levels.ts`)을 바꾸지 않아요. 지금 모든 보상을 다 받아도 경험치 2,037, 레벨 18이에요. 이 값이 바뀌지 않아야 해요.
2. **연습 대결은 경험치를 주지 않아요.**
3. **능력치는 조금만 늘어요.** 강화는 최대 체력만 올려요(에너지·공격·방어는 그대로예요. 에너지는 한 판에 놓는 카드 수를 바꿔서 학습 우회 방지에 닿아요). 새 소모품(꿀 사과·큰 에너지 젤리)은 **연습 대결에서만** 써요. 기존 회복 사과·에너지 젤리는 지금처럼 모든 전투에서 써요.
4. **학습 우회 방지 테스트를 약하게 만들지 않아요.** `tests/battle.test.ts`의 우회 방지 테스트는 그대로 통과해야 해요. C32는 강화를 더한 경우도 테스트로 지켜요.
5. **운은 거들기만 해요.** 연습 대결 전리품은 그 장의 재료가 꼭 나오고, 별 평가가 좋으면 더 나와요. 희귀 재료(무지개 조각)는 확률로 나오지만 일정 횟수 안에는 꼭 나와요(천장). 별가루나 재료를 걸고 무작위로 뽑는 상자는 만들지 않아요. 만들기와 강화는 늘 정해진 결과예요.
6. **수업 흐름을 지켜요.** 연습 대결은 그 몹의 장을 마친 뒤(`<장 id>-clear` 플래그, 예: `ch3-clear`) 열려요. 목표 안내·길 안내·문 열림·필수 미션·교사 페이지 진도는 바뀌지 않아요. 연습 대결과 만들기는 미션 기록(`missions`)이나 과정 기록(`process`)을 만들지 않아요.
7. **하루 한도**(기기의 오늘 날짜 `YYYY-MM-DD`, 지역 시간): 연습 대결 전리품은 하루 6번, 연습 대결 별가루는 하루 30개, 오늘의 도전 별가루는 하루 30개까지예요. 한도가 지나도 연습 대결은 할 수 있고, "오늘 전리품은 다 모았어요" 같은 말로 알려 줘요.

## 지금 학생 기록을 지켜요
- 이미 진행 중인 저장(`elai-save-v1`, 학급 저장, 시연 저장 `elai-save-v1:demo`)을 그대로 불러와야 해요. 새 저장 필드는 모두 **선택 필드**(`?`)이고, 없으면 기본값으로 읽어요. 저장 버전(`version: 1`)은 그대로예요.
- 기존 미션·파트·맵·물체·아이템·몹·놀이 판의 id를 바꾸지 않아요. 필수 미션을 새로 넣지 않아요.
- 시연 모드(`/?demo`)는 지금처럼 동작하고 일반 저장을 읽거나 바꾸지 않아요.

## 함께 쓰는 아이템 목록
이름·키는 이 표를 그대로 써요. 설명(`desc`)은 각 작업이 써요(2줄, 한 줄 24자 이내, 해요체). 그림 키는 **C31이 모두** `src/game/assets.ts`에 더하고(임시 그림), **C33이** 그려요.

### 재료(`kind: 'material'`, C31)
| id | 이름 | 나오는 곳 | 희귀도 | 그림 키 |
|---|---|---|---|---|
| `vine` | 덩굴 조각(이미 있어요) | 1장 덩굴 슬라임·버그 벌레 | common | `icon-item-vine`(있어요) |
| `echoCrystal` | 메아리 수정 | 2장 메아리 박쥐 | common | `icon-item-echo-crystal` |
| `mirageSand` | 신기루 모래 | 3장 신기루 도마뱀 | common | `icon-item-mirage-sand` |
| `numberShell` | 숫자 조개 | 4장 안개 해파리 | common | `icon-item-number-shell` |
| `lensShard` | 렌즈 조각 | 5장 변신 슬라임 | uncommon | `icon-item-lens-shard` |
| `cometPiece` | 꼬리별 조각 | 6장 별똥 여우 | uncommon | `icon-item-comet-piece` |
| `wordFeather` | 말풍선 깃털 | 7장 수다 앵무새 | uncommon | `icon-item-word-feather` |
| `fairStone` | 균형 돌 | 8장 장난 그림자 | rare | `icon-item-fair-stone` |
| `rainbowShard` | 무지개 조각 | 모든 연습 대결(희귀) | legend | `icon-item-rainbow-shard` |

화폐는 화면에서 '별가루'라고 해요(가게는 '동전'이라고도 해요). 재료 이름에 '별가루'를 쓰지 않아요.

### 연습 도구(`kind: 'consumable'`, C32)
| id | 이름 | 효과 | 희귀도 | 그림 키 |
|---|---|---|---|---|
| `honeyApple` | 꿀 사과 | 연습 대결에서 체력 20 회복 | uncommon | `icon-item-honey-apple` |
| `bigJelly` | 큰 에너지 젤리 | 연습 대결에서 에너지 4 | uncommon | `icon-item-big-jelly` |
| `lootBasket` | 재료 바구니 | 다음 연습 대결 전리품 1번: 그 장 재료 +1 | uncommon | `icon-item-basket` |
| `luckyClover` | 행운 클로버 | 다음 연습 대결 전리품 1번: 무지개 조각 확률 2배 | rare | `icon-item-clover` |

### 꾸미기 모자(`kind: 'cosmetic'`, 자리 `hat`, 능력치 없음, C32)
| id | 이름 | 희귀도 | 아이콘 | 겹침 그림 |
|---|---|---|---|---|
| `flowerCrown` | 꽃 화관 | uncommon | `icon-item-flower-crown` | `equip-hat-flower` |
| `crystalBand` | 수정 머리띠 | uncommon | `icon-item-crystal-band` | `equip-hat-crystal` |
| `sandHood` | 사막 두건 | uncommon | `icon-item-sand-hood` | `equip-hat-sand` |
| `featherCap` | 깃털 모자 | rare | `icon-item-feather-cap` | `equip-hat-feather` |
| `starBeanie` | 별 털모자 | rare | `icon-item-star-beanie` | `equip-hat-beanie` |
| `rainbowCap` | 무지개 모자 | legend | `icon-item-rainbow-cap` | `equip-hat-rainbow` |

### 마을 장식(만들기로 얻는 장식, C32)
| id | 이름 | 그림 키(크기) |
|---|---|---|
| `flowerArch` | 꽃 아치 | `prop-flower-arch`(32×32) |
| `rainbowPond` | 무지개 연못 | `prop-rainbow-pond`(32×24) |
| `robiStatue` | 로비 동상 | `prop-robi-statue`(24×32) |

### 오늘의 도전 게시판(C34)
| 그림 키(크기) | 쓰는 곳 |
|---|---|
| `prop-challenge-board`(24×32) | 마을 광장의 "오늘의 도전" 게시판 |

### 자기 그림을 얻는 장비(지금은 앞 장비 그림을 빌려 써요, C33이 바꿔요)
| 아이템 | 새 아이콘 | 새 겹침 그림 |
|---|---|---|
| `dataVest` 기록가 조끼 | `icon-item-data-vest` | — |
| `researchBoots` 연구원 신발 | `icon-item-research-boots` | — |
| `starCap` 별길 모자 | `icon-item-star-cap` | `equip-hat-star` |
| `scribeBrush` 정직한 기록 붓 | `icon-item-scribe-brush` | `equip-tool-scribe` |
| `ethicsCloak` 함께 자라는 망토 | `icon-item-ethics-cloak` | — |

새 그림은 모두 35개예요: 아이콘 23개(16×16), 겹침 8개(16×24, 10프레임, 지금 `equip-hat-*`과 같은 틀), 소품 4개(장식 3개와 게시판). 고해상도 규칙대로 목록 크기의 2배로 그려요.

## 연습 대결 숫자(C31이 만들고 C32·C34가 써요)
| 항목 | 값 |
|---|---|
| 별 평가 | ★3 받은 피해 0 · ★2 최대 체력의 30% 이하 · ★1 이김 |
| 기본 전리품 | 그 장 재료 1개, ★3이면 1개 더, 재료 바구니를 켰으면 1개 더 |
| 연승 | 같은 날 지거나 물러나지 않고 3연승·6연승을 하면 그 장 재료 1개 더 |
| 무지개 조각 | 10%(행운 클로버를 켰으면 20%). 무지개 조각 없이 전리품을 받은 7번째에는 꼭 나와요 |
| 별가루 | 몹 동전의 절반(내림), 하루 30개까지 |
| 하루 전리품 | 이긴 연습 대결 6번까지 |

숫자는 플레이해 보고 바꿀 수 있지만, 바꾸면 까닭을 진행 기록에 적고 이 문서의 표는 Claude가 고쳐요(지시서 범위 밖이면 최종 보고에 적어요).

## 다른 창과 겹치지 않게
- 자기 지시서의 "고쳐도 되는 파일"만 고쳐요. 꼭 필요한 다른 변경은 최종 보고의 **필요한 변경**에 적어요.
- 새 화면의 스타일은 `src/ui/styles.css`에 넣지 않고 **자기 모듈 옆 새 CSS 파일**을 만들어 그 모듈에서 `import`해요(예: `src/ui/craft.css`).
- 여러 작업이 함께 고치는 파일(`src/game/rpg/state.ts`, `src/game/scenes/WorldScene.ts`, `src/data/rpg/items.ts`, `src/data/schema.ts`)은 지시서가 정한 자리에만 더하고, 파일을 다시 정렬하거나 서식을 바꾸지 않아요.
- `npm run assets`와 `public/assets/**`, `assets-src/**` 변경은 **C33만** 해요.
- `docs/tasks/README.md`, `CLAUDE.md`, `AGENTS.md`, 이 공통 문서는 아무도 고치지 않아요(Claude가 합칠 때 고쳐요).

## 학생에게 보이는 글
- 해요체예요. 말풍선은 한 번에 2줄 이내, 한 줄 약 20자예요(테스트는 24자까지 봐요). `tests/student-text.test.ts`가 아이템·맵·이야기 글을 검사해요. 새 화면 글도 같은 규칙으로 써요.
- 0~3장 학생도 읽어요. 쉬운 낱말을 쓰고, 어려운 말은 뜻을 함께 적어요.
- 실존 인물·브랜드·기존 게임의 이름과 캐릭터를 쓰지 않아요.
- 몹은 고장 난·장난꾸러기 존재이고, 이기면 수리·정화돼요. 연습 대결은 "연습 대결", "겨뤄 봐요"처럼 말해요. "죽이다, 처치, 피, 사냥, 털다" 같은 말은 쓰지 않아요. '파밍'·'드롭' 같은 게임 말 대신 "재료 모으기", "전리품", "얻었어요"를 써요.
- 이름·주소·전화번호·학교·얼굴 사진을 묻거나 입력하게 하지 않아요.

## 코드와 테스트
- TypeScript strict를 지키고 `any`를 쓰지 않아요. 화면 글은 한국어, 식별자는 영어예요.
- 기존 테스트를 지우거나 약하게 바꾸지 않아요. **자기 지시서의 "미리 승인한 테스트 변경"만** 고칠 수 있어요.
- 확률·날짜·한도처럼 화면 없이 검사할 수 있는 규칙은 순수 함수로 나누고, 난수(`rng: () => number`)와 오늘 날짜를 인자로 받아 테스트해요.
- 끝낸 단계마다 `npm test && npm run build`가 통과해야 해요.

## 개발 서버와 브라우저 확인
- 자기 포트만 써요: `npm run dev -- --port <포트> --strictPort`. **5173은 쓰지 않아요**(사용자의 저장 기록이 있어요). 다 쓰면 꺼 주세요.
- 작업 폴더에는 `.env`가 없어서 제목 화면이 바로 "이 기기에서 체험"이에요. 학급 서버에 연결하지 않아요.
- 개발 서버에서는 `window.__app`을 쓸 수 있어요. `/?demo`의 시연 메뉴 **장으로 가기**로 장을 마친 상태를 바로 만들 수 있어요.
- 새 화면은 1366×768, 390×844, 320×640에서 가로 넘침과 잘린 글이 없는지 확인해요. 동작 줄이기(`prefers-reduced-motion`)를 켠 경우에도 확인해요.

## 단계마다 할 일
1. 그 단계를 끝내고 `npm test && npm run build`를 통과시켜요.
2. 브라우저에서 실제로 눌러 확인해요.
3. `docs/tasks/codex-<번호>-progress.md`에 한 일, 확인 결과, 남은 문제를 적어요.
4. 사용자가 단계마다 커밋하라고 했으면 자기 브랜치에 커밋 하나를 해요. 메시지는 `C<번호>-<단계>: <이름>`이에요.

중간에 멈췄다가 다시 시작하면 진행 기록과 `git log`를 먼저 보고 끝나지 않은 단계부터 이어서 해요. 시간이 모자라면 앞 단계부터 끝내고, 뒤 단계는 남겨 두고 보고해요.

## 최종 보고(마지막 메시지)
- 단계별로 끝낸 것과 남은 것, 커밋 목록
- `npm test`·`npm run build` 결과와 테스트 수
- 브라우저에서 확인한 것과 직접 확인하지 못한 것(실제 휴대폰 터치, 교실 스피커 등)
- 정한 숫자(확률·한도·값)와 바꾼 까닭
- Claude가 특히 봐 줬으면 하는 엔진 변경(파일과 까닭), 학생 글
- 필요한 변경(지시서 범위 밖이라 고치지 않은 것)
