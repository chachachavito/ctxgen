import { describe, it, expect, vi, beforeEach } from 'vitest';
import { runMulti } from '../src/multi.js';
import * as fsPromises from 'fs/promises';
import fg from 'fast-glob';
import * as insights from '../src/insights.js';

vi.mock('fs/promises', () => ({
  readdir: vi.fn(),
  readFile: vi.fn(),
  writeFile: vi.fn(),
  unlink: vi.fn(),
  stat: vi.fn()
}));

vi.mock('fast-glob', () => ({
  default: vi.fn()
}));

vi.mock('../src/insights.js', () => ({
  getProjectInsights: vi.fn(),
  runCommand: vi.fn()
}));

describe('multi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should process projects and write multi context output', async () => {
    const mockOptions = {
      dir: '/fake/root',
      depth: '2',
      summary: false,
      out: 'MULTI_TEST.md',
      lang: 'en'
    };

    // Mock readdir to return one directory
    vi.mocked(fsPromises.readdir).mockImplementation(async (path) => {
      if (path === '/fake/root') {
        return [{ name: 'proj1', isDirectory: () => true, startsWith: () => false }];
      }
      return [];
    });

    vi.mocked(fg).mockImplementation(async (pattern) => {
      if (pattern.includes('**/*.{js,ts')) return ['src/index.js'];
      return [];
    });

    vi.mocked(fsPromises.readFile).mockImplementation(async (path) => {
      if (path.includes('package.json')) return JSON.stringify({ name: 'proj1', version: '1.0.0' });
      if (path.includes('.self-contextrc')) return JSON.stringify({ meta: { status: 'active' } });
      if (path.includes('README.md')) return 'readme content';
      throw new Error('Not found');
    });

    vi.mocked(insights.runCommand).mockImplementation(() => 'mocked output');
    vi.mocked(insights.getProjectInsights).mockResolvedValue({
      insights: '| Open TODOs | 0 |',
      score: 8,
      label: '🟢 Healthy'
    });

    vi.mocked(fsPromises.writeFile).mockResolvedValue(undefined);

    await runMulti(mockOptions);

    expect(fsPromises.writeFile).toHaveBeenCalled();
    const writeCall = vi.mocked(fsPromises.writeFile).mock.calls[0];
    expect(writeCall[0]).toBe('MULTI_TEST.md');
    const content = writeCall[1];
    expect(content).toContain('Project: <a id="project-proj1"></a>proj1');
    expect(content).toContain('Project Insights');
  });

  it('should skip empty projects and return early', async () => {
    const mockOptions = { dir: '/fake/root', depth: '2', out: 'out.md' };
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    vi.mocked(fsPromises.readdir).mockResolvedValue([
      { name: 'empty_proj', isDirectory: () => true, startsWith: () => false }
    ]);
    vi.mocked(fg).mockResolvedValue([]); // No code
    vi.mocked(fsPromises.readFile).mockRejectedValue(new Error('No readme'));
    vi.mocked(insights.runCommand).mockReturnValue(null); // No git

    await runMulti(mockOptions);

    expect(fsPromises.writeFile).not.toHaveBeenCalled();
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('No valid projects found'));
    
    consoleSpy.mockRestore();
  });
});
