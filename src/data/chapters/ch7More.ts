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

export const moreMissions = [readers];
