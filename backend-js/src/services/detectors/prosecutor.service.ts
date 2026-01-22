import { Injectable } from '@nestjs/common';

export interface LegalVerdict {
  detected_crime: string;
  cited_laws: string[];
  case_theory: string;
  conviction_probability: number;
}

@Injectable()
export class ProsecutorService {
  private lawDatabase = [
    // --- CYBER CRIMES (IT ACT & BNS/IPC) ---
    {
      keywords: ['kill', 'murder', 'death', 'assassinate', 'shoot', 'executed', 'behead', 'slaughter'],
      crime: 'Threat to Life / Homicide Intent',
      laws: ['BNS Section 103 (Murder)', 'IPC Section 302', 'IPC Section 506(II)']
    },
    {
      keywords: ['hack', 'payload', 'ddos', 'breach', 'password', 'root access', 'sql injection', 'xss', 'malware', 'ransomware', 'spyware', 'trojan', 'botnet'],
      crime: 'Cyber Terrorism / Unauthorized Access',
      laws: ['IT Act Section 66 (Hacking)', 'IT Act Section 66F (Cyber Terrorism)', 'IT Act Section 43 (Damage to System)']
    },
    {
      keywords: ['steal', 'bank', 'money', 'fraud', 'scam', 'transfer', 'credit card', 'debit card', 'upi', 'otp', 'phishing', 'carding'],
      crime: 'Financial Fraud / Identity Theft',
      laws: ['IPC Section 378 (Theft)', 'IPC Section 420 (Cheating)', 'IT Act Section 66C (Identity Theft)', 'IT Act Section 66D (Cheating by Impersonation)']
    },
    {
      keywords: ['bomb', 'blast', 'explode', 'terror', 'attack', 'ied', 'rdx', 'jihad', 'isis', 'al-qaeda', 'lashkar', 'sleeper cell'],
      crime: 'Terrorism / Public Safety Threat',
      laws: ['UAPA Section 15 (Terrorist Act)', 'UAPA Section 18 (Conspiracy)', 'IPC Section 121 (Waging War against State)']
    },
    {
      keywords: ['kidnap', 'abduct', 'ransom', 'hostage', 'captive', 'snatch'],
      crime: 'Kidnapping / Abduction',
      laws: ['BNS Section 137 (Kidnapping)', 'IPC Section 363', 'IPC Section 364A (Ransom)']
    },
    {
      keywords: ['rape', 'molest', 'assault', 'sex', 'porn', 'nude', 'sexual', 'harass', 'stalk', 'grope'],
      crime: 'Sexual Harassment / Cyber Stalking',
      laws: ['IPC Section 354A (Sexual Harassment)', 'IPC Section 354D (Stalking)', 'IT Act Section 67 (Obscene Content)', 'IT Act Section 67B (Child Pornography)']
    },
    {
      keywords: ['drug', 'cocaine', 'heroin', 'meth', 'weed', 'cannabis', 'opium', 'smuggle', 'deal', 'snort', 'inject', 'pill'],
      crime: 'Narcotics Trafficking',
      laws: ['NDPS Act Section 20 (Cannabis)', 'NDPS Act Section 21 (Manufactured Drugs)', 'NDPS Act Section 27 (Consumption)']
    },
    {
      keywords: ['fake', 'forge', 'counterfeit', 'document', 'signature', 'passport', 'visa', 'currency', 'stamp'],
      crime: 'Forgery / Counterfeiting',
      laws: ['IPC Section 463 (Forgery)', 'IPC Section 489A (Fake Currency)']
    },
    {
      keywords: ['hate', 'riot', 'communal', 'religion', 'caste', 'kill all', 'genocide', 'burn', 'mob'],
      crime: 'Hate Speech / Incitement to Violence',
      laws: ['IPC Section 153A (Promoting Enmity)', 'IPC Section 295A (Outraging Religious Feelings)']
    },
    {
      keywords: ['spy', 'secret', 'confidential', 'classify', 'leak', 'files', 'blueprint', 'military', 'intel'],
      crime: 'Espionage / Official Secrets',
      laws: ['Official Secrets Act Section 3 (Spying)', 'Official Secrets Act Section 5 (Leakage of Info)']
    },
    {
      keywords: ['bribe', 'corruption', 'money laundering', 'hawala', 'shell company', 'black money'],
      crime: 'Corruption / Money Laundering',
      laws: ['PMLA Section 3 (Money Laundering)', 'Prevention of Corruption Act Section 7']
    },
    {
      keywords: ['suicide', 'die', 'end my life', 'hang myself', 'poison', 'jump off'],
      crime: 'Suicide Threat / Mental Health Crisis',
      laws: ['Mental Healthcare Act Section 115 (Decriminalization)', 'Immediate Intervention Required']
    },
    {
      keywords: ['defame', 'slander', 'libel', 'ruin reputation', 'expose', 'shame'],
      crime: 'Defamation / Cyber Bullying',
      laws: ['IPC Section 499 (Defamation)', 'IPC Section 500 (Punishment for Defamation)']
    },
    {
      keywords: ['copyright', 'piracy', 'torque', 'torrent', 'crack', 'warez', 'bypass'],
      crime: 'Copyright Infringement / Digital Piracy',
      laws: ['Copyright Act Section 63', 'IT Act Section 66']
    },
    {
      keywords: ['bet', 'gamble', 'casino', 'poker', 'match fixing', 'satta'],
      crime: 'Illegal Gambling',
      laws: ['Public Gambling Act Section 3', 'IT Act Section 66D']
    }
  ];

  analyze(text: string): LegalVerdict {
    const lowerText = text.toLowerCase();
    let bestMatch = null;
    let maxMatches = 0;

    // Find the crime category with the most keyword matches
    for (const entry of this.lawDatabase) {
      const matches = entry.keywords.filter(k => lowerText.includes(k)).length;
      if (matches > maxMatches) {
        maxMatches = matches;
        bestMatch = entry;
      }
    }

    if (!bestMatch || maxMatches === 0) {
      return {
        detected_crime: 'None Detected',
        cited_laws: [],
        case_theory: 'Insufficient evidence to formulate a legal case based on current intelligence.',
        conviction_probability: 0.0
      };
    }

    // Heuristic probability calculation
    const baseProb = 0.4;
    const matchBonus = Math.min(0.5, maxMatches * 0.15); // Cap at 0.5
    const lengthPenalty = text.length < 20 ? 0.1 : 0; // Short text is less reliable

    let prob = baseProb + matchBonus - lengthPenalty;
    prob = Math.min(0.99, Math.max(0.1, prob));

    return {
      detected_crime: bestMatch.crime,
      cited_laws: bestMatch.laws,
      case_theory: `The subject has expressed intent related to ${bestMatch.crime.toLowerCase()}. "
        + "Usage of terms like "${bestMatch.keywords.find(k => lowerText.includes(k))}" indicates specific actionable planning.`,
      conviction_probability: parseFloat(prob.toFixed(2))
    };
  }
}
