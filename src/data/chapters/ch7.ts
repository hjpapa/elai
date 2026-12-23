import type { Chapter, PromptData } from '../schema';
import { readers, riddles, clarifyPicture, template } from './ch7More';
import { imagePromptData } from './imagePromptData';

const forestRobotRequest: PromptData = {
  client: '숲 관찰 모임', request: '낮의 숲에 작은 로봇을 그려요.\n또렷한 픽셀 그림으로 부탁해요.',
  initialChoice: { role: 'robot', how: 'day', format: 'pixel' },
  image: imagePromptData.image,
  fallback: { opening: '숲 모임의 주문서를 읽어요.', body: ['빠진 칸을 찾아 다시 부탁해요.'] },
  slots: imagePromptData.slots.map(slot => {
    const wanted = { role: 'robot', task: 'forest', how: 'day', format: 'pixel' }[slot.id];
    return { ...slot, options: slot.options.map(option => ({
      id: option.id, text: option.id === 'night' ? '별이 뜬 밤' : option.text,
      quality: option.id === wanted ? 'good' : 'bad',
      feedback: option.id === wanted ? undefined : '의뢰한 주인공·장소·시간·느낌을 살펴요.',
    })) };
  }),
  explain: '빠진 조건을 보태 부탁하면\n원하는 그림에 가까워져요.',
};

export const ch7: Chapter = {
  id: 'ch7',
  index: 7,
  title: '프롬프트 공방',
  grades: '5~6학년',
  summary: '젠이 이은 말을 살피고, 원하는 답의 조건을 정해 부탁한 뒤 자료로 확인해요.',
  concepts: ['앞말로 다음 말 예측하기', '기준표로 답 예상·확인하기', '답을 보고 구체적으로 고쳐 묻기', '자료에 없는 말 가려내기', '개인정보 지키기'],
  goals: [
    '같은 글 모음에서 앞말의 수에 따라 다음 말 후보가 어떻게 달라지는지 설명한다.',
    '개인정보 없이 주문서를 쓰고, 의뢰의 기준으로 답을 예상하고 확인한다. 어긋난 곳을 찾아 구체적으로 고쳐 묻는다.',
    '그냥 물은 답과 자료를 주고 물은 답을 비교해, 자료와 다른 말과 자료에 없는 말을 구별한다.',
  ],
  standards: {
    silgwa: ['6실05-05'],
    aiContent: ['AI 원리와 활용', 'AI의 사회적 영향(영향력)'],
    ai4k12: ['자연스러운 상호작용', '사회적 영향'],
  },
  robiPart: 'talkModule',
  dungeon: '다음 말 갈림길: 문장을 이어 가며 길을 고르는 미로',
  mobs: ['babbleParrot'],
  status: 'playable',
  entryMap: 'workshop',
  badge: 'badge-7',
  parts: [
    {
      id: 'ch7-p1',
      kind: 'part',
      title: '다음 말 맞히기',
      summary: '같은 시작으로 이은 말이 왜 다른지 살펴요.',
      activity: '앞말 하나와 둘로 같은 문장을 이어 보고, 젠의 세 답에서 덜 나온 말이 이어진 자리를 찾아요.',
      missions: [
        {
          id: 'ch7-p1-m1',
          kind: 'nextWord',
          title: '문장 이어 가기',
          npc: 'zen',
          reward: { xp: 20 },
          data: {
            intro: '탐험 기록과 꿈 이야기가 섞였어요.\n앞말을 몇 개 보면 달라질까요?',
            corpora: [{
              id: 'journal', label: '탐험과 꿈',
              sentences: [
                '로비는 동굴에서 수정을 찾아요.',
                '로비는 동굴에서 보석을 찾아요.',
                '로비는 동굴에서 수정을 살펴요.',
                '로비는 숲에서 수정을 찾아요.',
                '로비는 꿈에서 수정을 먹어요.',
              ],
            }],
            start: '로비는', steps: 3, windows: [1, 2],
            question: {
              q: '두 탭에서 동굴의 수정을 골랐어요.\n어떤 차이가 있나요?',
              choices: ['앞말이 늘면 끝말도 꼭 하나예요', '앞말 두 개가 맞는 기록에서 이어요', '앞말이 늘면 새 낱말도 생겨요'],
              answer: 1,
            },
            samples: {
              corpus: 'journal', window: 1,
              intro: '젠은 앞말 하나씩 보고 이었어요.\n세 답의 밑줄과 숫자를 살펴봐요.',
              answers: [
                { id: 'dream', label: '젠의 첫째 답', words: ['로비는', '꿈에서', '수정을', '먹어요.'] },
                { id: 'cave', label: '젠의 둘째 답', words: ['로비는', '동굴에서', '수정을', '찾아요.'] },
                { id: 'mixed', label: '젠의 셋째 답', words: ['로비는', '동굴에서', '수정을', '먹어요.'] },
              ],
              question: {
                q: '같은 말로 시작한 젠의 답이 왜 달라졌나요?',
                choices: ['덜 나온 말도 고를 수 있어요', '글을 쓸 때마다 기록을 바꿔요', '앞 문장을 늘 통째로 베껴요'],
                answer: 0,
              },
            },
            hint: '동굴에서 수정을 고른 뒤에\n두 탭의 끝말을 살펴봐요.',
            explain: '앞말에 따라 이을 말이 달라져요.\n이어진 말이 사실인지도 살펴요.',
          },
        },
        {
          "id": "ch7-p1-x1",
          "kind": "nextWord",
          "title": "다른 글 모음",
          "npc": "zen",
          "optional": true,
          "reward": {
            "coins": 8
          },
          "data": {
            "intro": "공방 소식과 인형극 글을 읽어요.\n같은 첫 낱말 뒤를 이어 봐요.",
            "corpora": [
              {
                "id": "notice",
                "label": "공방 소식",
                "sentences": [
                  "오늘 등불이 환하게 켜져요.",
                  "오늘 등불이 길을 밝혀요.",
                  "오늘 문이 활짝 열려요."
                ]
              },
              {
                "id": "play",
                "label": "인형극 대본",
                "sentences": [
                  "오늘 등불이 노래를 불러요.",
                  "오늘 토끼가 별을 따요.",
                  "오늘 토끼가 달을 밀어요."
                ]
              }
            ],
            "start": "오늘",
            "steps": 3,
            "question": {
              "q": "인형극에서 자주 나온 말은\n섬 소식으로 써도 될까요?",
              "choices": [
                "많이 나온 순서만 확인해요",
                "대본과 실제 기록을 구별해요",
                "두 글 모음의 길이를 맞춰요"
              ],
              "answer": 1
            },
            "hint": "첫 낱말 뒤에 무엇이 많은지\n두 글 모음에서 각각 살펴요.",
            "explain": "어떤 글을 모았는지에 따라\n그럴듯한 다음 말이 달라져요."
          }
        }
      ],
    },
    {
      id: 'ch7-p2',
      kind: 'part',
      title: '글 주문서',
      summary: '좋은 답의 조건을 먼저 고르고, 받은 답을 스스로 확인해요.',
      activity: '조건마다 예상을 표시하고 답을 읽은 뒤 젠의 판정과 비교해요. 가려진 주문서에서는 어려운 낱말과 글 모양을 보고 고칠 칸을 찾아요.',
      missions: [
        {
          id: 'ch7-p2-m1',
          kind: 'prompt',
          title: '동생에게 양치 알려 주기',
          npc: 'zen',
          reward: { xp: 15, coins: 10 },
          data: {
            criteria: { cards: [
              { id: 'reason', wanted: true, text: '양치를 하는 까닭이 있어요', check: { slot: 'task', options: ['why'] }, feedback: '방법만 알려 주지는 않았나요?\n왜 닦는지 답에서 찾아봐요.' },
              { id: 'detail', wanted: false, text: '까닭마다 긴 설명이 붙어요', feedback: '동생은 세 가지를 짧게\n읽고 싶다고 했어요.' },
              { id: 'plain', wanted: true, text: '1학년이 아는 말로 써요', check: { plain: true }, feedback: '동생이 처음 볼 만한\n어려운 낱말을 짚어 봐요.' },
              { id: 'list', wanted: true, text: '세 가지를 한 줄씩 보여 줘요', check: { slot: 'format', options: ['list'] }, feedback: '세 가지를 따로 읽을 수 있게\n각 줄이 나뉘었는지 봐요.' },
              { id: 'tools', wanted: false, text: '필요한 양치 도구도 알려 줘요', feedback: '챙길 물건을 물었나요?\n동생이 궁금한 건 까닭이에요.' },
              { id: 'safe', wanted: true, text: '개인정보 없이 알려 줘요', check: { safe: true }, feedback: '양치를 설명할 때는\n집 주소가 필요 없어요.' },
            ] },
            client: '1학년 동생 하늘',
            request: '양치를 왜 해야 하는지 알려 주세요.\n저도 알 수 있게, 세 가지로 짧게요!',
            fallback: {
              opening: '양치를 해야 하는 이유입니다.',
              body: ['안녕하세요.', '무엇을 도와드릴까요?', '오늘은 날씨가 참 좋네요.'],
            },
            slots: [
              {
                id: 'role',
                label: '누구처럼',
                question: '누구처럼 말해 줄까요?',
                missing: '누구처럼 말할지 몰라서 딱딱한 말투가 됐어요.',
                options: [
                  { id: 'dentist', text: '친절한 치과 선생님처럼', quality: 'good', opening: '안녕, 하늘아! 치과 선생님이 알려 줄게.' },
                  {
                    id: 'teacher',
                    text: '선생님처럼',
                    quality: 'meh',
                    opening: '양치에 대해 알려 줄게요.',
                    feedback: '어떤 선생님인지 더 자세히 말하면\n말투가 더 잘 맞아요.',
                  },
                  {
                    id: 'pirate',
                    text: '무서운 해적 선장처럼',
                    quality: 'bad',
                    opening: '크하하! 이 해적 선장님이 알려 주마!',
                    feedback: '재미있지만, 동생에게 양치를 알려 주기에는\n말투가 맞지 않아요.',
                  },
                ],
              },
              {
                id: 'task',
                label: '무엇을',
                question: '무엇을 해 줄까요?',
                missing: '무엇을 해 달라는지 몰라서\n아무 말이나 했어요.',
                options: [
                  {
                    id: 'why',
                    text: '양치를 해야 하는 까닭을 알려 줘',
                    quality: 'good',
                    body: ['이가 썩지 않게 지켜 줘요.', '입에서 좋은 냄새가 나요.', '밥을 꼭꼭 맛있게 씹을 수 있어요.'],
                    hardBody: [
                      '양치질은 구강 내 세균이 만든 산으로부터 치아의 법랑질이 부식되는 것을 예방하는 위생 습관입니다.',
                      '또한 치태와 치석의 형성을 억제하여 치주 질환의 위험을 낮추고, 구취를 유발하는 세균 번식을 줄입니다.',
                      '아울러 저작 기능을 원활하게 유지하여 영양 섭취와 소화에도 긍정적인 영향을 줍니다.',
                    ],
                  },
                  {
                    id: 'about',
                    text: '양치에 대해 말해 줘',
                    quality: 'meh',
                    body: ['양치는 칫솔과 치약으로 해요.', '양치는 하루에 여러 번 해요.', '칫솔은 자주 바꿔 줘요.'],
                    feedback: '양치 이야기는 맞지만,\n의뢰는 "왜 해야 하는지"였어요.',
                  },
                  {
                    id: 'story',
                    text: '재미있는 이야기를 해 줘',
                    quality: 'bad',
                    body: ['옛날 옛적 숲속에 춤추는 버섯이 살았어요.', '버섯은 밤마다 달님과 노래를 불렀어요.', '그러던 어느 날…'],
                    feedback: '해 달라는 일이 의뢰와 달라서\n양치 이야기가 하나도 없어요.',
                  },
                ],
              },
              {
                id: 'how',
                label: '어떻게',
                question: '누구에게, 얼마나, 어떤 말로 할까요?',
                missing: '누구에게 얼마나 말할지 몰라서\n어렵고 긴 글이 됐어요.',
                options: [
                  { id: 'easy', text: '1학년이 아는 쉬운 말로, 짧게', quality: 'good' },
                  {
                    id: 'short',
                    text: '짧게',
                    quality: 'meh',
                    feedback: '누구에게 하는 말인지 알려 주면\n낱말을 더 쉽게 골라요.',
                  },
                  {
                    id: 'hard',
                    text: '어려운 낱말을 많이 써서 길게',
                    quality: 'bad',
                    feedback: '동생이 읽기에는 너무 어렵고 길어요.',
                  },
                  {
                    id: 'private',
                    text: '동생 이름과 우리 집 주소를 넣어서',
                    quality: 'bad',
                    privacy: true,
                    feedback: 'AI에게는 이름·주소 같은 개인정보를\n알려 주지 않아요!',
                  },
                ],
              },
              {
                id: 'format',
                label: '어떤 모양으로',
                question: '어떤 모양으로 보여 줄까요?',
                missing: '모양을 정하지 않아서\n한 덩어리 글이 됐어요.',
                options: [
                  { id: 'list', text: '번호를 붙여 세 줄로', quality: 'good', render: 'list' },
                  {
                    id: 'table',
                    text: '표로 정리해서',
                    quality: 'meh',
                    render: 'table',
                    feedback: '표도 좋지만, 동생에게는\n번호 붙인 짧은 줄이 더 읽기 쉬워요.',
                  },
                  {
                    id: 'poem',
                    text: '긴 시처럼 늘여서',
                    quality: 'bad',
                    render: 'poem',
                    feedback: '"세 가지로 짧게"라는 의뢰와\n모양이 맞지 않아요.',
                  },
                ],
              },
            ],
            explain: '좋은 주문서에는 누구처럼·무엇을·어떻게·어떤 모양으로가\n모두 들어 있어요. 결과를 보고 고쳐 묻는 것도 실력이에요.',
          },
        },
        {
          id: 'ch7-p2-m2',
          kind: 'prompt',
          title: '도서관 약속 안내문',
          npc: 'zen',
          reward: { xp: 15, coins: 10 },
          data: {
            criteria: { cards: [
              { id: 'rules', wanted: true, text: '도서관에서 지킬 약속을 써요', check: { slot: 'task', options: ['rules'] }, feedback: '친구들이 도서관에서\n어떻게 행동할지 찾아봐요.' },
              { id: 'events', wanted: false, text: '도서관의 행사도 소개해요', feedback: '게시판에 붙일 글이지만\n행사 소식은 부탁하지 않았어요.' },
              { id: 'layout', wanted: true, text: '약속을 한눈에 볼 수 있게 나눠요', check: { slot: 'format', options: ['list'] }, feedback: '게시판 앞에서 읽을 때\n각 약속이 따로 보이나요?' },
              { id: 'terms', wanted: false, text: '도서관 전문 용어를 써요', feedback: '안내문을 읽을 친구들은\n3학년이에요. 쉬운 말이 좋아요.' },
              { id: 'plain', wanted: true, text: '3학년이 읽기 쉬운 말이에요', check: { plain: true }, feedback: '안내문에서 뜻을 다시 물을\n낱말이 있는지 살펴봐요.' },
            ] },
            client: '도서부 친구 나래',
            request: '도서관에서 지킬 약속을 게시판에 붙일 안내문으로\n만들어 주세요. 3학년이 읽기 쉽게요.',
            fallback: {
              opening: '도서관 이용 안내입니다.',
              body: ['안녕하세요.', '궁금한 것이 있으면 물어보세요.', '좋은 하루 보내세요.'],
            },
            slots: [
              {
                id: 'role',
                label: '누구처럼',
                question: '누구처럼 말해 줄까요?',
                missing: '누구처럼 말할지 몰라서 딱딱한 말투가 됐어요.',
                options: [
                  { id: 'librarian', text: '다정한 도서관 사서 선생님처럼', quality: 'good', opening: '친구들, 도서관에 온 걸 환영해요!' },
                  {
                    id: 'robot',
                    text: '기계처럼',
                    quality: 'bad',
                    opening: '안내. 규칙. 입력 완료.',
                    feedback: '기계 말투는 친구들이 읽기에\n딱딱하고 어색해요.',
                  },
                  {
                    id: 'friend',
                    text: '친구처럼',
                    quality: 'meh',
                    opening: '얘들아, 도서관 약속 알려 줄게.',
                    feedback: '친구 말투도 좋지만, 게시판 안내문에는\n조금 더 바른 말투가 어울려요.',
                  },
                ],
              },
              {
                id: 'task',
                label: '무엇을',
                question: '무엇을 해 줄까요?',
                missing: '무엇을 해 달라는지 몰라서\n아무 말이나 했어요.',
                options: [
                  {
                    id: 'rules',
                    text: '도서관에서 지킬 약속을 정리해 줘',
                    quality: 'good',
                    body: ['조용히 소곤소곤 말해요.', '읽은 책은 제자리에 꽂아요.', '빌린 책은 날짜를 지켜 돌려줘요.'],
                    hardBody: [
                      '도서관 이용자는 타인의 학습권을 존중하기 위해 정숙을 유지하여야 하며, 불필요한 대화를 삼가야 합니다.',
                      '열람을 마친 자료는 분류 기호에 따라 지정된 서가에 정확히 반납하여 자료의 체계적 관리에 협조하여야 합니다.',
                      '대출 자료는 반납 기한을 준수하여야 하며, 연체 시 일정 기간 대출이 제한될 수 있습니다.',
                    ],
                  },
                  {
                    id: 'books',
                    text: '재미있는 책을 추천해 줘',
                    quality: 'bad',
                    body: ['모험 이야기책을 읽어 보세요.', '동물 그림책도 재미있어요.', '과학 만화책도 인기가 많아요.'],
                    feedback: '책 추천은 의뢰와 달라요.\n의뢰는 "도서관 약속"이었어요.',
                  },
                ],
              },
              {
                id: 'how',
                label: '어떻게',
                question: '누구에게, 얼마나, 어떤 말로 할까요?',
                missing: '누구에게 얼마나 말할지 몰라서\n어렵고 긴 글이 됐어요.',
                options: [
                  { id: 'easy3', text: '3학년이 읽기 쉬운 말로, 한 줄씩 짧게', quality: 'good' },
                  {
                    id: 'polite',
                    text: '바른 말로',
                    quality: 'meh',
                    feedback: '누가 읽는지와 길이를 알려 주면\n더 알맞은 글이 나와요.',
                  },
                  {
                    id: 'long',
                    text: '자세하고 길게',
                    quality: 'bad',
                    feedback: '게시판 안내문은 짧아야 한눈에 읽혀요.',
                  },
                ],
              },
              {
                id: 'format',
                label: '어떤 모양으로',
                question: '어떤 모양으로 보여 줄까요?',
                missing: '모양을 정하지 않아서\n한 덩어리 글이 됐어요.',
                options: [
                  { id: 'list', text: '번호를 붙인 목록으로', quality: 'good', render: 'list' },
                  {
                    id: 'poem',
                    text: '노래 가사처럼',
                    quality: 'meh',
                    render: 'poem',
                    feedback: '노래도 재미있지만, 안내문은\n목록이 더 빨리 읽혀요.',
                  },
                  {
                    id: 'paragraph',
                    text: '한 문단으로 이어서',
                    quality: 'bad',
                    render: 'paragraph',
                    feedback: '약속이 한 덩어리로 붙어 있어서\n하나씩 찾아 읽기 어려워요.',
                  },
                ],
              },
            ],
            explain: '읽는 사람(3학년)과 쓰임새(게시판)를 알려 주면\nAI가 알맞은 낱말과 모양을 골라요.',
          },
        },
        {
  "id": "ch7-p2-m3",
  "kind": "prompt",
  "title": "답을 보고 원인 찾기",
  "npc": "zen",
  "reward": {
    "xp": 20
  },
  "data": {
    "client": "섬 책장 지킴이",
    "request": "공동 책장의 약속을 알려 주세요.\n쉬운 말로 세 줄이면 좋겠어요.",
    "fallback": {
      "opening": "책장을 안내해요.",
      "body": [
        "어떤 안내가 필요한가요?"
      ]
    },
    "slots": [
      {
        "id": "role",
        "label": "누구처럼",
        "question": "누구처럼 말할까요?",
        "missing": "말하는 역할이 빠졌어요.",
        "options": [
          {
            "id": "kind",
            "text": "친절한 책장 지킴이처럼",
            "quality": "good",
            "opening": "책장을 함께 쓰는 약속이에요."
          },
          {
            "id": "vague",
            "text": "누군가처럼",
            "quality": "bad",
            "opening": "무엇을 알려 드릴까요?",
            "feedback": "어떤 역할인지 또렷하게 알려요."
          }
        ]
      },
      {
        "id": "task",
        "label": "무엇을",
        "question": "무엇을 부탁할까요?",
        "missing": "할 일이 빠졌어요.",
        "options": [
          {
            "id": "rules",
            "text": "공동 책장 이용 약속 알려 줘",
            "quality": "good",
            "body": [
              "읽은 책은 제자리에 놓아요.",
              "책을 깨끗하게 다뤄요.",
              "다른 친구도 읽도록 나눠 봐요."
            ],
            "hardBody": [
              "자료의 원래 위치를 유지해요.",
              "공동 자료를 훼손하지 않아요.",
              "다른 이용자의 접근 기회를 보장해요."
            ]
          },
          {
            "id": "books",
            "text": "책 제목을 추천해 줘",
            "quality": "bad",
            "body": [
              "어떤 책이 좋을까요?"
            ],
            "feedback": "추천 대신 이용 약속을 부탁해요."
          }
        ]
      },
      {
        "id": "how",
        "label": "어떻게",
        "question": "어떤 말로 쓸까요?",
        "missing": "읽는 사람과 길이를 알려 줘요.",
        "options": [
          {
            "id": "easy",
            "text": "어린 친구도 아는 말로 짧게",
            "quality": "good"
          },
          {
            "id": "long",
            "text": "어려운 말로 아주 길게",
            "quality": "bad",
            "feedback": "쉬운 말로 짧게 바꿔 봐요."
          }
        ]
      },
      {
        "id": "format",
        "label": "어떤 모양으로",
        "question": "어떤 모양으로 보여 줄까요?",
        "missing": "세 줄이라는 조건을 넣어요.",
        "options": [
          {
            "id": "list",
            "text": "번호를 붙여 세 줄로",
            "quality": "good",
            "render": "list"
          },
          {
            "id": "paragraph",
            "text": "긴 한 문단으로",
            "quality": "bad",
            "render": "paragraph",
            "feedback": "세 줄로 나누면 읽기 쉬워요."
          },
          {
            "id": "poem",
            "text": "시처럼 꾸며서",
            "quality": "bad",
            "render": "poem",
            "feedback": "읽을 약속을 하나씩 나눠요."
          }
        ]
      }
    ],
    "explain": "답에서 어긋난 곳을 찾았어요.\n고칠 곳을 짚어야 부탁이 또렷해요.",
    "diagnose": {
      "intro": "친구가 쓴 주문서를 가렸어요.\n답에서 어긋난 흔적을 찾아요.",
      "hidden": {
        "role": "kind",
        "task": "rules",
        "how": "long",
        "format": "paragraph"
      },
      "hint": "어린 친구가 낱말을 알아들을까요?\n약속 셋이 따로 보이나요?",
      "followUps": [
        {
          "id": "again",
          "text": "한 번 더 써 줘요.",
          "change": {},
          "specific": false,
          "feedback": "어디를 고칠지 빠졌어요.\n같은 답이 나왔어요."
        },
        {
          "id": "lines",
          "text": "약속 하나씩 번호를 붙여 줘요.",
          "change": {
            "format": "list"
          },
          "specific": true,
          "feedback": "약속이 세 줄로 나뉘었어요.\n하나씩 짚어 읽을 수 있어요."
        },
        {
          "id": "fancy",
          "text": "좀 더 멋지게 써 줘요.",
          "change": {
            "format": "poem"
          },
          "specific": false,
          "feedback": "젠은 시처럼 꾸몄어요.\n부탁한 세 줄 목록인가요?"
        },
        {
          "id": "words",
          "text": "어린 친구도 아는 쉬운 말로 바꿔 줘요.",
          "change": {
            "how": "easy"
          },
          "specific": true,
          "feedback": "어려운 낱말이 바뀌었어요.\n어린 친구도 읽을 수 있어요."
        },
        {
          "id": "better",
          "text": "더 잘 써 줘요.",
          "change": {},
          "specific": false,
          "feedback": "무엇이 더 좋아져야 할까요?\n바꿀 부분을 짚어 봐요."
        }
      ]
    }
  }
},
        readers, riddles, template,
      ],
    },
    {
      id: 'ch7-p3',
      kind: 'part',
      title: '그림 주문서 + 고쳐 묻기',
      summary: '원하는 그림을 떠올리고 바뀐 부분을 눈으로 확인해요.',
      activity: '주인공·장소·시간·느낌을 정한 뒤 결과를 봐요. 의뢰와 다른 부분을 짚어 그 칸만 고쳐 다시 부탁해요.',
      missions: [
        {
          id: 'ch7-p3-m1',
          kind: 'prompt',
          title: '바닷가 고양이 그림',
          npc: 'zen',
          reward: { xp: 20, robiPart: 'talkModule' },
          data: imagePromptData,
        },
        {
          "id": "ch7-p3-x1",
          "kind": "prompt",
          "title": "숲속 로봇 그림",
          "npc": "zen",
          "optional": true,
          "reward": {
            "coins": 8
          },
          "data": forestRobotRequest
        },
        clarifyPicture,
      ],
    },
    {
      id: 'ch7-boss',
      kind: 'boss',
      title: '엉터리 AI',
      summary: '자료와 어긋나는 말과 자료에 없는 말을 구별해요.',
      activity: '같은 질문에 온 두 답을 자료 세 장과 비교해요. 무엇을 확인했는지 밝히고 로비에게 좋은 부탁과 확인 방법을 설명해요.',
      missions: [
  {
    "id": "ch7-boss-m1",
    "kind": "factCheck",
    "title": "헛소리 앵무새",
    "npc": "babbleKing",
    "reward": {
      "xp": 60,
      "coins": 60,
      "flags": [
        "parrot-fixed"
      ]
    },
    "data": {
      "intro": "공방 도구를 앵무새에게 두 번 물었어요.\n답이 맞는지 자료와 비교해 봐요.",
      "goal": "앵무새 말은 모두 사실일까요?",
      "sources": [
        {
          "id": "map",
          "title": "공방 자리 안내",
          "text": "그림 도구는 창가 탁자에 있어요.\n문 옆 선반에는 완성작을 놓아요."
        },
        {
          "id": "ledger",
          "title": "공방 준비 기록",
          "text": "오늘 공방에는 붓 세 자루와\n종이 여섯 장을 준비했어요."
        },
        {
          "id": "note",
          "title": "로비의 정리 노트",
          "text": "다 쓴 붓은 물에 헹궈요.\n씻은 붓은 붓통에 꽂아요."
        }
      ],
      "claims": [
        {
          "id": "table",
          "ask": "plain",
          "text": "그림 도구는 창가 탁자에 있어요.",
          "look": "탁자",
          "source": "map",
          "choices": [
            "자료와 같아요",
            "자료와 달라요",
            "자료에 없는 말이에요"
          ],
          "answer": 0
        },
        {
          "id": "paint",
          "ask": "plain",
          "text": "물감은 다섯 통이에요.",
          "look": "물감",
          "source": "none",
          "choices": [
            "자료와 같아요",
            "자료와 달라요",
            "자료에 없는 말이에요"
          ],
          "answer": 2
        },
        {
          "id": "brushes",
          "ask": "plain",
          "text": "붓은 여섯 자루예요.",
          "look": "자루",
          "source": "ledger",
          "choices": [
            "자료와 같아요",
            "자료와 달라요",
            "자료에 없는 말이에요"
          ],
          "answer": 1
        },
        {
          "id": "rinse",
          "ask": "plain",
          "text": "쓴 붓은 물에 헹궈요.",
          "look": "헹궈요",
          "source": "note",
          "choices": [
            "자료와 같아요",
            "자료와 달라요",
            "자료에 없는 말이에요"
          ],
          "answer": 0
        },
        {
          "id": "handle",
          "ask": "plain",
          "text": "붓 손잡이는 모두 파란색이에요.",
          "look": "손잡이",
          "source": "none",
          "choices": [
            "자료와 같아요",
            "자료와 달라요",
            "자료에 없는 말이에요"
          ],
          "answer": 2
        },
        {
          "id": "count",
          "ask": "grounded",
          "text": "붓은 세 자루예요.",
          "look": "자루",
          "source": "ledger",
          "choices": [
            "자료와 같아요",
            "자료와 달라요",
            "자료에 없는 말이에요"
          ],
          "answer": 0
        },
        {
          "id": "ink",
          "ask": "grounded",
          "text": "준비 기록에는 물감 수가 없어요.",
          "look": "준비 기록",
          "source": "ledger",
          "choices": [
            "자료와 같아요",
            "자료와 달라요",
            "자료에 없는 말이에요"
          ],
          "answer": 0
        },
        {
          "id": "stand",
          "ask": "grounded",
          "text": "씻은 붓은 붓통에 꽂아요.",
          "look": "붓통",
          "source": "note",
          "choices": [
            "자료와 같아요",
            "자료와 달라요",
            "자료에 없는 말이에요"
          ],
          "answer": 0
        }
      ],
      "tags": [
        "같아요",
        "달라요",
        "없는 말"
      ],
      "hint": "낱말과 수가 똑같은지 살펴봐요.\n자료에 없는 말이 있는지도 봐요.",
      "explain": "자료와 다른 말, 없는 말을 찾았어요.\n자료를 줘도 마지막 확인은 사람이 해요.",
      "asks": [
        {
          "id": "plain",
          "label": "그냥 물은 답",
          "prompt": "공방 그림 도구를 소개해 줘요."
        },
        {
          "id": "grounded",
          "label": "자료를 주고 물은 답",
          "prompt": "이 자료로 공방 그림 도구를 소개해 줘요.\n자료에 없으면 없다고 말해 줘요."
        }
      ],
      "compare": {
        "q": "자료를 주고 물으니 무엇이 달라졌나요?",
        "choices": [
          "이제는 따로 확인하지 않아도 돼요",
          "물감 수를 모른다고 밝혀 줬어요",
          "자료에 없는 수까지 알아냈어요"
        ],
        "answer": 1
      }
    }
  },
  {
    "id": "ch7-boss-m2",
    "kind": "quiz",
    "title": "안전한 주문서",
    "npc": "babbleKing",
    "reward": {
      "xp": 10
    },
    "data": {
      "intro": "이름·주소·전화번호·학교·얼굴 사진은\nAI 주문서에 넣지 않아요.",
      "questions": [
        {
          "q": "가상 섬 축제 안내문을 AI와\n쓰고 싶어요. 안전한 부탁은요?",
          "choices": [
            "친구의 연락처로 안내장을 채워요",
            "지어낸 섬 이름으로 안내해 줘요",
            "실제 반 명단에서 등장인물을 골라요"
          ],
          "answer": 1,
          "explain": "가상의 이름과 상황만으로도\n원하는 글을 부탁할 수 있어요."
        },
        {
          "q": "AI 초안을 고쳐 모둠 소식지에\n실어요. 어떤 설명을 덧붙일까요?",
          "choices": [
            "AI가 도운 부분을 밝혀요",
            "고친 글이니 도움은 숨겨요",
            "첫 문장만 바꾸고 내 글로 써요"
          ],
          "answer": 0,
          "explain": "도움받은 부분을 알려야 읽는 사람이\n글을 만든 과정을 이해해요."
        },
        {
          "q": "AI가 섬의 역사를 자세하게\n썼어요. 발표 전 할 일은요?",
          "choices": [
            "원래 기록과 비교해요",
            "말투가 자신 있는지만 봐요",
            "같은 AI에 똑같이 다시 물어요"
          ],
          "answer": 0,
          "explain": "그럴듯한 말도 틀릴 수 있어요.\n다른 근거로 사실을 확인해요."
        }
      ]
    }
  },
  {
    "id": "ch7-boss-m3",
    "kind": "reflect",
    "title": "로비에게 설명하기",
    "npc": "robi",
    "reward": {
      "xp": 10,
      "badge": "badge-7",
      "title": "정직한 질문가",
      "items": [
        {
          "id": "scribeBrush",
          "qty": 1
        }
      ],
      "flags": [
        "village-restore-7",
        "ch7-clear"
      ]
    },
    "data": {
      "prompt": "젠에게 부탁한 뒤 무엇을 살필까요?\n로비에게 맞는 말을 모두 골라요.",
      "sentences": [
        {
          "text": "덜 나온 말도 다음 말이 될 수 있어요.",
          "correct": true
        },
        {
          "text": "같은 답이 두 번 나오면 사실이에요.",
          "correct": false
        },
        {
          "text": "받은 답을 처음 정한 조건과 비교해요.",
          "correct": true
        },
        {
          "text": "어긋난 곳을 짚어 고쳐 물어요.",
          "correct": true
        },
        {
          "text": "자료에 없는 말은 짐작해 채워요.",
          "correct": false
        },
        {
          "text": "자료에 없는 말은 따로 표시해요.",
          "correct": true
        }
      ]
    }
  }
],
    },
  ],
};
