// --- LANGUAGE DETECTION
export function detectFromManifests(files) {
  const manifests = {
    javascript: ['package.json'],
    rust: ['Cargo.toml'],
    go: ['go.mod'],
    python: ['requirements.txt', 'pyproject.toml'],
    java: ['pom.xml', 'build.gradle'],
    php: ['composer.json'],
    ruby: ['Gemfile'],
    dotnet: ['.csproj', '.sln']
  };

  return Object.entries(manifests)
    .filter(([_, names]) => names.some(name => files.some(f => f.endsWith(name))))
    .map(([lang]) => lang);
}

export function detectFromShebang(fileContents) {
  const detected = new Set();
  fileContents.forEach(content => {
    const firstLine = content.split('\n')[0] || '';
    if (firstLine.includes('python')) detected.add('python');
    if (firstLine.includes('node')) detected.add('javascript');
    if (firstLine.includes('ruby')) detected.add('ruby');
    if (firstLine.includes('perl')) detected.add('perl');
  });
  return [...detected];
}

const AMBIGUOUS_EXTENSIONS = {
  '.pl': [
    { regex: /(use strict|use warnings|my \$|sub \w+|\bperl\b)/, lang: 'perl' },
    { regex: /(:-|\?-|functor|clause|predicate)/, lang: 'prolog' }
  ],
  '.m': [
    { regex: /(function[\s\w]+end|clc;|clf;|figure\(|xlabel|ylabel)/, lang: 'matlab' },
    { regex: /(@interface|@implementation|@property|#import)/, lang: 'objective-c' }
  ],
  '.h': [
    { regex: /(template<|std::|namespace |class \w+ \{)/, lang: 'cpp' },
    { regex: /(#include|typedef struct|void \*|int main)/, lang: 'c' }
  ],
  '.r': [
    { regex: /(library\(|data\.frame\(|ggplot\(|<-\s)/, lang: 'r' }
  ]
};

export function detectFromContent(files, fileContents) {
  const detected = new Set();
  
  files.forEach((f, index) => {
    const extMatch = f.match(/\.[^.]+$/);
    if (!extMatch) return;
    
    const ext = extMatch[0];
    const rules = AMBIGUOUS_EXTENSIONS[ext];
    
    if (rules) {
      const content = fileContents[index] || '';
      const lines = content.split('\n').slice(0, 30).join('\n');
      
      for (const rule of rules) {
        if (rule.regex.test(lines)) {
          detected.add(rule.lang);
          break;
        }
      }
    }
  });

  return [...detected];
}

export function detectFromExtension(files) {
  const map = {
    javascript: /\.(js|mjs|cjs)$/i,
    typescript: /\.(ts|tsx)$/i,
    python: /\.py$/i,
    php: /\.php$/i,
    ruby: /\.rb$/i,
    go: /\.go$/i,
    rust: /\.rs$/i
  };

  return Object.entries(map)
    .filter(([_, regex]) => files.some(f => regex.test(f)))
    .map(([name]) => name);
}

export function detectLanguages(files, fileContents) {
  const isInternal = (f) => /src\/(language|framework|interpreter|diagnostics|signals|ipo|systemType|scoring|aggregator|multi|scanner|config|utils)/i.test(f);
  const safeFiles = files.filter(f => !isInternal(f));
  const safeContents = fileContents.filter((_, i) => !isInternal(files[i]));

  const combined = [
    ...detectFromManifests(safeFiles),
    ...detectFromShebang(safeContents),
    ...detectFromContent(safeFiles, safeContents),
    ...detectFromExtension(safeFiles)
  ];

  return [...new Set(combined.length ? combined : ['unknown'])];
}

export function buildTechSection(languages, frameworks) {
  const lines = [];

  lines.push('## Tech Stack (inferred)');
  lines.push('');

  if (languages.length) {
    lines.push('### Languages');
    lines.push(...languages.map(l => `- ${l}`));
    lines.push('');
  }

  lines.push('### Frameworks');
  if (frameworks && frameworks.length > 0) {
    lines.push(...frameworks.map(f => `- ${f}`));
  } else {
    lines.push('- none');
  }
  lines.push('');

  return lines.join('\n');
}
