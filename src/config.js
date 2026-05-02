import { cosmiconfig } from 'cosmiconfig';

const DEFAULT_CONFIG = {
  include: [
    '*.md',
    'package.json',
    '.self-contextrc',
    'src/types/**/*.ts',
    'docs/adr/**/*.md',
    'src/**/hooks/**/*.ts',
    'src/**/components/**/*.tsx'
  ],
  ignore: [
    'node_modules/**',
    '.git/**',
    'dist/**',
    'CONTEXT.md'
  ]
};

export async function loadConfig() {
  const explorer = cosmiconfig('self-context');
  const result = await explorer.search();
  
  if (!result) {
    return DEFAULT_CONFIG;
  }

  return {
    include: [...new Set([...DEFAULT_CONFIG.include, ...(result.config.include || [])])],
    ignore: [...new Set([...DEFAULT_CONFIG.ignore, ...(result.config.ignore || [])])],
    ...(result.config.meta ? { meta: result.config.meta } : {})
  };
}
