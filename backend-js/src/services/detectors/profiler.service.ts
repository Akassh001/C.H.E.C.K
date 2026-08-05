import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { GoogleGenerativeAI } from '@google/generative-ai';

export interface ProfileResult {
  digital_dna: string;
  dialect: string;
  education_level: string;
  psychometrics: {
    narcissism: number;
    machiavellianism: number;
    psychopathy: number;
  };
  dominant_trait: string;
  ai_analysis?: string; // Gemini-generated detailed analysis
  confidence?: number;
}

@Injectable()
export class ProfilerService implements OnModuleInit {
  private logger = new Logger(ProfilerService.name);
  private genAI: GoogleGenerativeAI | null = null;
  private model: any = null;

  onModuleInit() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      this.genAI = new GoogleGenerativeAI(apiKey);
      this.model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
      this.logger.log('[OK] Gemini AI initialized for Persona Detection');
    } else {
      this.logger.warn('[WARN] GEMINI_API_KEY not set. Using heuristic-only profiling.');
    }
  }

  /**
   * Fast heuristic-based profiling (original logic)
   */
  profile(text: string): ProfileResult {
    const words = text.split(/\s+/);
    const sentences = text.split(/[.!?]+/);
    const avgWordLen = words.reduce((a, b) => a + b.length, 0) / (words.length || 1);
    const uniqueWords = new Set(words.map(w => w.toLowerCase())).size;
    const vocabularyRichness = uniqueWords / (words.length || 1);

    // 1. Digital DNA (Stylometric Hash)
    const dnaRaw = `${avgWordLen.toFixed(2)}-${vocabularyRichness.toFixed(2)}-${sentences.length}`;
    const digital_dna = `DNA-${Buffer.from(dnaRaw).toString('base64').substring(0, 12)}`;

    // 2. Dialect / Origin Deduction
    let dialect = 'Standard English';
    if (text.match(/colour|neighbour|centre|realise/i)) dialect = 'Commonwealth (UK/AU/CA)';
    else if (text.match(/color|neighbor|center|realize/i)) dialect = 'American (US)';

    if (text.match(/sql|inject|buffer|overflow|dret|root|sudo|grep/i)) dialect += ' [Tech-Savvy]';
    if (text.match(/u r|plz|thx|idk|smh|lol/i)) dialect += ' [Internet Slang]';

    // 3. Education Level Est.
    let education_level = 'Medium';
    if (avgWordLen > 6 && vocabularyRichness > 0.6) education_level = 'High / Academic';
    else if (avgWordLen < 4 || text.match(/\b(u|ur|da|wut)\b/i)) education_level = 'Low / Informal';

    // 4. Dark Triad Psychometrics (Heuristic)
    let narcissism = 0.1;
    let machiavellianism = 0.1;
    let psychopathy = 0.1;

    const selfRefs = (text.match(/\b(I|me|my|mine|myself)\b/gi) || []).length;
    narcissism += Math.min(0.8, (selfRefs / words.length) * 5);
    if (text.match(/smart|genius|best|powerful|unstoppable/i)) narcissism += 0.2;

    if (text.match(/plan|strategy|control|manipulate|use|order|execute|target/i)) machiavellianism += 0.3;
    if (avgWordLen > 5.5) machiavellianism += 0.1;

    if (text.match(/kill|die|destroy|hurt|pain|blood|suffer|idiot|stupid/i)) psychopathy += 0.4;
    if (text.toUpperCase() === text && text.length > 10) psychopathy += 0.2;

    narcissism = Math.min(1, narcissism);
    machiavellianism = Math.min(1, machiavellianism);
    psychopathy = Math.min(1, psychopathy);

    const traits = { narcissism, machiavellianism, psychopathy };
    const dominant_trait = Object.keys(traits).reduce((a, b) => traits[a] > traits[b] ? a : b).toUpperCase();

    return {
      digital_dna,
      dialect,
      education_level,
      psychometrics: traits,
      dominant_trait
    };
  }

  /**
   * Enhanced profiling using Gemini AI
   */
  async profileWithAI(text: string): Promise<ProfileResult> {
    // Start with heuristic baseline
    const baseProfile = this.profile(text);

    // If Gemini not configured, return base
    if (!this.model) {
      return baseProfile;
    }

    try {
      const prompt = `Analyze this text and provide a psychological profile of the author. Be concise.

TEXT: "${text.substring(0, 1000)}"

Respond in this exact JSON format only:
{
  "dialect": "detected language style/origin",
  "education_level": "Low/Medium/High/Academic",
  "narcissism": 0.0-1.0,
  "machiavellianism": 0.0-1.0,
  "psychopathy": 0.0-1.0,
  "dominant_trait": "NARCISSISM/MACHIAVELLIANISM/PSYCHOPATHY/NEUTRAL",
  "analysis": "2-3 sentence psychological assessment of the author",
  "confidence": 0.0-1.0
}`;

      const result = await this.model.generateContent(prompt);
      const response = result.response.text();

      // Extract JSON from response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        this.logger.warn('[WARN] Gemini response was not valid JSON, using heuristics');
        return baseProfile;
      }

      const aiProfile = JSON.parse(jsonMatch[0]);

      // Merge AI results with base profile
      return {
        digital_dna: baseProfile.digital_dna,
        dialect: aiProfile.dialect || baseProfile.dialect,
        education_level: aiProfile.education_level || baseProfile.education_level,
        psychometrics: {
          narcissism: aiProfile.narcissism ?? baseProfile.psychometrics.narcissism,
          machiavellianism: aiProfile.machiavellianism ?? baseProfile.psychometrics.machiavellianism,
          psychopathy: aiProfile.psychopathy ?? baseProfile.psychometrics.psychopathy,
        },
        dominant_trait: aiProfile.dominant_trait || baseProfile.dominant_trait,
        ai_analysis: aiProfile.analysis,
        confidence: aiProfile.confidence || 0.8
      };
    } catch (error) {
      this.logger.error(`[ERROR] Gemini profiling failed: ${error.message}`);
      return baseProfile;
    }
  }

  /**
   * Real Gemini-generated in-character reply for the "interrogation" chat UI.
   * The persona label is derived from real scan data (risk/AI/emotion scores);
   * this generates the actual reply text live rather than picking from a
   * scripted if/else list, so responses are genuinely dynamic.
   */
  async interrogate(
    persona: string,
    riskScore: number,
    history: { sender: 'agent' | 'suspect'; text: string }[],
    message: string,
  ): Promise<string> {
    if (!this.model) {
      return "Interrogation unavailable — Gemini API is not configured on the server.";
    }

    const transcript = history
      .map(h => `${h.sender === 'agent' ? 'Investigator' : 'Suspect'}: ${h.text}`)
      .join('\n');

    const prompt = `You are roleplaying as a suspect being interrogated in a security-threat investigation simulator, for training analysts. Stay fully in character.

PERSONA: ${persona}
THREAT RISK SCORE: ${riskScore}

Persona guidance:
- HOSTILE AGITATOR: defiant, ideological, references "the cause" / "the system", never breaks.
- SYNTHETIC BOT: talks like an automated system, terse, references protocols/objectives, no real emotion.
- ALARMIST: paranoid, conspiratorial, frightened, sees hidden threats everywhere.
- PROMOTER: relentlessly upbeat, sales-pitch tone, deflects with "opportunities".
- UNKNOWN PROFILE: guarded, minimal, evasive.

CONVERSATION SO FAR:
${transcript || '(none yet)'}

Investigator: ${message}

Reply as the Suspect, in character, 1-3 sentences, no preamble, no meta-commentary about being an AI.`;

    try {
      const result = await this.model.generateContent(prompt);
      return result.response.text().trim();
    } catch (error) {
      this.logger.error(`[ERROR] Gemini interrogation failed: ${error.message}`);
      return "...(the connection drops)...";
    }
  }
}

