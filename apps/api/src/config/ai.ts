/**
 * Which parts of Saathi may use Claude (Anthropic, in the USA) on this server. Each is also off for an owner until that
 * owner says yes to AI (ConsentService.aiAllowed). Production must set each on purpose (config/production.ts).
 */
import { teamOn } from '../team/team-mode.js';

/** The interview chat: AGENT_MODE=claude, or (development) an API key unless AGENT_MODE=scripted. */
export function chatOn(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.AGENT_MODE === 'scripted') return false;
  return env.AGENT_MODE === 'claude' || !!env.ANTHROPIC_API_KEY;
}

/** Reading document photos: DOCUMENT_READER=claude, or else as the chat. */
export function readerOn(env: NodeJS.ProcessEnv = process.env): boolean {
  const mode = env.DOCUMENT_READER ?? env.AGENT_MODE;
  if (mode === 'none' || mode === 'scripted') return false;
  return mode === 'claude' || !!env.ANTHROPIC_API_KEY;
}

/** What this server can do with AI, for the screen that asks the owner. */
export function aiFeatures(env: NodeJS.ProcessEnv = process.env) {
  return { chat: chatOn(env), reading: readerOn(env), team: teamOn(env) };
}
