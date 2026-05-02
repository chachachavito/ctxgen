import fg from 'fast-glob';

export async function scanFiles(include, ignore) {
  const files = await fg(include, {
    ignore,
    dot: true,
    absolute: false
  });
  
  return files.sort();
}
