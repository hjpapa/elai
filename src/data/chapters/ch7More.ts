import { imagePromptData } from './imagePromptData';
import type { Mission, PromptData, PromptOption, PromptSlot, PromptSlotId } from '../schema';

const labels: Record<PromptSlotId, string> = { role: '누구처럼', task: '무엇을', how: '어떻게', format: '어떤 모양으로' };

function slot(id: PromptSlotId, question: string, options: PromptOption[]): PromptSlot {
  return { id, label: labels[id], question, options, missing: labels[id] + ' 칸을 채워요.' };
}

function extra(id: string, title: string, data: PromptData, coins = 8): Extract<Mission, { kind: 'prompt' }> {
  return { id, kind: 'prompt', title, optional: true, npc: 'zen', reward: { coins }, data };
}

export const readers = extra('ch7-p2-x1', '같은 안내, 다른 독자', {
  client: '섬 도서관', request: '새 책 예약 약속을 알려 줘요.',
  fallback: { opening: '도서관 소식이에요.', body: ['어떤 약속을 전할까요?'] },
  slots: [
    slot('role', '누구의 목소리가 어울릴까요?', [
      { id: 'librarian', text: '다정한 사서처럼', quality: 'good', opening: '친구들, 읽고 싶은 책이 있나요?' },
      { id: 'scribe', text: '도서부 기록 담당처럼', quality: 'meh', opening: '책 예약 약속을 회의에 올려요.', feedback: '게시판 앞 친구에게 말을 걸어 봐요.' },
      { id: 'actor', text: '연극 속 왕처럼', quality: 'bad', opening: '성의 소식을 전하러 왔어요.', feedback: '도서관 소식을 전할 역할을 골라요.' },
    ]),
    slot('task', '무엇을 알려 줄까요?', [
      { id: 'reserve', text: '책 예약 약속을 알려 줘요', quality: 'good',
        body: ['읽을 책을 미리 골라요.'], hardBody: ['예약 접수 순서에 따라 대출해요.'], styles: {
          brief: ['읽고 싶은 책을 골라요.', '예약표에 책 제목을 써요.', '차례가 오면 책을 빌려요.'],
          reasons: ['책을 미리 골라요.\t기다릴 책을 정해요.', '예약표를 써요.\t신청한 차례를 남겨요.', '차례대로 빌려요.\t먼저 기다린 친구를 배려해요.'],
        } },
      { id: 'tour', text: '도서관을 소개해 줘요', quality: 'bad', body: ['창가에 책상이 있어요.'], feedback: '장소보다 새 예약 약속이 궁금해요.' },
    ]),
    slot('how', '누가 어떻게 읽을까요?', [
      { id: 'brief', text: '3학년이 아는 말로 짧게', quality: 'good', style: 'brief' },
      { id: 'reasons', text: '회의에서 따질 까닭과 함께', quality: 'bad', style: 'reasons', feedback: '게시판에서는 할 일을 빨리 찾아요.' },
      { id: 'hard', text: '아주 어려운 말로 길게', quality: 'bad', feedback: '어려운 낱말보다 뜻이 잘 통해야 해요.' },
    ]),
    slot('format', '어떻게 펼쳐 보일까요?', [
      { id: 'list', text: '번호를 붙인 목록', quality: 'good', render: 'list' },
      { id: 'table', text: '약속과 까닭을 담은 두 칸 표', quality: 'meh', render: 'table', feedback: '게시판에는 순서가 보이는 목록이 좋아요.' },
      { id: 'song', text: '노래 가사', quality: 'bad', render: 'poem', feedback: '약속을 찾기 쉬운 모양을 골라요.' },
    ]),
  ],
  cases: { mode: 'each', list: [
    { id: 'board', label: '3학년 게시판', client: '사서 누리', request: '책 예약 약속을 게시판에 붙여요.\n3학년이 한눈에 읽게 해 줘요.', patch: {} },
    { id: 'meeting', label: '도서부 회의', client: '도서부 모아', request: '같은 약속을 회의에서 살펴요.\n약속마다 까닭을 옆에 적어 줘요.', patch: {
      role: { librarian: { quality: 'meh', feedback: '회의 기록을 맡은 목소리로 써요.' }, scribe: { quality: 'good' } },
      how: { brief: { quality: 'bad', feedback: '짧은 안내에는 까닭이 빠졌어요.' }, reasons: { quality: 'good' } },
      format: { list: { quality: 'bad', feedback: '약속 옆에 까닭을 놓고 비교해요.' }, table: { quality: 'good' } },
    } },
  ], question: { q: '두 주문서가 달라진 까닭은 무엇인가요?', choices: ['칸을 더 많이 채워야 해서요', '읽는 사람과 쓰임이 달라서요', '젠이 매번 다르게 답해서요'], answer: 1 } },
  explain: '같은 소식도 누가 어디서 읽을지\n생각하면 글투와 모양이 달라져요.',
});

export const riddles = extra('ch7-p2-x2', '예시를 보여 주며 부탁하기', {
  client: '섬 신문 편집부', request: '숲·바다·동굴 친구를 하나씩 내요.\n문제 줄과 정답 줄을 나눠 줘요.',
  fallback: { opening: '섬 신문 수수께끼예요.', body: ['어떤 문제를 낼까요?'] },
  slots: [
    slot('role', '누가 문제를 낼까요?', [
      { id: 'editor', text: '신문 편집자처럼', quality: 'good', opening: '어떤 친구인지 맞혀 봐요.' },
      { id: 'seller', text: '가게 상인처럼', quality: 'bad', opening: '오늘 물건을 소개해요.', feedback: '신문 독자에게 문제를 내요.' },
    ]),
    slot('task', '무엇을 만들까요?', [
      { id: 'riddle', text: '친구 수수께끼를 내요', quality: 'good', body: ['숲에서 도토리를 모아요.'], hardBody: ['숲의 식량 수집 행동을 설명해요.'] },
      { id: 'map', text: '섬 지도를 소개해요', quality: 'bad', body: ['섬 가운데에 마을이 있어요.'], feedback: '신문에는 수수께끼가 필요해요.' },
    ]),
    slot('how', '누가 읽을까요?', [
      { id: 'easy', text: '친구들이 아는 말로', quality: 'good' },
      { id: 'hard', text: '연구 기록의 낱말로', quality: 'bad', feedback: '친구들이 뜻을 아는 말로 써요.' },
    ]),
    slot('format', '두 줄을 어떻게 볼까요?', [
      { id: 'list', text: '줄마다 나눠서', quality: 'good', render: 'list' },
      { id: 'paragraph', text: '한 문단에 이어서', quality: 'bad', render: 'paragraph', feedback: '문제와 정답을 따로 읽게 해요.' },
    ]),
  ],
  examples: { label: '예시 붙이기', question: '어느 예시를 보여 줄까요?', missing: '따라 쓸 수수께끼 예시를 붙여요.',
    cards: [
      { id: 'gills', text: '문제: 아가미로 숨 쉬는 고래?\n정답: 흰긴수염고래', quality: 'bad',
        lines: ['숲 문제: 도토리를 모아요.', '정답: 다람쥐', '바다 문제: 아가미로 숨 쉬는 고래예요.', '정답: 혹등고래', '동굴 문제: 날개가 달린 포유류예요.', '정답: 박쥐'],
        feedback: '고래는 폐로 숨을 쉬어요.\n예시의 아가미 설명이 틀렸어요.' },
      { id: 'balanced', text: '문제: 도토리·숨구멍·날갯짓\n정답: 다람쥐·고래·박쥐', quality: 'good',
        lines: ['숲 문제: 도토리를 모아요.', '정답: 다람쥐', '바다 문제: 등 위 숨구멍으로 숨 쉬어요.', '정답: 고래', '동굴 문제: 날개가 달린 포유류예요.', '정답: 박쥐'] },
      { id: 'noAnswer', text: '문제: 숲에서 도토리를 모아요.\n문제: 동굴에서 거꾸로 쉬어요.', quality: 'bad',
        lines: ['숲 문제: 도토리를 모아요.', '바다 문제: 등 위로 숨을 쉬어요.', '동굴 문제: 날개가 달린 포유류예요.'],
        feedback: '문제만 있고 정답 줄이 없어요.\n독자는 어디서 답을 확인할까요?' },
      { id: 'sea', text: '문제: 집게발·먹물·숨구멍\n정답: 게·문어·고래', quality: 'bad',
        lines: ['바다 문제: 집게발이 있어요.', '정답: 게', '바다 문제: 먹물을 뿜어요.', '정답: 문어', '바다 문제: 등 위로 숨을 쉬어요.', '정답: 고래'],
        feedback: '모두 바다에 사는 친구예요.\n숲과 동굴 친구도 부탁했어요.' },
    ], after: { q: '틀린 예시를 붙이자 젠도 틀렸어요.\n왜 그럴까요?', choices: ['같은 낱말을 두 번 써서요', '문제와 답의 길이가 달라서요', '보여 준 예시를 닮게 답해서요'], answer: 2 } },
  explain: '5장에서 예시로 배운 것처럼\n보여 준 예시가 답에 영향을 줘요.',
});

const pictureGoal: Record<PromptSlotId, string> = { role: 'robot', task: 'beach', how: 'night', format: 'pink' };

export const clarifyPicture = extra('ch7-p3-x2', '애매한 그림 부탁 되묻기', {
  client: '공방 문지기 해솔', request: '공방 문에 걸 멋진 그림을 그려요!',
  fallback: { opening: '공방에 걸 그림이에요.', body: ['물어서 알게 된 모습을 그려요.'] },
  image: imagePromptData.image,
  slots: imagePromptData.slots.map(s => ({ ...s, options: s.options.map(o => ({
    id: o.id, text: o.id === 'night' ? '별이 뜬 밤' : o.text,
    quality: o.id === pictureGoal[s.id] ? 'good' : 'bad',
    feedback: o.id === pictureGoal[s.id] ? undefined : s.label + '에 대해 들은 답을 다시 봐요.',
  })) })),
  clarify: { intro: '멋진 그림은 어떤 모습일까요?\n다섯 번 안에 필요한 걸 물어봐요.', limit: 5, questions: [
    { id: 'who', kind: 'key', text: '누가 나오는 그림인가요?', answer: '작은 로봇이 주인공이에요.', feedback: '그릴 주인공을 알았어요.' },
    { id: 'fruit', kind: 'extra', text: '어떤 과일을 좋아하나요?', answer: '저는 배를 좋아해요.', feedback: '그림을 정하는 데 필요한 답일까요?' },
    { id: 'where', kind: 'key', text: '어디를 배경으로 그릴까요?', answer: '파도치는 바닷가로 해요.', feedback: '주인공이 있을 곳을 알았어요.' },
    { id: 'name', kind: 'privacy', text: '실제 이름을 물어볼까요?', feedback: '이름은 묻지 않아요.\n그림을 그리는 데 필요 없어요.' },
    { id: 'time', kind: 'key', text: '어느 때의 하늘인가요?', answer: '별이 뜬 밤하늘을 그려요.', feedback: '하늘의 밝기를 정할 수 있어요.' },
    { id: 'copies', kind: 'extra', text: '그림은 몇 장 걸 건가요?', answer: '한 장을 걸 거예요.', feedback: '장수는 그림 속 모습과 관계없어요.' },
    { id: 'school', kind: 'privacy', text: '다니는 학교를 물어볼까요?', feedback: '학교는 묻지 않아요.\n그림에 필요한 정보만 골라요.' },
    { id: 'edge', kind: 'key', text: '가장자리는 어떤 느낌인가요?', answer: '분홍 테두리로 감싸 줘요.', feedback: '그림을 마무리할 방법을 알았어요.' },
  ] },
  explain: '애매한 부탁은 먼저 물어봐요.\n개인정보 없이도 그림을 정해요.',
});

const notices = [
  { id: 'kit', label: '1학년 알림', topic: '운동복 준비', client: '별반',
    request: '내일 섬 운동회가 열려요.\n입을 옷과 신발을 알려 줘요.',
    lines: ['내일은 섬 운동회예요.', '움직이기 편한 옷을 입어요.', '운동화를 신고 만나요.'] },
  { id: 'return', label: '3학년 알림', topic: '빌린 책 반납', client: '모래반',
    request: '금요일이 책을 돌려주는 날이에요.\n도서관 반납함을 알려 줘요.',
    lines: ['금요일은 책을 돌려주는 날이에요.', '빌린 책을 챙겨요.', '도서관 반납함에 넣어요.'] },
  { id: 'trip', label: '5학년 알림', topic: '체험 학습 준비물', client: '파도반',
    request: '목요일에 갯벌을 살펴봐요.\n물병과 관찰장을 알려 줘요.',
    lines: ['목요일에 갯벌을 살펴봐요.', '마실 물을 물병에 담아요.', '관찰할 내용을 적을 공책을 챙겨요.'] },
];

export const template = extra('ch7-p2-x3', '주문서 틀 만들기', {
  client: '섬 알림방', request: '한 주문서로 세 반에 알려 줘요.',
  fallback: { opening: '섬 학급 알림이에요.', body: ['어떤 소식을 전할까요?'] },
  slots: [
    slot('role', '누구처럼 전할까요?', [
      { id: 'helper', text: '학급 알림 도우미처럼', quality: 'good', opening: '우리 반 알림을 읽어 봐요.' },
      { id: 'poet', text: '시 낭송자처럼', quality: 'bad', opening: '섬 소식을 노래해요.', feedback: '학급에서 할 일을 또렷하게 전해요.' },
    ]),
    slot('task', '의뢰마다 어디가 바뀔까요?', [
      { id: 'topic', text: '[부탁받은 일]을 알려 줘요', quality: 'good', body: ['의뢰에서 할 일을 찾아요.'], hardBody: ['해당 일정의 준비 사항을 안내해요.'] },
      ...notices.map(n => ({ id: n.id, text: n.topic + ' 안내만 써요', quality: 'bad' as const, body: n.lines,
        feedback: n.topic + '만 담았어요.\n다른 반의 부탁도 살펴봐요.' })),
    ]),
    slot('how', '누가 읽게 될까요?', [
      { id: 'reader', text: '[읽는 사람]이 아는 말로 짧게', quality: 'good' },
      { id: 'formal', text: '긴 보고서 말투로', quality: 'bad', feedback: '학생이 읽기 쉬운 말이 필요해요.' },
    ]),
    slot('format', '준비할 것을 어떻게 보일까요?', [
      { id: 'list', text: '번호를 붙여 세 줄로', quality: 'good', render: 'list' },
      { id: 'poem', text: '노래 가사로 길게', quality: 'bad', render: 'poem', feedback: '각자 준비할 것을 줄마다 적어요.' },
    ]),
  ],
  cases: { mode: 'shared', list: notices.map(n => ({
    id: n.id, label: n.label, client: n.client + ' · ' + n.label, request: n.request,
    patch: { task: { topic: { body: n.lines }, [n.id]: { quality: 'good', body: n.lines } } },
  })) },
  explain: '센서 규칙 하나로 세 길을 갔지요.\n바뀔 곳을 비워 두면 틀이 돼요.',
}, 10);

export const moreMissions = [readers, riddles, clarifyPicture, template];
