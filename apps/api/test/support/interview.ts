import type { client } from './app.js';

/**
 * Gives these answers, then says "not sure" to any other question a scheme still needs, until the interview is done.
 * The questions follow the business, so a test lists the answers it cares about, not the order. A question that
 * everyone is asked and the list leaves out fails the test.
 */
export async function answerInterview(api: ReturnType<typeof client>, id: string, cookie: string, answers: [string, string | number][]) {
  for (const [fact, value] of answers) await api.post(`/applications/${id}/answer`, { fact, value }, cookie).expect(200);
  for (let i = 0; i < 40; i++) {
    const { question } = (await api.get(`/applications/${id}`, cookie).expect(200)).body;
    if (!question) return;
    if (!question.canSkip) throw new Error(`The test gives no answer to ${question.key}`);
    await api.post(`/applications/${id}/answer`, { fact: question.key, value: 'not_sure' }, cookie).expect(200);
  }
  throw new Error('The interview does not end');
}
