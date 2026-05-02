import { describe, it, expect, vi } from 'vitest';
import { scanFiles } from '../src/scanner.js';
import fg from 'fast-glob';

vi.mock('fast-glob', () => ({
  default: vi.fn()
}));

describe('scanner', () => {
  it('should call fast-glob with correct options and sort the result', async () => {
    vi.mocked(fg).mockResolvedValue(['b.js', 'a.js']);
    
    const include = ['*.js'];
    const ignore = ['node_modules/**'];
    
    const result = await scanFiles(include, ignore);
    
    expect(fg).toHaveBeenCalledWith(include, {
      ignore,
      dot: true,
      absolute: false
    });
    
    // Should sort alphabetically
    expect(result).toEqual(['a.js', 'b.js']);
  });
});
