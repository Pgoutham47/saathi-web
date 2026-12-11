import type { Language } from '../../db/schema.js';
import type { Text } from '../../profile/facts.js';
import type { Agent, AgentReply, AgentTurn } from './agent.js';

const t = (en: string, kn: string, hi: string): Text => ({ en, kn, hi });

const SAY = {
  hello: t(
    "Namaskara! I'm Saathi. I'll ask some short questions about you and your business, then show which schemes and loans you can get, with the official reasons. Tap an answer or type it.",
    'ನಮಸ್ಕಾರ! ನಾನು ಸಾಥಿ. ನಿಮ್ಮ ಮತ್ತು ನಿಮ್ಮ ವ್ಯಾಪಾರದ ಬಗ್ಗೆ ಕೆಲವು ಸಣ್ಣ ಪ್ರಶ್ನೆಗಳನ್ನು ಕೇಳುತ್ತೇನೆ, ನಂತರ ನೀವು ಪಡೆಯಬಹುದಾದ ಯೋಜನೆಗಳು ಮತ್ತು ಸಾಲಗಳನ್ನು ಅಧಿಕೃತ ಕಾರಣಗಳೊಂದಿಗೆ ತೋರಿಸುತ್ತೇನೆ. ಉತ್ತರವನ್ನು ಒತ್ತಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.',
    'नमस्ते! मैं साथी हूँ। मैं आपके और आपके कारोबार के बारे में कुछ छोटे सवाल पूछूँगा, फिर दिखाऊँगा कि आपको कौन-सी योजनाएँ और कर्ज़ मिल सकते हैं, सरकारी कारणों के साथ। जवाब पर टैप करें या लिखें।',
  ),
  useButtons: t(
    'Please choose one of the answers below.',
    'ದಯವಿಟ್ಟು ಕೆಳಗಿನ ಉತ್ತರಗಳಲ್ಲಿ ಒಂದನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
    'कृपया नीचे दिए जवाबों में से एक चुनें।',
  ),
  done: t(
    "Thank you, that's all I need for now. Your results are ready: open them to see each scheme, why, and its official source.",
    'ಧನ್ಯವಾದ, ಸದ್ಯಕ್ಕೆ ಇಷ್ಟು ಸಾಕು. ನಿಮ್ಮ ಫಲಿತಾಂಶ ಸಿದ್ಧವಾಗಿದೆ: ಪ್ರತಿಯೊಂದು ಯೋಜನೆ, ಕಾರಣ ಮತ್ತು ಅದರ ಅಧಿಕೃತ ಮೂಲವನ್ನು ನೋಡಲು ತೆರೆಯಿರಿ.',
    'धन्यवाद, अभी के लिए इतना काफ़ी है। आपके नतीजे तैयार हैं: हर योजना, उसकी वजह और सरकारी स्रोत देखने के लिए खोलें।',
  ),
};

/**
 * The agent without a language model: asks the next question the rules choose, in the applicant's own language.
 * Used when no Claude credentials are set, and as the fallback when Claude can't be reached.
 */
export class ScriptedAgent implements Agent {
  readonly mode = 'scripted' as const;

  async reply(turn: AgentTurn): Promise<AgentReply> {
    const status = await turn.tools.status();
    const say = (text: Text) => text[turn.language as Language];
    const parts: string[] = [];

    if (turn.event.type === 'start') parts.push(say(SAY.hello));
    else if (turn.event.type === 'text' && status.askNext && status.askNext.kind !== 'text') {
      // Typed text can't answer a multiple-choice question without a language model.
      return { text: say(SAY.useButtons), history: turn.history };
    }

    parts.push(status.askNext ? say(status.askNext.question) : say(SAY.done));
    return { text: parts.join(' '), history: turn.history };
  }
}
