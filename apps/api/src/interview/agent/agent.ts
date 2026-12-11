import type { Language } from '../../db/schema.js';
import type { FactDef, Facts } from '../../profile/facts.js';
import type { NewLoan } from '../interview.repository.js';

/** What happened, that the agent now answers. */
export type AgentEvent =
  | { type: 'start' }
  /** The applicant tapped an answer (already saved). */
  | { type: 'answered'; question: FactDef; display: string }
  /** The applicant tapped "not sure" (a question only a scheme needs): it is not asked again. */
  | { type: 'not_sure'; question: FactDef }
  /** The applicant typed something. */
  | { type: 'text'; text: string };

/** The agent's way to act: every tool call goes through these, which check and record it. */
export interface AgentTools {
  /** A value of "not_sure" marks a can-skip question as not known, so it isn't asked again. */
  saveAnswers(answers: { fact: string; value: unknown }[]): Promise<{ saved: string[]; skipped: string[]; rejected: { fact: string; error: string }[] }>;
  addLoan(loan: NewLoan): Promise<{ added: boolean; error?: string }>;
  /** The rules engine's results, summarised for the agent to explain. */
  checkSchemes(): Promise<unknown>;
  /** Where the interview stands after the latest changes. */
  status(): Promise<AgentStatus>;
}

export interface AgentStatus {
  language: Language;
  answered: Record<string, string>;
  askNext: FactDef | null;
  complete: boolean;
}

export interface AgentTurn {
  language: Language;
  facts: Facts;
  event: AgentEvent;
  /** The model's earlier conversation for this application (only the Claude agent uses it). */
  history: unknown[];
  tools: AgentTools;
  /** Called with the reply written so far, while a language model is still writing it. */
  onText?: (soFar: string) => void;
}

export interface AgentReply {
  text: string;
  history: unknown[];
}

export interface Agent {
  readonly mode: 'claude' | 'scripted';
  reply(turn: AgentTurn): Promise<AgentReply>;
}

export const AGENT = Symbol('AGENT');
