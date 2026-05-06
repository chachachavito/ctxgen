export function analyzeCoupling(signals) {
  const internalImports = signals.imports.filter(i => i.to.startsWith('.') || i.to.startsWith('@/'));
  const ratio = signals.totalFiles > 0 ? internalImports.length / signals.totalFiles : 0;
  
  let level = 'low';
  let impact = 'positive';
  let message = 'Low cross-module coupling detected.';

  if (ratio > 5) {
    level = 'high';
    impact = 'negative';
    message = 'High cross-module coupling. Potential spaghetti architecture.';
  } else if (ratio > 2) {
    level = 'medium';
    impact = 'neutral';
    message = 'Moderate coupling between modules.';
  } else if (signals.totalFiles < 10) {
    level = 'low';
    impact = 'negative';
    message = 'Very few files. Low confidence in coupling metric.';
  }

  return { name: 'Coupling', level, impact, message };
}

export function analyzeComplexity(signals) {
  const hugeRatio = signals.totalFiles > 0 ? signals.hugeFiles / signals.totalFiles : 0;
  
  let level = 'low';
  let impact = 'positive';
  let message = 'File sizes are well-balanced.';

  if (hugeRatio > 0.1) {
    level = 'high';
    impact = 'negative';
    message = 'Significant number of huge files (>500 lines). High cognitive load.';
  } else if (signals.avgFileSize > 200) {
    level = 'medium';
    impact = 'neutral';
    message = 'Average file size is slightly high.';
  }

  return { name: 'Complexity', level, impact, message };
}

export function analyzeModularity(signals) {
  const arch = signals.architecture;
  let architectureLevel = 0;
  let architectureLabel = '';

  if (arch.isFlat) {
    if (signals.hasBin && signals.hasSrc) {
      architectureLevel = 1;
      architectureLabel = 'CLI Tool Structure';
    } else {
      architectureLevel = 0;
      architectureLabel = 'Flat structure';
    }
  } else if (arch.realDomainCount < 2) {
    architectureLevel = 1;
    architectureLabel = 'Technical grouping';
  } else if (!arch.hasLayeringInsideDomains) {
    architectureLevel = 2;
    architectureLabel = 'Feature-based';
  } else {
    architectureLevel = 3;
    architectureLabel = 'Layered feature architecture';
  }

  let level = 'low';
  let impact = 'negative';
  let message = '';

  if (architectureLevel === 0) {
    message = 'Flat structure — no meaningful separation detected';
  } else if (architectureLevel === 1) {
    if (architectureLabel === 'CLI Tool Structure') {
      level = 'medium';
      impact = 'positive';
      message = 'Standard CLI tool structure detected (bin/ + src/)';
    } else {
      message = 'Only technical grouping — missing domain boundaries';
    }
  } else if (architectureLevel === 2) {
    level = 'medium';
    impact = 'positive';
    message = 'Feature-based architecture detected. Domains lack internal layering.';
  } else if (architectureLevel === 3) {
    level = 'high';
    impact = 'positive';
    message = 'Clear domain architecture with internal layering.';
  }

  if (architectureLevel <= 1) {
    arch.realDomains = [];
  }

  return {
    name: 'Modularity',
    level,
    impact,
    message,
    architecture: {
      level: architectureLevel,
      label: architectureLabel,
      domains: arch.realDomains
    }
  };
}

export function analyzeTypeSafety(signals) {
  let level = 'low';
  let impact = 'negative';
  let message = 'Low type definition usage.';

  if (signals.typeStyle === 'typescript' || signals.typeStyle === 'runtime-validation' || signals.typeStyle === 'php-typed') {
    level = 'high';
    impact = 'positive';
    message = 'Strong type safety and validation patterns detected.';
  } else if (signals.typeStyle === 'jsdoc') {
    level = 'medium';
    impact = 'neutral';
    message = 'Basic JSDoc or loose type definitions present.';
  } else if (signals.totalFiles < 10) {
    level = 'low';
    impact = 'negative';
    message = 'Not enough files to confirm type safety.';
  }

  return { name: 'Type Safety', level, impact, message };
}

export function analyzeTests(signals) {
  return {
    name: 'Testing',
    level: signals.hasTests ? 'high' : 'low',
    impact: signals.hasTests ? 'positive' : 'negative',
    message: signals.hasTests ? 'Test files detected.' : 'No test files detected.'
  };
}

export function runDiagnostics(signals) {
  return [
    analyzeCoupling(signals),
    analyzeComplexity(signals),
    analyzeModularity(signals),
    analyzeTypeSafety(signals),
    analyzeTests(signals)
  ];
}
