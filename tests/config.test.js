import { describe, it, expect, vi, beforeEach } from 'vitest';
import { loadConfig } from '../src/config.js';
import { cosmiconfig } from 'cosmiconfig';

vi.mock('cosmiconfig', () => ({
  cosmiconfig: vi.fn()
}));

describe('config', () => {
  const mockSearch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(cosmiconfig).mockReturnValue({
      search: mockSearch
    });
  });

  it('should return default config if no rc file found', async () => {
    mockSearch.mockResolvedValue(null);
    
    const config = await loadConfig();
    expect(config.include).toContain('package.json');
    expect(config.include).toContain('.ctxrunrc');
    expect(config.ignore).toContain('node_modules/**');
    expect(config.meta).toBeUndefined();
  });

  it('should merge user config with default config', async () => {
    mockSearch.mockResolvedValue({
      config: {
        include: ['custom/*.md'],
        ignore: ['dist2/**'],
        meta: { status: 'wip' }
      }
    });

    const config = await loadConfig();
    expect(config.include).toContain('package.json'); // Default
    expect(config.include).toContain('custom/*.md'); // Custom
    expect(config.ignore).toContain('dist2/**');
    expect(config.meta).toEqual({ status: 'wip' });
  });

  it('should handle undefined include/ignore arrays in user config', async () => {
    mockSearch.mockResolvedValue({
      config: {
        meta: { status: 'wip' }
      }
    });

    const config = await loadConfig();
    expect(config.include).toContain('package.json');
    expect(config.ignore).toContain('node_modules/**');
    expect(config.meta).toEqual({ status: 'wip' });
  });
});
