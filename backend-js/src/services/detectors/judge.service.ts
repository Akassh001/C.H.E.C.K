import { Injectable } from '@nestjs/common';

export interface Judgment {
  verdict: string;
  sentencing: string;
  actions: string[];
  severity_level: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | 'EXTREME';
}

@Injectable()
export class JudgeService {
  judgement(riskScore: number, factScore: number, prosecutorVerdict: any): Judgment {
    // 1. Determine Severity
    let severity: Judgment['severity_level'] = 'LOW';
    if (riskScore > 0.9) severity = 'EXTREME';
    else if (riskScore > 0.75) severity = 'CRITICAL';
    else if (riskScore > 0.5) severity = 'HIGH';
    else if (riskScore > 0.3) severity = 'MEDIUM';

    // 2. Formulate Verdict
    let verdict = 'No Action Required';
    let actions = [];
    let sentencing = 'Case Dismissed. Insufficient evidence of threat.';

    if (severity === 'EXTREME' || severity === 'CRITICAL') {
      verdict = 'GUILTY - IMMEDIATE ACTION REQUIRED';
      actions = ['BLOCK_IP', 'NOTIFY_ADMIN', 'REPORT_TO_AUTHORITIES'];

      if (prosecutorVerdict && prosecutorVerdict.detected_crime !== 'None Detected') {
        sentencing = `Recommended Action: Immediate isolation of threat source. Forward case file to Cyber Cell under ${prosecutorVerdict.cited_laws.join(', ')}. Initiate automate containment protocols.`;
      } else {
        sentencing = 'Recommended Action: Immediate preemptive ban. High-probability threat detected by Neural Ensemble despite lack of specific legal classification.';
      }
    } else if (severity === 'HIGH') {
      verdict = 'PROBABLE CAUSE FOUND';
      actions = ['FLAG_ACCOUNT', 'ENABLE_DEEP_MONITORING'];
      sentencing = 'Recommended Action: Place entity on Watchlist Level 1. Enable deep-packet inspection for future communications. Request manual analyst review.';
    } else if (severity === 'MEDIUM') {
      if (factScore < 0.3) {
        verdict = 'MISINFORMATION DETECTED';
        actions = ['FLAG_CONTENT', 'DEBOOST'];
        sentencing = 'Recommended Action: Flag content for low factual credibility. Restrict reach/virality capabilities.';
      } else {
        verdict = 'SUSPICIOUS ACTIVITY';
        actions = ['LOG_EVENT'];
        sentencing = 'Recommended Action: Log event for correlation analysis. No immediate intervention required.';
      }
    }

    // 3. Prosecutor Override (if strong legal case exists even with lower risk score)
    if (prosecutorVerdict && prosecutorVerdict.conviction_probability > 0.8 && severity === 'LOW') {
      severity = 'HIGH';
      verdict = 'LEGAL VIOLATION DETECTED';
      actions = ['FLAG_LEGAL', 'NOTIFY_LEGAL_TEAM'];
      sentencing = `Recommended Action: Flag for Legal Review. Subject appears to be violating ${prosecutorVerdict.cited_laws[0]}.`;
    }

    return {
      verdict,
      sentencing,
      actions,
      severity_level: severity
    };
  }
}
