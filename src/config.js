import { cosmiconfig } from 'cosmiconfig';

const DEFAULT_CONFIG = {
  include: [
    '**/*.{ts,tsx,js,jsx,json,md}'
  ],
  ignore: [
    '**/node_modules/**',
    '**/vendor/**',
    '**/bower_components/**',
    '**/.git/**',
    '**/dist/**',
    '**/build/**',
    '**/.next/**',
    '**/coverage/**',
    '**/*.log',
    '**/*.lock',
    '**/package-lock.json',
    '**/yarn.lock',
    '**/pnpm-lock.yaml',
    '**/.cursor/**',
    '**/_NOTES/**',
    '**/audit-history.json',
    '**/docs/**',
    '**/*.tsbuildinfo',
    '**/tsconfig.*.json',
    '**/data/**/*.json',
    '**/templates/**',
    'CONTEXT.md',
    'MULTI_CONTEXT.md'
  ]
};

export async function loadConfig() {
  const explorer = cosmiconfig('ctxrun');
  const result = await explorer.search();
  
  if (!result) {
    return DEFAULT_CONFIG;
  }

  return {
    include: result.config.include || DEFAULT_CONFIG.include,
    ignore: [...new Set([...DEFAULT_CONFIG.ignore, ...(result.config.ignore || [])])],
    ...(result.config.meta ? { meta: result.config.meta } : {})
  };
}
