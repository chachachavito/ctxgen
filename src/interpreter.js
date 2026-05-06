import { detectSystemType } from './systemType.js';

export function interpretSystem(diagnostics, signals, files) {
  const strengths = diagnostics
    .filter(d => d.impact === 'positive')
    .map(d => d.message);
  
  const risks = diagnostics
    .filter(d => d.impact === 'negative')
    .map(d => d.message);
  
  const opportunities = [];
  
  const couplingDiagnostic = diagnostics.find(d => d.name === 'Coupling');
  if (risks.length > 0 && couplingDiagnostic && couplingDiagnostic.level !== 'low') {
    opportunities.push('Consider refactoring high-coupling modules.');
  }
  if (!diagnostics.find(d => d.name === 'Type Safety' && d.level === 'high')) {
    opportunities.push('Increase type coverage and schema validation (Zod).');
  }

  let summary = 'The system shows ';
  if (risks.length === 0) summary += 'a very healthy architecture.';
  else if (risks.length < 2) summary += 'a stable architecture with minor areas for improvement.';
  else summary += 'significant architectural debt that may hinder scalability.';

  const facts = [];
  const inferences = [];
  const hypotheses = [];

  const system = detectSystemType(files || []);

  const modDiagnostic = diagnostics.find(d => d.name === 'Modularity');
  const level = modDiagnostic?.architecture?.level ?? 0;

  // --- FACTS ---
  if (system.types.includes('cli')) {
    facts.push('The system exposes functionality through a command-line interface');
  }
  if (system.types.includes('frontend')) {
    facts.push('The system includes a user interface layer for interaction and visualization');
  }
  if (system.types.includes('backend')) {
    facts.push('The system exposes API endpoints and server-side logic');
  }

  const hasScanner = files && files.some(f => /scanner/i.test(f));
  const hasAggregator = files && files.some(f => /aggregator/i.test(f));
  const hasDiagnostics = files && files.some(f => /diagnostics/i.test(f));
  const hasGenerator = files && files.some(f => /generate|output/i.test(f));

  if (hasScanner) facts.push('Files are scanned and collected from the project');
  if (hasAggregator) facts.push('Collected data is aggregated and normalized');
  if (hasDiagnostics) facts.push('Architecture diagnostics are computed from extracted signals');
  if (files && files.some(f => /context\.md/i.test(f))) facts.push('Results are generated into a CONTEXT.md file');

  const hasTests = files && files.some(f => /(test|spec)/i.test(f));
  if (hasTests) {
    facts.push('The project includes automated tests');
  }

  // --- INFERENCES ---
  if (level >= 2) {
    inferences.push('The system is structured with some level of domain separation');
  } else {
    inferences.push('The system has limited architectural separation');
  }

  if (hasGenerator || (files && files.some(f => /export/i.test(f)))) {
    inferences.push('The system transforms processed data into structured outputs');
  }

  const hasConfig = files && files.some(f => /(config|settings)/i.test(f));
  if (hasConfig) {
    inferences.push('Part of the system behavior is driven by configuration files');
  }

  // --- HYPOTHESES ---
  const hasContext = files && files.some(f => /context/i.test(f));
  const hasAnalysis = files && files.some(f => /(analyze|diagnostic|signal)/i.test(f));

  if (hasContext && hasAnalysis) {
    hypotheses.push('The system may be designed to help external tools or AI understand codebases');
  }

  return { 
    summary, 
    strengths, 
    risks, 
    opportunities, 
    confidence: signals.confidence, 
    facts,
    inferences,
    hypotheses,
    systemType: system 
  };
}

export function buildSystemTypeSection(system) {
  if (!system) return '';

  return [
    '## System Type',
    '',
    `${system.description}`,
    '',
    system.types.length > 1
      ? `Types detected: ${system.types.join(', ')}`
      : ''
  ].filter(Boolean).join('\n');
}

export function buildSystemSection({ facts, inferences, hypotheses }) {
  if (!facts?.length && !inferences?.length && !hypotheses?.length) return '';

  const sections = [];

  sections.push('## How the system works');
  sections.push('');

  if (facts && facts.length > 0) {
    sections.push('### Facts');
    sections.push(...facts.map(f => `- ${f}`));
    sections.push('');
  }

  if (inferences && inferences.length > 0) {
    sections.push('### Inferences');
    sections.push(...inferences.map(i => `- ${i}`));
    sections.push('');
  }

  if (hypotheses && hypotheses.length > 0) {
    sections.push('### Hypotheses');
    sections.push(...hypotheses.map(h => `- ${h}`));
    sections.push('');
  }

  return sections.join('\n');
}
