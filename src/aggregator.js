import { readFile } from 'fs/promises';
import { extname } from 'path';

const LANG_MAP = {
  '.js': 'javascript',
  '.json': 'json',
  '.md': 'markdown',
  '.ts': 'typescript',
  '.tsx': 'tsx',
  '.jsx': 'jsx',
  '.yml': 'yaml',
  '.yaml': 'yaml',
  '.css': 'css',
  '.html': 'html'
};

const DENSITY = {
  compact: { cap_lines: 100, min_group_size: 3, json_cap: 30 },
  normal: { cap_lines: 300, min_group_size: 5, json_cap: 50 },
  verbose: { cap_lines: 500, min_group_size: 8, json_cap: 80 }
};

export function generateTree(files) {
  let tree = '## Project Structure\n\n```\n.\n';
  
  const root = {};
  for (const file of files) {
    const parts = file.split('/');
    if (parts.length > 5) {
      parts.splice(4, parts.length - 5, '...');
    }
    
    let current = root;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!current[part]) {
        current[part] = i === parts.length - 1 ? null : {};
      }
      current = current[part];
    }
  }

  function printTree(node, prefix = '') {
    const keys = Object.keys(node);
    for (let i = 0; i < keys.length; i++) {
      const isLast = i === keys.length - 1;
      const key = keys[i];
      const childPrefix = isLast ? '└── ' : '├── ';
      tree += `${prefix}${childPrefix}${key}\n`;
      if (node[key] !== null) {
        printTree(node[key], prefix + (isLast ? '    ' : '│   '));
      }
    }
  }

  printTree(root);
  tree += '```\n\n---\n\n';
  return tree;
}

function classifyFile(filepath) {
  if (/(types\.ts|\.types\.ts|\.d\.ts|schemas\/.*\.ts|\.schema\.ts)$/.test(filepath)) {
    return { strategy: 'full', maxLines: null, label: 'Types / Schema' };
  }
  if (/(README\.md|docs\/architecture\/.*\.md)$/.test(filepath)) {
    return { strategy: 'full', maxLines: null, label: 'Architecture Docs' };
  }
  if (/(\.test\.|\.spec\.)(ts|tsx|js|jsx)$/.test(filepath)) {
    return { strategy: 'test-outline', maxLines: null, label: 'Tests' };
  }
  if (/\.stories\.(tsx|jsx|ts|js)$/.test(filepath)) {
    return { strategy: 'capped', maxLines: 50, label: 'Storybook Component' };
  }
  if (/(tokens|theme|colors|spacing|typography)\.(ts|js|json)$/i.test(filepath)) {
    return { strategy: 'capped', maxLines: 50, label: 'Design Tokens' };
  }
  if (/\.(tsx|jsx)$/.test(filepath)) {
    return { strategy: 'capped', maxLines: 150, label: 'UI Component' };
  }
  if (/(lib\/.*\.ts|src\/.*\.ts|bin\/.*\.js|src\/.*\.js)$/.test(filepath)) {
    return { strategy: 'capped', maxLines: 300, label: 'Core Logic' };
  }
  if (/\.json$/.test(filepath)) {
    return { strategy: 'capped', maxLines: 50, label: 'Config' };
  }
  if (/\.md$/.test(filepath)) {
    return { strategy: 'capped', maxLines: 50, label: 'Docs' };
  }
  if (/\.(ts|js)$/.test(filepath)) {
    return { strategy: 'capped', maxLines: 200, label: 'Source' };
  }
  
  return { strategy: 'capped', maxLines: 200, label: 'Source' };
}

function extractTestOutline(content) {
  const lines = content.split('\n');
  let outline = '';
  
  for (const line of lines) {
    const descMatch = line.match(/^\s*describe\(['"`](.+?)['"`]/);
    if (descMatch) outline += `describe: '${descMatch[1]}'\n`;
    
    const itMatch = line.match(/^\s*(it|test)\(['"`](.+?)['"`]/);
    if (itMatch) outline += `  ${itMatch[1]}: '${itMatch[2]}'\n`;
  }
  
  return outline || '// No tests parsed';
}

function extractSignatures(content) {
  const lines = content.split('\n');
  let signatures = [];
  
  for (const line of lines) {
    if (/^export\s+(function|const|class|interface|type)\s+/.test(line.trim())) {
      signatures.push(line.trim());
    }
  }
  
  return signatures.join('\n') || '// No signatures parsed';
}

const PATTERNS = [
  {
    regex: /^clients\/([^/]+)\/campaigns\/([^/]+)\/([^/]+)\.tsx$/,
    makeLabel: () => 'Campaign Component',
    makePattern: () => 'clients/{client}/campaigns/{campaign}/*.tsx'
  },
  {
    regex: /^clients\/([^/]+)\/campaigns\/([^/]+)\/([^/]+)$/,
    makeLabel: () => 'Campaign Files',
    makePattern: () => 'clients/{client}/campaigns/{campaign}/*'
  },
  {
    regex: /^(.*\/)?app\/api\/(.*)\.ts$/,
    makeLabel: () => 'API Route',
    makePattern: () => 'app/api/**/*.ts'
  },
  {
    regex: /^(.*\/)?app\/\(dashboard\)\/(.*)\.tsx$/,
    makeLabel: () => 'Dashboard Page',
    makePattern: () => 'app/(dashboard)/**/*.tsx'
  },
  {
    regex: /^(.*\/)?([^/]+)\.test\.ts$/,
    makeLabel: () => 'Test File',
    makePattern: () => '**/*.test.ts'
  },
  {
    regex: /^(.*\/)?([^/]+)\.test\.tsx$/,
    makeLabel: () => 'Test File',
    makePattern: () => '**/*.test.tsx'
  },
  {
    regex: /^(.*\/)?([^/]+)\.stories\.(tsx|jsx|ts|js)$/,
    makeLabel: () => 'Storybook Component',
    makePattern: () => '**/*.stories.*'
  }
];

export function detectPatternGroups(files, options = { min_group_size: 5 }) {
  if (files.length < 20) {
    return { groups: [], ungrouped: files };
  }

  const groupsMap = new Map();
  const ungrouped = [];

  for (const file of files) {
    let matched = false;
    for (const p of PATTERNS) {
      const match = file.match(p.regex);
      if (match) {
        const patternStr = p.makePattern(match);
        if (!groupsMap.has(patternStr)) {
          groupsMap.set(patternStr, {
            pattern: patternStr,
            label: p.makeLabel(match),
            files: [],
            representative: file
          });
        }
        groupsMap.get(patternStr).files.push(file);
        matched = true;
        break;
      }
    }
    
    if (!matched) {
      const parts = file.split('/');
      if (parts.length > 2) {
        const filename = parts.pop();
        const ext = filename.split('.').pop();
        if (ext && ext !== filename) {
          const dir = parts.join('/');
          const dynPattern = `${dir}/{file}.${ext}`;
          
          if (!groupsMap.has(dynPattern)) {
             groupsMap.set(dynPattern, {
               pattern: dynPattern,
               label: `${ext.toUpperCase()} File in ${dir}`,
               files: [],
               representative: file,
               isDynamic: true
             });
          }
          groupsMap.get(dynPattern).files.push(file);
          matched = true;
        }
      }
    }
    
    if (!matched) {
      ungrouped.push(file);
    }
  }

  const groups = [];
  for (const [pattern, group] of groupsMap.entries()) {
    if (group.isDynamic) {
      if (group.files.length >= options.min_group_size) {
        groups.push(group);
      } else {
        ungrouped.push(...group.files);
      }
    } else {
      if (group.files.length > 1) {
        groups.push(group);
      } else {
        ungrouped.push(...group.files);
      }
    }
  }

  return { groups, ungrouped };
}

async function processFileContent(file, options) {
  let data = await readFile(file, 'utf8');
      
  const byteSize = Buffer.byteLength(data, 'utf8');
  if (byteSize > 100_000) {
    return { data: `// Skipped · ${Math.round(byteSize / 1024)}kb — file too large for context`, originalLines: 0, wasTruncated: true, wasHardCapped: true, ext: extname(file) };
  }
  
  const ext = extname(file);
  let lines = data.split('\n');
  const lineCount = lines.length;
  let originalLines = lineCount;
  let wasHardCapped = false;
  
  if (ext === '.json' && lineCount > options.json_cap) {
    data = lines.slice(0, options.json_cap).join('\n') + `\n// ... truncated JSON (${lineCount} total lines)`;
    lines = data.split('\n');
    originalLines = lineCount;
    wasHardCapped = true;
  } else if (lineCount > options.cap_lines) {
    data = lines.slice(0, options.cap_lines).join('\n') + `\n// ... HARD CAP exceeded (${lineCount} total lines)`;
    lines = data.split('\n');
    originalLines = lineCount;
    wasHardCapped = true;
  }
  
  let { strategy, maxLines, label } = classifyFile(file);
  
  if (options.summary && ext !== '.json') {
    strategy = 'signatures';
    label = 'Summary Signatures';
  }

  let wasTruncated = false;

  if (strategy === 'test-outline') {
    data = extractTestOutline(data);
    wasTruncated = true;
  } else if (strategy === 'signatures') {
    data = extractSignatures(data);
    wasTruncated = true;
  } else if (!wasHardCapped && strategy === 'capped' && maxLines && originalLines > maxLines) {
    data = lines.slice(0, maxLines).join('\n');
    wasTruncated = true;
    
    const remaining = originalLines - maxLines;
    if (ext === '.json') {
      data += `\n\n// ... truncated JSON — ${remaining} more lines.`;
    } else if (ext === '.md') {
      data += `\n\n<!-- ... truncated — ${remaining} more lines -->`;
    } else {
      data += `\n\n// ... truncated — ${remaining} more lines. See full file in repo.`;
    }
  } else if (ext === '.md' && strategy === 'full' && !wasHardCapped) {
    data = data.replace(/^[ \t]*(style|classDef|linkStyle)\s+.*$/gm, '').replace(/\n{3,}/g, '\n\n');
  }

  return { data, originalLines, wasTruncated, wasHardCapped, label, maxLines, ext };
}

export async function aggregateFiles(files, options = {}) {
  const density = files.length > 400 ? 'compact' : files.length > 100 ? 'normal' : 'verbose';
  const densityOpts = DENSITY[density];
  
  options = { ...options, ...densityOpts };

  let content = generateTree(files);
  const { groups, ungrouped } = detectPatternGroups(files, options);
  
  let groupCount = groups.length;
  let groupedFilesCount = 0;

  for (const group of groups) {
    groupedFilesCount += group.files.length;
    try {
      const { data, ext } = await processFileContent(group.representative, options);
      const lang = LANG_MAP[ext] || '';
      
      content += `## Pattern: ${group.pattern}\n\`${group.label}\` · ${group.files.length} files — showing 1 representative\n\n`;
      content += `**Files in this group:**\n`;
      const shownFiles = group.files.slice(0, 10);
      for (const f of shownFiles) {
        content += `- ${f}\n`;
      }
      if (group.files.length > 10) {
        content += `- ... (${group.files.length - 10} more)\n`;
      }
      content += `\n**Representative sample (${group.representative}):**\n\`\`\`${lang}\n${data}\n\`\`\`\n\n---\n\n`;
    } catch (error) {
      content += `## Pattern: ${group.pattern}\nError reading representative file: ${error.message}\n\n---\n\n`;
    }
  }

  for (const file of ungrouped) {
    try {
      const { data, originalLines, wasTruncated, wasHardCapped, label, maxLines, ext } = await processFileContent(file, options);
      const lang = LANG_MAP[ext] || '';
      content += `## File: ${file}\n\`${label}\` · ${originalLines} lines${wasTruncated || wasHardCapped ? ` (capped at ${maxLines || options.cap_lines || 'extracted'})` : ''}\n\n`;
      content += `\`\`\`${lang}\n${data}\n\`\`\`\n\n`;
      content += `---\n\n`;
    } catch (error) {
      content += `## File: ${file}\n\nError reading file: ${error.message}\n\n---\n\n`;
    }
  }

  return { content, groupCount, groupedFilesCount };
}
