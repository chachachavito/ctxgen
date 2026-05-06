import { readFile, stat } from 'fs/promises';
import { join } from 'path';

export async function extractSignals(files, root) {
  const signals = {
    totalFiles: files.length,
    fileSizes: [],
    largeFiles: 0,
    hugeFiles: 0,
    imports: [],
    keywords: new Set(),
    typeUsage: { interfaces: 0, types: 0, zod: 0, jsdoc: 0, phpTypeHints: 0, phpDocblocks: 0, phpInterfaces: 0 },
    hasTests: false,
    extCount: {},
    confidence: 1.0,
    circularDeps: 0,
    typeStyle: 'none',
    hasBin: false,
    hasSrc: false,
    hasLib: false,
    hasIndex: false,
    hasWorkspaces: false,
    hasFeatureFolders: false,
    domainFolders: []
  };

  try {
    const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
    if (pkg.workspaces) signals.hasWorkspaces = true;
  } catch (e) {}

  signals.hasBin = files.some(f => f.startsWith('bin/'));
  signals.hasSrc = files.some(f => f.startsWith('src/'));
  signals.hasLib = files.some(f => f.startsWith('lib/'));
  signals.hasIndex = files.some(f => f === 'index.js' || f === 'index.ts' || f === 'src/index.js' || f === 'src/index.ts');

  const normalize = (p) => p.replace(/\\/g, '/');
  const cleaned = files.map(normalize);
  const stripPrefixes = (p) => p.replace(/^(src|app|lib)\//, '');
  const roots = {};
  cleaned.forEach(f => {
    const path = stripPrefixes(f);
    const segments = path.split('/');
    if (segments.length < 2) return;
    const root = segments[0];
    if (!roots[root]) roots[root] = [];
    roots[root].push(f);
  });

  const typeMatchers = {
    component: /(component|view|ui|screen|\.tsx$|\.jsx$)/i,
    hook: /(hook|use[A-Z])/i,
    service: /(service|api|client|gateway)/i,
    model: /(model|schema|type|interface)/i,
    state: /(store|state|reducer|context)/i,
    util: /(util|helper|lib)/i
  };

  const detectTypes = (rootFiles) => {
    const types = new Set();
    rootFiles.forEach(f => {
      Object.entries(typeMatchers).forEach(([type, regex]) => {
        if (regex.test(f)) types.add(type);
      });
    });
    return types;
  };

  const domainAnalysis = Object.entries(roots).map(([root, rootFiles]) => {
    const types = detectTypes(rootFiles);
    return {
      root,
      fileCount: rootFiles.length,
      types: Array.from(types),
      typeCount: types.size
    };
  });

  const realDomains = domainAnalysis.filter(d => d.fileCount >= 5 && d.typeCount >= 2);

  const depths = cleaned.map(f => f.split('/').length);
  const avgDepth = depths.length > 0 ? depths.reduce((a,b)=>a+b,0) / depths.length : 0;

  signals.architecture = {
    totalRoots: Object.keys(roots).length,
    domainCandidates: domainAnalysis,
    realDomains: realDomains.map(d => d.root),
    realDomainCount: realDomains.length,
    avgDepth,
    hasRealDomains: realDomains.length >= 2,
    hasLayeringInsideDomains: realDomains.some(d => d.typeCount >= 3),
    isFlat: avgDepth < 3
  };

  const PROBE_LIMIT = 500; // Limit content analysis to first 500 files for speed
  const probeFiles = files.slice(0, PROBE_LIMIT);

  for (const f of probeFiles) {
    try {
      const fullPath = join(root, f);
      const content = await readFile(fullPath, 'utf8');
      const lines = content.split('\n');
      const lineCount = lines.length;

      signals.fileSizes.push(lineCount);
      if (lineCount > 500) signals.hugeFiles++;
      else if (lineCount > 300) signals.largeFiles++;

      // Ext count
      const ext = f.split('.').pop();
      signals.extCount[ext] = (signals.extCount[ext] || 0) + 1;

      // Import scan (simple regex)
      const importMatches = content.match(/from ['"](.+?)['"]/g) || [];
      for (const match of importMatches) {
        const imp = match.match(/['"](.+?)['"]/)[1];
        if (imp.startsWith('.') || imp.startsWith('@/')) {
          signals.imports.push({ from: f, to: imp });
        }
      }

      // Keyword scan
      if (/(engine|core|service|template|campaign|handler|controller|router|middleware|repository|factory|provider|adapter|store|hook|util|helper)/i.test(content)) {
        content.match(/(engine|core|service|template|campaign|handler|controller|router|middleware|repository|factory|provider|adapter|store|hook|util|helper)/gi)?.forEach(k => signals.keywords.add(k.toLowerCase()));
      }

      // Type usage
      if (content.includes('interface ')) signals.typeUsage.interfaces++;
      if (content.includes('type ')) signals.typeUsage.types++;
      if (content.includes('@param') || content.includes('@returns') || content.includes('@typedef') || content.includes('@var') || content.includes('@throws')) signals.typeUsage.jsdoc++;
      if (content.includes('zod') || content.includes('.parse(')) signals.typeUsage.zod++;
      
      // PHP specific type patterns
      if (/(public|private|protected)\s+(int|string|bool|array|float|\?\w+)\s+\$/g.test(content)) signals.typeUsage.phpTypeHints++;
      if (/@(param|return|throws|var)\s+[\w\|]+/g.test(content)) signals.typeUsage.phpDocblocks++;
      if (/^interface\s+\w+/gm.test(content)) signals.typeUsage.phpInterfaces++;

      // Tests
      if (f.includes('.test.') || f.includes('.spec.')) signals.hasTests = true;

    } catch (e) {
      // Skip binary or unreadable files
    }
  }

  signals.avgFileSize = signals.fileSizes.length > 0 
    ? signals.fileSizes.reduce((a, b) => a + b, 0) / signals.fileSizes.length 
    : 0;

  const tsFiles = signals.extCount['ts'] || 0;
  const tsxFiles = signals.extCount['tsx'] || 0;
  const jsFiles = signals.extCount['js'] || 0;
  const jsxFiles = signals.extCount['jsx'] || 0;
  const totalTyped = tsFiles + tsxFiles;
  const totalJs = jsFiles + jsxFiles;

  const hasSignificantPHP = signals.extCount['php'] > 0 && (signals.typeUsage.phpTypeHints > 0 || signals.typeUsage.phpDocblocks > 0 || signals.typeUsage.phpInterfaces > 0);

  if (totalTyped > totalJs || hasSignificantPHP) {
    signals.typeStyle = 'typescript';
    if (hasSignificantPHP) signals.typeStyle = 'php-typed';
  } else if (signals.typeUsage.zod > 0) {
    signals.typeStyle = 'runtime-validation';
  } else if (signals.typeUsage.interfaces > 2 || signals.typeUsage.types > 2 || signals.typeUsage.jsdoc > 2 || signals.typeUsage.phpDocblocks > 2) {
    signals.typeStyle = 'jsdoc';
  } else {
    signals.typeStyle = 'none';
  }

  // Signal thresholds that affect confidence
  if (signals.totalFiles < 5) {
    signals.confidence -= 0.2;
  } else if (signals.totalFiles < 15) {
    signals.confidence -= 0.1;
  } else if (signals.totalFiles < 30) {
    signals.confidence -= 0.05;
  }

  if (!signals.hasTests) {
    signals.confidence -= 0.1;
  }
  
  if (signals.architecture.hasRealDomains) {
    signals.confidence = Math.min(1.0, signals.confidence + 0.1);
  }
  
  signals.confidence = Math.max(0.1, Math.round(signals.confidence * 100) / 100);

  return signals;
}
