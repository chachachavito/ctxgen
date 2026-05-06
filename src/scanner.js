import fg from 'fast-glob';

export async function scanFiles(include, ignore = []) {
  const root = process.cwd();
  
  const files = await fg(include, {
    cwd: root,
    ignore,
    dot: true,
    absolute: false,
    followSymbolicLinks: false
  });
  
  return files.sort();
}
