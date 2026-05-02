import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getMetadata, formatMetadata } from '../src/utils.js';
import { readFileSync } from 'fs';

vi.mock('fs', () => ({
  readFileSync: vi.fn(),
}));

describe('utils', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getMetadata', () => {
    it('should return default metadata if package.json is missing or invalid', () => {
      vi.mocked(readFileSync).mockImplementation(() => {
        throw new Error('File not found');
      });

      const meta = getMetadata();
      expect(meta.version).toBe('0.0.0');
      expect(meta.stack).toBe('unknown');
      expect(meta.name).toBe('unknown');
      expect(meta.date).toBeDefined();
    });

    it('should parse package.json and extract metadata', () => {
      const mockPkg = {
        name: 'test-project',
        version: '1.2.3',
        dependencies: { react: '^18.0.0', next: '^14.0.0' }
      };
      
      vi.mocked(readFileSync).mockReturnValue(JSON.stringify(mockPkg));

      const meta = getMetadata();
      expect(meta.version).toBe('1.2.3');
      expect(meta.name).toBe('test-project');
      expect(meta.stack).toBe('react, next');
    });
  });

  describe('formatMetadata', () => {
    it('should format metadata into markdown block', () => {
      const meta = {
        name: 'my-app',
        version: '2.0.0',
        stack: 'node, express',
        date: '2026-05-02T10:00:00.000Z'
      };

      const result = formatMetadata(meta);
      expect(result).toContain('Project: my-app');
      expect(result).toContain('Version: 2.0.0');
      expect(result).toContain('Stack: node, express');
      expect(result).toContain('Date: 2026-05-02T10:00:00.000Z');
      expect(result).toContain('-->');
      expect(result).toContain('<!--');
    });
  });
});
