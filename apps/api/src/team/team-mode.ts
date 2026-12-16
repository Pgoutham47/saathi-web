/**
 * Whether the agent team may run on Claude (Anthropic, USA). TEAM_MODE=claude or off says so on purpose, and production
 * must set it. Without it (development), the team follows the chat agent: on with AGENT_MODE=claude or an API key.
 * Even when on, an agent runs for an owner only if that owner said yes to AI (AiConsentService).
 */
export function teamOn(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.TEAM_MODE === 'off') return false;
  if (env.TEAM_MODE === 'claude') return true;
  if (env.AGENT_MODE === 'scripted') return false;
  return env.AGENT_MODE === 'claude' || !!env.ANTHROPIC_API_KEY;
}
