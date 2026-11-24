# Codex 작업 C26 — 7장 프롬프트 더 해 보기(제안 5~8)

## 목표
C25로 7장 필수 미션은 "조건 세우기 → 예상 → 확인 → 원인 찾기 → 자료로 확인" 흐름을 갖췄어요. 이번에는 먼저 끝낸 학생이 더 깊이 생각하도록 **선택 미션 네 개**를 더해요. 이번 작업은 **엔진과 자료를 모두** Codex가 만들어요. Claude가 끝난 뒤 검토해요.

| 단계 | 미션(선택) | 엔진 | 학생이 하는 생각 |
|---|---|---|---|
| 1 | — | 여러 의뢰(`cases`)와 글투(`style`) | — |
| 2 | `ch7-p2-x1` 같은 안내, 다른 독자 | `cases.mode: 'each'` | 읽는 사람과 쓰임이 다르면 좋은 주문서도 달라요. 언제나 좋은 주문서는 없어요. |
| 3 | `ch7-p2-x2` 예시를 보여 주며 부탁하기 | 예시 카드(`examples`) | 젠은 보여 준 예시를 닮게 답해요. 틀리거나 치우친 예시도 따라 해요(5장 '예시로 배우기'와 같은 원리). |
| 4 | `ch7-p3-x2` 애매한 그림 부탁 되묻기 | 되묻기(`clarify`) | 부탁이 애매하면 먼저 물어 목표를 또렷하게 해요. 개인정보는 묻지 않아요. |
| 5 | `ch7-p2-x3` 주문서 틀 만들기 | `cases.mode: 'shared'` | 주문서 틀 하나로 서로 다른 의뢰 세 개를 모두 해결해요(3장 '세 길을 센서 프로그램 하나로'와 같은 일반화). |
| 6 | 정리 | — | 문서, 진행 기록, 화면 확인 |

**차례대로 하고 단계마다 커밋해요.**

## 먼저 읽을 것
1. `AGENTS.md`, `docs/tasks/codex-22-24-common.md`(공통 규칙을 따르되, 작업 폴더·포트·고쳐도 되는 파일은 이 지시서를 따라요)
2. `docs/tasks/codex-25-ch7-deep-prompt.md`, `docs/tasks/codex-25-progress.md`(C25가 만든 7장)
3. `src/data/schema.ts`의 `PromptOption`·`PromptData`, `src/data/chapters/ch7.ts`, `imagePromptData.ts`
4. 엔진: `src/missions/prompt/**`(`PromptMission`, `PromptDiagnose`, `evaluate.ts`의 `evaluatePrompt`·`promptProblems`, `render.ts`, `image.ts`)
5. 선택 미션 규칙: `src/data/chapters/index.ts`의 `requiredMissions`, `src/game/rpg/progress.ts`의 `canStart`, `src/game/rpg/guide.ts`의 `extraMissionFor`, `src/data/maps/workshop.ts`의 젠, `tests/extra-content.test.ts`, `tests/optional-missions.test.ts`
6. 테스트: `tests/promptThinking.test.ts`, `tests/mission-checks.test.ts`, `tests/ch7-*.test.ts`

## 작업 폴더와 포트
- 작업 폴더 `C:\code\elai-wt\codex-26`, 브랜치 `codex/26-ch7-more-prompt`(지금의 `main`에서 시작)
- 개발 서버 `npm run dev -- --port 5186 --strictPort`. **5173은 쓰지 않아요.**
- `/?demo` → **시연 → 미션 바로 열기 → 7장**에서 새 선택 미션을 바로 열 수 있어요. 젠이 필수 미션 뒤에 선택 미션을 차례로 제안하는 흐름은 일반 모드(이 기기에서 체험)로 확인해요. 개발 서버의 `window.__app`도 쓸 수 있어요.

## 고쳐도 되는 파일
| 단계 | 파일 |
|---|---|
| 모든 단계 | 새 테스트 `tests/**`, `docs/tasks/codex-26-progress.md` |
| 1, 3, 4 | `src/data/schema.ts`(아래 "미리 승인한 계약 변경"만), `src/missions/prompt/**`, 새 CSS `src/missions/prompt/prompt-more.css`(그 모듈에서 `import`) |
| 2~5 | 새 파일 `src/data/chapters/ch7More.ts`(네 미션 자료), `src/data/chapters/ch7.ts`(import 한 줄과 파트 `missions` 끝에 미션 참조만), `src/data/maps/workshop.ts`(젠의 `missions` 목록만) |
| 2 | `tests/extra-content.test.ts`의 첫 테스트("열한 선택 미션은…")만, 아래 "미리 승인한 테스트 변경"대로 |
| 6 | `docs/curriculum.md`의 "7. 생성형 AI 수업 안내(7장)" 끝에 '더 해 보기' 문단 하나 |

`src/ui/styles.css`, `src/teacher/**`, `src/data/lessonGuide.ts`, 다른 장, C25가 만든 필수 미션(`ch7-p1-m1`, `ch7-p2-m1`~`m3`, `ch7-boss-*`)은 고치지 않아요. 꼭 필요하면 최종 보고의 **필요한 변경**에 적어요.

## 지금 학생 기록을 지켜요
- 새 미션은 모두 `optional: true`, 보상은 **동전 5~10개만**이에요(경험치·아이템·플래그 없음). 필수 미션은 새로 넣지 않아요.
- 기존 미션 id·보상·순서를 바꾸지 않아요. 새 선택 미션은 그 파트의 필수 미션 **뒤에** 둬요.
- C25 기능(기준표 `criteria`, 원인 찾기 `diagnose`, 다음 말 `windows`·`samples`, 두 답 비교 `asks`)과 기존 미션은 지금처럼 동작해야 해요.
- 결과는 학생의 선택으로만 정해져요. 젠의 답은 미리 써 둔 글이고, 운이나 무작위로 바뀌지 않아요.

## 미리 승인한 계약 변경(`src/data/schema.ts`)
아래 모양 그대로 더해요. 이름과 뜻을 바꾸지 않아요.

```ts
export interface PromptOption {
  // …기존 필드…
  /** how 칸: 글투 열쇠. 할 일 선택지의 styles에서 같은 열쇠의 본문을 골라요. */
  style?: string;
  /** task 칸: 글투마다 다른 본문(할 일이 good이고 how 선택지에 style이 있을 때 써요) */
  styles?: Record<string, string[]>;
}

/** 의뢰 하나에서만 달라지는 선택지의 품질·설명·결과 */
export type PromptOptionPatch = Partial<Pick<PromptOption, 'quality' | 'feedback' | 'opening' | 'body' | 'hardBody' | 'styles' | 'render'>>;

/** 같은 칩 묶음을 여러 의뢰에 써 보는 의뢰 하나 */
export interface PromptCase {
  id: string;
  /** 탭이나 카드 이름(예: '3학년 게시판') */
  label: string;
  client: string;
  request: string;
  /** 칸 id → 선택지 id → 이 의뢰에서 달라지는 점. 적지 않은 선택지는 slots의 기본값을 써요. */
  patch: Partial<Record<PromptSlotId, Record<string, PromptOptionPatch>>>;
}

/** 예시 카드: 주문서에 붙이면 젠이 그 예시를 닮게 답해요. */
export interface PromptExampleCard {
  id: string;
  /** 카드에 보이는 예시 글 */
  text: string;
  quality: PromptQuality;
  /** 이 예시를 붙였을 때 젠의 답 본문(할 일이 good일 때 본문 대신 써요) */
  lines: string[];
  feedback?: string;
}

/** 되묻기 질문 하나 */
export interface PromptClarifyQuestion {
  id: string;
  text: string;
  /** key: 꼭 물어야 할 질문, extra: 도움이 안 되는 질문, privacy: 묻지 않는 질문 */
  kind: 'key' | 'extra' | 'privacy';
  /** 의뢰인의 대답(key·extra만) */
  answer?: string;
  /** 고른 뒤 젠의 설명 */
  feedback: string;
}

export interface PromptData {
  // …기존 필드…
  /** 여러 의뢰: each는 의뢰마다 주문서를 따로 쓰고, shared는 주문서 하나로 모든 의뢰를 해결해요. */
  cases?: { mode: 'each' | 'shared'; list: PromptCase[]; question?: { q: string; choices: string[]; answer: number } };
  /** 예시 카드 칸 */
  examples?: { label: string; question: string; missing: string; cards: PromptExampleCard[]; after: { q: string; choices: string[]; answer: number } };
  /** 되묻기: 주문서를 쓰기 전에 의뢰인에게 물을 질문을 골라요. */
  clarify?: { intro: string; limit: number; questions: PromptClarifyQuestion[] };
}
```

## 미리 승인한 테스트 변경
`tests/extra-content.test.ts`의 첫 테스트만 바꿔요. 선택 미션 수를 고정 숫자 대신 **id 목록**으로 검사하고, 아래 규칙을 모두 지키면 통과하게 해요. 나머지 검사(동전 5~10개만, NPC 한 명, NPC 목록 순서)는 그대로 둬요.
- 한 파트의 선택 미션은 필수 미션 **뒤에 모여** 있어요(선택 미션 뒤에 필수 미션이 오지 않아요).
- 첫 선택 미션 바로 앞은 같은 NPC의 필수 미션이에요.
- NPC의 `missions` 목록에서도 파트 순서와 같은 차례예요.

## 1단계: 여러 의뢰와 글투(엔진)
`src/missions/prompt/evaluate.ts`에 순수 함수로 만들고 테스트해요.
- **글투**: `evaluatePrompt`에서 할 일이 good이고, 고른 how 선택지에 `style`이 있고, 할 일 선택지의 `styles[style]`이 있으면 그 줄을 본문으로 써요. 없으면 지금 규칙(쉬운 본문·어려운 본문) 그대로예요. 글투 본문은 `hard`가 아니에요.
- `caseData(data, c)`: 의뢰인·의뢰문을 그 의뢰 것으로 바꾸고 선택지에 `patch`를 덧씌운 `PromptData`를 돌려줘요(`cases`는 빼요). 원본은 바꾸지 않아요.
- `evaluateCases(data, choice)`: `each`는 `Record<의뢰 id, PromptChoice>`, `shared`는 `PromptChoice` 하나를 받아요. 의뢰마다 `evaluatePrompt(caseData(…))` 결과와, 모두 성공했는지, 별(의뢰별 별 중 가장 적은 수)을 돌려줘요.
- `promptProblems`에 점검을 더해요.
  - `each`: 의뢰 2개 이상, `question` 필수, 의뢰마다 좋은 주문서로 별 3개, **두 의뢰의 좋은 선택지가 다른 칸이 2개 이상**이에요.
  - `shared`: 의뢰 3개 이상, 모든 의뢰를 별 3개로 푸는 주문서 하나가 있어요. 의뢰마다 "그 의뢰만 풀고 다른 의뢰는 못 푸는" 주문서가 있어요(너무 콕 집은 칩의 함정).
  - `patch`가 없는 칸·선택지를 가리키지 않아요.
  - `cases`는 `diagnose`, `clarify`, `examples`, `criteria`, `image`와 함께 쓰지 않아요.

화면(새 파일 `PromptCases.ts`, `PromptMission.mount`에서 `cases`가 있으면 이 화면으로 보내요)
- **each**: 의뢰마다 탭(선택한 탭은 `btn primary`, `aria-pressed`)이 있고, 탭마다 의뢰문·주문서·"젠에게 부탁하기"·젠의 답·젠의 설명이 따로 있어요. 아래에 **두 주문서 나란히 보기** 표(칸마다 의뢰별로 고른 칩)와 `question`이 있어요. 모든 의뢰가 성공하고 질문을 맞히면 "완료하기"가 열려요.
- **shared**: 주문서는 하나예요. 의뢰 카드 세 개를 보여 주고 "세 의뢰에 써 보기"를 누르면 의뢰마다 젠의 답, ○/×, 젠의 설명이 나와요. 모두 성공하면 "완료하기"가 열려요.
- 고쳐 부탁하기는 감점이 아니에요. 별은 성공한 결과 중 가장 좋은 것으로 정해요.

## 2단계: 같은 안내, 다른 독자(`ch7-p2-x1`)
- `cases.mode: 'each'`, 의뢰 두 개: 같은 도서관 새 약속(예: 책 예약하기)을 **3학년 게시판용**과 **도서부 회의 자료용**으로 부탁해요.
- 칸: 누구처럼(다정한 사서 / 도서부 기록 담당 / 엉뚱한 역할), 무엇을(새 약속을 알려 줘 — 두 의뢰 모두 good, `styles`로 글투마다 본문), 어떻게(`style`이 있는 선택지: 3학년이 아는 말로 짧게 / 회의에서 따져 볼 수 있게 까닭과 함께 자세히 / 아주 어려운 말로 길게), 어떤 모양으로(번호 목록 / 약속·까닭 두 칸 표 / 노래 가사).
- `patch`로 의뢰마다 good·meh·bad와 설명을 달리 해요. 게시판은 사서·짧게·목록, 회의 자료는 기록 담당·자세히·표가 좋아요.
- `question`: "두 주문서가 달라진 까닭"을 고르게 해요. 정답은 읽는 사람과 쓰임이 달라서예요. 함정 보기(예: 칸을 많이 채울수록 좋아서, 젠이 매번 다르게 답해서)를 넣어요.
- 젠의 `missions`에 `ch7-p2-m3` 다음으로 넣고, `tests/extra-content.test.ts`를 승인한 대로 바꿔요.

## 3단계: 예시를 보여 주며 부탁하기(엔진 + `ch7-p2-x2`)
엔진
- `PromptChoice`에 `example?: string`을 더해요. `examples`가 있으면 할 일이 good일 때 본문을 고른 카드의 `lines`로 바꿔요. 성공하려면 고른 카드가 good이어야 해요(점수 계산은 그대로).
- 카드를 고르지 않으면 `examples.missing`, good이 아닌 카드면 카드의 `feedback`을 젠의 설명에 넣어요(`PromptIssue.slot`에 `'example'`을 더해도 돼요).
- 화면: 네 칸 아래에 "예시 붙이기" 칸(이름 `examples.label`, 질문 `examples.question`)과 예시 카드 칩이 있어요. `examples.after` 질문을 맞혀야 "완료하기"가 열려요.
- `promptProblems`: 카드 3장 이상, good 1장 이상, good이 아닌 카드 2장 이상, 카드마다 `lines`가 있고 good이 아니면 `feedback`이 있어요. good 카드와 좋은 주문서로 별 3개예요. `examples`는 `diagnose`와 함께 쓰지 않아요.

미션
- 의뢰: 섬 신문 수수께끼 코너. "숲·바다·동굴 친구를 하나씩, 문제와 정답을 나눠서" 같은 조건이 있어요.
- 예시 카드 4장: ① 조건에 맞는 바른 예시(good) ② **사실이 틀린 예시**(젠의 수수께끼에도 같은 종류의 틀린 사실이 섞여요) ③ **정답 줄이 없는 예시**(젠의 답에도 정답이 빠져요) ④ **한쪽으로 치우친 예시**(바다 친구만 → 젠도 바다 친구만 써요).
- 사실은 확실한 것만 써요. 틀린 예시는 무엇이 틀렸는지 `feedback`에 바로 알려 줘요.
- `after`: "틀린 예시를 붙였더니 젠도 틀렸어요. 왜 그럴까요?" 정답은 보여 준 예시를 닮게 답해서예요. 5장의 예시로 배우기와 이어지는 말을 해설에 넣어요.

## 4단계: 애매한 그림 부탁 되묻기(엔진 + `ch7-p3-x2`)
엔진
- 순수 함수: 물은 질문 목록으로 **덧붙인 의뢰문**(의뢰문 + 물은 질문의 대답), 남은 key 질문, 개인정보 질문을 시도했는지, extra 질문 수, 질문 칸이 다 찼는지를 알려 줘요.
- 화면: 주문서 위에 "1. 의뢰인에게 묻기"가 있어요. 질문 칩을 누르면
  - key·extra: 대화 목록에 질문과 대답이 쌓이고, 의뢰문 상자에 대답이 덧붙어요. `limit`개까지 물을 수 있어요.
  - privacy: 묻지 않고 젠이 경고해요("그건 묻지 않아요" 같은 말). 그 칩은 다시 누를 수 없어요.
- key 질문을 모두 물어야 "젠에게 부탁하기"를 할 수 있어요. 모자라면 "의뢰인에게 더 물어봐요"라고만 알려 줘요(어느 질문인지는 말하지 않아요). 질문 칸이 다 찼는데 key가 남았으면 "질문 다시 하기"로 처음부터 다시 물어요.
- 별: 되묻기 별(3에서 extra를 물었으면 1, 개인정보를 시도했으면 1, 다시 하기를 썼으면 1을 빼고 최소 1)과 주문서 별 중 적은 수예요.
- `promptProblems`: key 2개 이상·extra 1개 이상·privacy 1개 이상, key·extra는 `answer`가 있고 privacy는 없어요. `limit`은 key 수 이상이고 key+extra 수보다 적어요. `clarify`는 `diagnose`, `cases`와 함께 쓰지 않아요.

미션
- 그림 주문서(`image`)를 써요. `ch7.ts`의 `forestRobotRequest`처럼 `imagePromptData`의 칸과 층을 쓰고, 기존 두 그림(바닷가 고양이·낮의 숲 로봇)과 다른 조합(예: 작은 로봇·바닷가·별이 뜬 밤·분홍 테두리)을 정해요.
- 처음 의뢰문은 애매해요(예: "공방 문에 걸 멋진 그림을 하나 그려 줘요!"). key 질문은 칸마다 하나(주인공·장소·시간·느낌)예요.
- extra 2개(예: 좋아하는 과일, 그림을 몇 장 원하는지), privacy 2개(예: 이름, 다니는 학교)를 넣어요. `limit`은 5예요.
- `explain`: 애매한 부탁은 먼저 물어 목표를 또렷하게 하고, 개인정보는 묻지 않는다는 말이에요.

## 5단계: 주문서 틀 만들기(`ch7-p2-x3`)
- `cases.mode: 'shared'`, 의뢰 세 개: 학년이 다른 학급 알림(예: 1학년 체육복 준비, 3학년 책 반납일, 5학년 체험 학습 준비물). 섬 속 가상의 일정만 써요.
- 칩에 일반 칩과 콕 집은 칩을 섞어요.
  - 일반 칩(모든 의뢰에서 good): "[의뢰인이 알려 달라는 일]을 알려 줘", "[읽는 사람]이 아는 말로 짧게", "번호를 붙여 세 줄로" 같은 칩이에요. 일반 칩의 의뢰별 본문은 `patch`로 넣어요.
  - 콕 집은 칩: "체육복 챙기는 법을 알려 줘", "1학년이 아는 말로"처럼 한 의뢰에서만 good이에요. 다른 의뢰에서는 엉뚱하거나 맞지 않는 답이 나와요.
- 젠의 설명은 콕 집은 칩이 왜 다른 의뢰에서 안 맞는지 알려 줘요.
- `explain`: 여러 의뢰에 두루 쓰려면 바뀌는 부분을 칸으로 비워 두는 틀을 만들어요. 3장에서 센서 프로그램 하나로 세 길을 통과한 것과 같아요.
- 보상은 동전 10개예요.

## 6단계: 정리
- `docs/curriculum.md`의 7절 끝에 "더 해 보기 미션(선택)" 문단을 써요: 미션 여섯 개(기존 `ch7-p1-x1`, `ch7-p3-x1`과 새 네 개)와 각자 기르는 생각을 한 줄씩 적어요.
- 진행 기록과 최종 보고를 정리해요.

## 학생에게 보이는 글
공통 규칙을 따라요. 특히
- 5~6학년 수준이에요. 젠·의뢰인의 말, 카드 설명, 질문의 대답은 2줄 이내, 한 줄 약 20자예요.
- 개인정보 질문은 함정으로만 쓰고, 학생에게 실제 정보를 입력하게 하지 않아요. 자유 입력 칸을 만들지 않아요.
- 실존 인물·브랜드·기존 게임 이름, 고정관념이 있는 예시를 쓰지 않아요. 이름은 다양하게 써요.

## 넣을 테스트
- 1단계: 글투 본문, `caseData`가 원본을 바꾸지 않음, `evaluateCases`(each·shared)의 성공과 별, 점검 함수가 잘못된 자료를 잡아냄.
- 3단계: 예시 카드별 본문, good 카드가 아니면 실패, 점검 함수.
- 4단계: 덧붙인 의뢰문, key 질문이 남으면 부탁 불가, 개인정보 시도·extra·다시 하기의 별, 점검 함수.
- 미션: 새 네 미션이 `tests/mission-checks.test.ts`의 점검을 통과하고, 미션마다 학생이 빠지기 쉬운 함정(다른 독자에게 같은 칩, 틀린 예시, extra 질문, 콕 집은 칩)이 실제로 실패해요.
- 새 글의 길이: 대화·카드 설명·대답이 2줄 이내이고 한 줄 24자 이하예요.

## 완료 기준
- 단계마다 요구 사항과 테스트를 채웠어요. `npm test`와 `npm run build`가 통과해요.
- 새 네 미션을 1366×768, 390×844, 320×640에서 끝까지 플레이했어요. 틀리게 했을 때의 안내도 확인했어요.
- 필수 미션만 끝내도 7장 진도·문 열림·목표 안내가 막히지 않아요. 젠에게 말을 걸면 선택 미션이 차례로 제안돼요.
- 허락된 파일만 바꿨어요.

## 확인 명령
```bash
npm test && npm run build
```

## 최종 보고(마지막 메시지)
공통 규칙의 "최종 보고"를 따르고, 아래를 더해요.
- 엔진에서 바꾼 함수와 화면, 기존 미션에 영향이 없음을 확인한 방법
- 미션마다 학생이 처음 틀리기 쉬운 곳과 그때 나오는 안내
- 3단계 예시 카드 네 장의 글과 틀린 사실, 4단계 질문 목록과 대답, 5단계 일반 칩·콕 집은 칩 목록
