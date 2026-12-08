import type { CodeOutcome, MissionProcess } from '../../data/schema';

type CodeProcess = Extract<MissionProcess, { kind: 'code' }>;

/**
 * 블록 퍼즐의 과정 기록(교사 페이지)을 세요. 화면 없이 시험할 수 있게 엔진과 나눴어요.
 * - ▶ 실행과 '한 단계씩'(새로 시작할 때만)을 따로 세요.
 * - 처음 실행한 프로그램의 결과를 남겨요('한 단계씩'은 시작할 때 결과가 정해져요).
 * - 고장 난 프로그램을 고치는 미션이면, 고치기 전에 먼저 실행해 봤는지도 남겨요.
 */
export class CodeRunLog {
  private runs = 0;
  private stepRuns = 0;
  private first: CodeOutcome | null = null;
  private edited = false;
  private ranFirst: boolean | undefined;

  /** debugging: 처음부터 고장 난 프로그램이 들어 있는 미션 */
  constructor(private readonly debugging: boolean) {}

  /** 프로그램을 바꿨어요(블록 넣기·지우기, 반복 횟수·조건 바꾸기). */
  edit(): void {
    this.edited = true;
  }

  /** 프로그램을 실행했어요. step은 '한 단계씩'으로 새로 시작한 실행이에요. */
  ran(outcome: CodeOutcome, step: boolean): void {
    if (step) this.stepRuns++;
    else this.runs++;
    if (this.first !== null) return;
    this.first = outcome;
    if (this.debugging) this.ranFirst = !this.edited;
  }

  /** 성공한 판의 기록(blocks: 성공한 프로그램의 블록 수) */
  record(blocks: number, optimal: number): CodeProcess {
    const rec: CodeProcess = { kind: 'code', runs: this.runs, stepRuns: this.stepRuns, first: this.first ?? 'success', blocks, optimal };
    return this.ranFirst === undefined ? rec : { ...rec, ranFirst: this.ranFirst };
  }
}
