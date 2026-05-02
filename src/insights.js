import { stat, readFile } from 'fs/promises';
import { join } from 'path';
import { execSync } from 'child_process';
import fg from 'fast-glob';

export function runCommand(cmd, cwd) {
  try {
    return execSync(cmd, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();
  } catch (e) {
    return null;
  }
}

export async function getProjectInsights(projPath) {
  const insights = [];
  let score = 0;
  let hasMeta = false;
  let hasReadme = false;
  
  try {
    const rcContent = await readFile(join(projPath, '.self-contextrc'), 'utf8');
    const rcJson = JSON.parse(rcContent);
    if (rcJson.meta && typeof rcJson.meta === 'object') hasMeta = true;
  } catch(e) {}
  
  try {
    const readme = await readFile(join(projPath, 'README.md'), 'utf8');
    if (readme.length > 300) hasReadme = true;
  } catch(e) {}
  
  const lastCommit = runCommand('git log -1 --format=%ci', projPath);
  if (lastCommit) {
    insights.push(`| Last Commit | ${lastCommit} |`);
    const days = (Date.now() - new Date(lastCommit).getTime()) / (1000 * 60 * 60 * 24);
    if (days <= 7) score += 3;
    else if (days <= 30) score += 2;
    else if (days <= 90) score += 1;
  }
  
  const totalCommits = runCommand('git rev-list --count HEAD', projPath);
  if (totalCommits) insights.push(`| Total Commits | ${totalCommits} |`);
  
  const contributors = runCommand('git shortlog -sn --no-merges | head -n 5', projPath);
  if (contributors) insights.push(`| Contributors | ${contributors.replace(/\\n/g, '<br>')}${contributors.split('\\n').length >= 5 ? '...' : ''} |`);

  const branches = runCommand('git branch --list', projPath);
  if (branches) insights.push(`| Branches | ${branches.replace(/\\n/g, '<br>')} |`);

  const repoSize = runCommand("du -sh . | cut -f1", projPath);
  if (repoSize) insights.push(`| Repo Size | ${repoSize} |`);

  const ciFiles = await fg(['.github/workflows/*', '.gitlab-ci.yml', 'Makefile', 'Jenkinsfile', 'docker-compose.yml'], { cwd: projPath, deep: 1 });
  if (ciFiles.length > 0) {
    insights.push(`| CI/CD & Ops | ${ciFiles.join(', ')} |`);
    score += 1;
  }

  const testFiles = await fg(['**/test/**', '**/tests/**', '**/__tests__/**', '**/*.spec.*', '**/*.test.*'], { cwd: projPath, deep: 2 });
  if (testFiles.length > 0) {
    insights.push(`| Tests | Found (${testFiles.length} patterns) |`);
    score += 2;
  }

  const envFiles = await fg(['.env.example', '.env.local', 'config.example.json'], { cwd: projPath, deep: 1 });
  if (envFiles.length > 0) insights.push(`| Env Config | ${envFiles.join(', ')} |`);

  const todoExclude = '{node_modules,dist,.git,coverage,assets,static,vendor,storage,out,public,deps}';
  const todoCount = runCommand(`grep -rEI 'TODO|FIXME|HACK' . --exclude-dir=${todoExclude} | wc -l`, projPath);
  if (todoCount && parseInt(todoCount) > 0) {
    const tCount = parseInt(todoCount);
    insights.push(`| Open TODOs | ${tCount} |`);
    if (tCount > 500) score -= 2;
    else if (tCount > 100) score -= 1;
  }

  const lockFiles = await fg(['package-lock.json', 'Cargo.lock', 'go.sum', 'poetry.lock', 'Gemfile.lock'], { cwd: projPath, deep: 1 });
  if (lockFiles.length > 0) {
    const lockPath = join(projPath, lockFiles[0]);
    const s = await stat(lockPath);
    insights.push(`| Lockfile Age | ${s.mtime.toISOString()} |`);
    const lockAgeDays = (Date.now() - s.mtime.getTime()) / (1000 * 60 * 60 * 24);
    if (lockAgeDays < 90) score += 1;
  }
  
  if (hasMeta) score += 1;
  if (hasReadme) score += 1;
  
  const gitStatusClean = runCommand('git status --short', projPath);
  if (gitStatusClean !== null && gitStatusClean === '') {
    score += 1;
  }

  score = Math.max(0, Math.min(10, score));
  let healthLabel = '🔴 At Risk';
  if (score >= 8) healthLabel = '🟢 Healthy';
  else if (score >= 5) healthLabel = '🟡 Needs Attention';

  insights.unshift(`| **Health Score** | **${score}/10** (${healthLabel}) |`);

  return { insights: insights.join('\\n'), score, label: healthLabel };
}
