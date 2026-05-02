import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getProjectInsights } from '../src/insights.js';
import * as fsPromises from 'fs/promises';
import * as childProcess from 'child_process';
import fg from 'fast-glob';

vi.mock('fs/promises', () => ({
  readFile: vi.fn(),
  stat: vi.fn(),
}));

vi.mock('child_process', () => ({
  execSync: vi.fn(),
}));

vi.mock('fast-glob', () => ({
  default: vi.fn(),
}));

describe('insights', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('should calculate a minimum score (0) for a completely empty project', async () => {
    // Mock everything to return empty/null values
    vi.mocked(fsPromises.readFile).mockRejectedValue(new Error('File not found'));
    vi.mocked(childProcess.execSync).mockImplementation(() => { throw new Error('Command failed'); });
    vi.mocked(fg).mockResolvedValue([]);

    const result = await getProjectInsights('/test/path');
    
    expect(result.score).toBe(0);
    expect(result.label).toBe('🔴 At Risk');
    expect(result.insights).toContain('0/10');
  });

  it('should add points for recent commits', async () => {
    vi.mocked(fsPromises.readFile).mockRejectedValue(new Error('File not found'));
    vi.mocked(fg).mockResolvedValue([]);
    
    vi.mocked(childProcess.execSync).mockImplementation((cmd) => {
      if (cmd.includes('git log -1 --format=%ci')) return new Date().toISOString(); // Now, should give +3
      throw new Error('Command failed');
    });

    const result = await getProjectInsights('/test/path');
    expect(result.score).toBe(3);
  });

  it('should subtract points for excessive TODOs', async () => {
    vi.mocked(fsPromises.readFile).mockRejectedValue(new Error('File not found'));
    vi.mocked(fg).mockResolvedValue([]);
    
    vi.mocked(childProcess.execSync).mockImplementation((cmd) => {
      if (cmd.includes('grep -rEI')) return '600'; // 600 TODOs -> -2 points
      throw new Error('Command failed');
    });

    const result = await getProjectInsights('/test/path');
    expect(result.score).toBe(0); // Clamped to 0
    expect(result.insights).toContain('| Open TODOs | 600 |');
  });

  it('should add points for presence of tests, CI, and clean git status', async () => {
    vi.mocked(fsPromises.readFile).mockResolvedValue('long readme '.repeat(50)); // +1 point for README length > 300
    
    vi.mocked(childProcess.execSync).mockImplementation((cmd) => {
      if (cmd.includes('git status --short')) return ''; // Clean git status -> +1 point
      throw new Error('Command failed');
    });

    vi.mocked(fg).mockImplementation(async (patterns) => {
      if (patterns.includes('.github/workflows/*')) return ['ci.yml']; // +1 point
      if (patterns.includes('**/test/**')) return ['test.js', 'test2.js']; // +2 points
      return [];
    });

    const result = await getProjectInsights('/test/path');
    // README (+1) + Git Clean (+1) + CI (+1) + Tests (+2) = 5
    expect(result.score).toBe(5);
    expect(result.label).toBe('🟡 Needs Attention');
  });

  it('should reach 10/10 with a healthy project', async () => {
    vi.mocked(fsPromises.readFile).mockImplementation(async (path) => {
      if (path.includes('.self-contextrc')) return JSON.stringify({ meta: { status: 'active' } }); // +1 point
      if (path.includes('README.md')) return 'long readme '.repeat(50); // +1 point
      throw new Error('File not found');
    });

    vi.mocked(fsPromises.stat).mockResolvedValue({
      mtime: new Date() // Fresh lockfile -> +1 point
    });

    vi.mocked(childProcess.execSync).mockImplementation((cmd) => {
      if (cmd.includes('git log -1 --format=%ci')) return new Date().toISOString(); // +3 points
      if (cmd.includes('git status --short')) return ''; // +1 point
      throw new Error('Command failed');
    });

    vi.mocked(fg).mockImplementation(async (patterns) => {
      if (patterns.includes('.github/workflows/*')) return ['ci.yml']; // +1 point
      if (patterns.includes('**/test/**')) return ['test.js']; // +2 points
      if (patterns.includes('package-lock.json')) return ['package-lock.json']; // Leads to stat call above
      return [];
    });

    const result = await getProjectInsights('/test/path');
    // Meta(1) + Readme(1) + GitDate(3) + GitClean(1) + CI(1) + Tests(2) + Lockfile(1) = 10
    expect(result.score).toBe(10);
    expect(result.label).toBe('🟢 Healthy');
  });
});
