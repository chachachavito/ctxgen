import { describe, it, expect, vi, beforeEach } from 'vitest';
import { aggregateFiles } from '../src/aggregator.js';
import * as fsPromises from 'fs/promises';

vi.mock('fs/promises', () => ({
  readFile: vi.fn(),
}));

describe('aggregator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should aggregate files and map languages correctly', async () => {
    vi.mocked(fsPromises.readFile).mockImplementation(async (file) => {
      if (file === 'test.js') return 'console.log("hello");';
      if (file === 'doc.md') return '# Title\n\nSome text';
      throw new Error('Not found');
    });

    const files = ['test.js', 'doc.md'];
    const result = await aggregateFiles(files);
    
    expect(result).toContain('## File: test.js');
    expect(result).toContain('```javascript\nconsole.log("hello");\n```');
    
    expect(result).toContain('## File: doc.md');
    expect(result).toContain('```markdown\n# Title\n\nSome text\n```');
  });

  it('should remove mermaid styling bloat from markdown files', async () => {
    vi.mocked(fsPromises.readFile).mockResolvedValue('# Title\n\nstyle myNode fill:#f9f\nclassDef default fill:#f9f\nlinkStyle 0 stroke:#333\n\nReal content');
    
    const result = await aggregateFiles(['diagram.md']);
    
    expect(result).not.toContain('style myNode');
    expect(result).not.toContain('classDef default');
    expect(result).not.toContain('linkStyle 0');
    expect(result).toContain('Real content');
  });

  it('should handle read errors gracefully', async () => {
    vi.mocked(fsPromises.readFile).mockRejectedValue(new Error('Permission denied'));
    
    const result = await aggregateFiles(['secret.txt']);
    
    expect(result).toContain('## File: secret.txt');
    expect(result).toContain('Error reading file: Permission denied');
  });
});
