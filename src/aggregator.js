import { readFile } from 'fs/promises';
import { extname } from 'path';

const LANG_MAP = {
  '.js': 'javascript',
  '.json': 'json',
  '.md': 'markdown',
  '.ts': 'typescript',
  '.yml': 'yaml',
  '.yaml': 'yaml',
  '.css': 'css',
  '.html': 'html'
};

export async function aggregateFiles(files) {
  let content = '';

  for (const file of files) {
    try {
      let data = await readFile(file, 'utf8');
      const ext = extname(file);
      const lang = LANG_MAP[ext] || '';

      if (ext === '.md') {
        data = data.replace(/^[ \t]*(style|classDef|linkStyle)\s+.*$/gm, '').replace(/\n{3,}/g, '\n\n');
      }
      
      content += `## File: ${file}\n\n`;
      content += `\`\`\`${lang}\n${data}\n\`\`\`\n\n`;
      content += `---\n\n`;
    } catch (error) {
      content += `## File: ${file}\n\nError reading file: ${error.message}\n\n---\n\n`;
    }
  }

  return content;
}
