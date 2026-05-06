export function detectSystemType(files) {
  const hasBin = files.some(f => /^bin\//.test(f));
  // Notice we can't easily check file contents for commander/program.command, so we will keep it simple based on filepath or just assume hasBin is true
  // The user prompt said: `const hasCLICommands = files.some(f => /(commander|program\\.command)/i.test(f));`
  // Actually the prompt implies it checks the file path/names, maybe it's just checking file strings.
  const hasCLICommands = files.some(f => /(commander|program\.command)/i.test(f));
  
  const signals = {
    cli: hasBin || hasCLICommands,
    frontend: files.some(f => /(app\/|pages\/|components\/|\.tsx$|\.jsx$)/i.test(f)),
    backend: files.some(f => /(api\/|server\/|controller|route\.ts)/i.test(f)),
    engine: files.some(f => /(engine|core|pipeline|processor|orchestrator)/i.test(f)),
    analyzer: files.some(f => /(analyzer|analysis|ast|parser)/i.test(f)),
    generator: files.some(f => /(generator|renderer|diagram|output)/i.test(f)),
    library: files.some(f => /index\.ts$/.test(f)),
    contextTool: files.some(f => /(ctxrun|context|aggregator|scanner)/i.test(f))
  };

  const hasRealEngine = files.some(f => /(engine\/|orchestrator|pipeline|runtime)/i.test(f));
  const hasServices = files.some(f => /(services\/)/i.test(f));

  if (hasServices && !hasRealEngine) {
    signals.engine = false;
  }

  if (signals.frontend && !signals.cli && !signals.engine && !signals.backend) {
    return {
      types: ['frontend'],
      primary: 'frontend-app',
      description: 'Frontend application'
    };
  }

  const types = [];

  if (signals.cli) types.push('cli');
  if (signals.frontend) types.push('frontend');
  if (signals.backend) types.push('backend');
  if (signals.engine) types.push('engine');
  if (signals.analyzer) types.push('analyzer');
  if (signals.generator) types.push('generator');
  if (signals.contextTool && signals.cli) {
    types.push('analysis-tool');
  }
  if (signals.library && types.length === 0) types.push('library');

  if (types.length === 0) types.push('unknown');

  // --- PRIMARY TYPE RESOLUTION
  let primary = 'unknown';

  if (types.includes('engine') && (types.includes('cli') || types.includes('frontend'))) {
    primary = 'platform';
  } else if (types.includes('engine') && types.includes('cli')) {
    primary = 'platform';
  } else if (types.includes('cli') && (types.includes('analyzer') || types.includes('generator') || types.includes('analysis-tool'))) {
    primary = 'cli-tool';
  } else if (types.includes('frontend') && types.includes('backend')) {
    primary = 'fullstack-app';
  } else if (types.includes('frontend')) {
    primary = 'frontend-app';
  } else if (types.includes('backend')) {
    primary = 'backend-service';
  } else if (types.includes('engine')) {
    primary = 'processing-engine';
  } else if (types.includes('cli')) {
    primary = 'cli-tool';
  } else if (types.includes('library')) {
    primary = 'library';
  }

  // --- HUMAN DESCRIPTION
  const descriptions = {
    'platform': 'Hybrid platform (engine + CLI + UI)',
    'cli-tool': 'CLI-based analysis or processing tool',
    'frontend-app': 'Frontend application',
    'backend-service': 'Backend service or API',
    'fullstack-app': 'Fullstack application',
    'processing-engine': 'Processing or transformation engine',
    'library': 'Reusable library or SDK',
    'unknown': 'Unknown system type'
  };

  return {
    types,
    primary,
    description: descriptions[primary] || descriptions['unknown']
  };
}
