const POSITIVE_WEIGHTS = {
  Modularity: 2,
  'Type Safety': 1,
  Testing: 1
};

function applyPenalties(diagnostics, signals) {
  let penalty = 0;
  const isSmallProject = signals.totalFiles < 20;
  const penaltyMultiplier = isSmallProject ? 0.5 : 1.0;

  for (const d of diagnostics) {
    if (d.impact === 'negative' && d.name !== 'Modularity') {
      if (d.level === 'low') penalty += 0.5 * penaltyMultiplier;
      else if (d.level === 'medium') penalty += 1.5 * penaltyMultiplier;
      else if (d.level === 'high') penalty += 3.0 * penaltyMultiplier;
    }
  }
  return penalty;
}

export function computeScore(diagnostics, signals) {
  let score = 5; // Base score

  for (const d of diagnostics) {
    if (d.impact === 'positive' && POSITIVE_WEIGHTS[d.name] && d.name !== 'Modularity') {
      score += POSITIVE_WEIGHTS[d.name];
    }
  }

  // Grace score for small projects that lack tests
  if (signals.totalFiles < 20 && !signals.hasTests) {
    score += POSITIVE_WEIGHTS['Testing'] * 0.5;
  }

  score -= applyPenalties(diagnostics, signals);

  const modDiagnostic = diagnostics.find(d => d.name === 'Modularity');
  const level = modDiagnostic?.architecture?.level ?? 0;
  const architectureScoreMap = {
    0: -2.0,
    1: -1.0,
    2: +0.5,
    3: +1.5
  };
  score += architectureScoreMap[level] || 0;

  // Soft ceiling and perfect score guard
  score = Math.max(0, Math.min(10, score));

  if (score >= 9) {
    const hasHighSeverity = diagnostics.some(d => d.impact === 'negative' && d.level === 'high');
    const isCouplingHigh = diagnostics.find(d => d.name === 'Coupling' && d.level === 'high');
    const hugeFilesRatio = signals.totalFiles > 0 ? signals.hugeFiles / signals.totalFiles : 0;
    const isTypeSafetyHigh = diagnostics.find(d => d.name === 'Type Safety' && d.level === 'high');

    const failsStrictCriteria = 
      hasHighSeverity || 
      signals.circularDeps > 0 || 
      isCouplingHigh || 
      hugeFilesRatio >= 0.05 || 
      !isTypeSafetyHigh;

    if (failsStrictCriteria) {
      score = Math.min(score, 8.5);
    }
  }

  return Math.round(score * 10) / 10;
}
