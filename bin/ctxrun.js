#!/usr/bin/env node

import { Command } from 'commander';
import { writeFile, readFile } from 'fs/promises';
import { join } from 'path';
import clipboard from 'clipboardy';
import chalk from 'chalk';
import { loadConfig } from '../src/config.js';
import { scanFiles } from '../src/scanner.js';
import { aggregateFiles } from '../src/aggregator.js';
import { getMetadata, formatMetadata } from '../src/utils.js';
import { extractSignals } from '../src/signals.js';
import { runDiagnostics } from '../src/diagnostics.js';
import { interpretSystem, buildSystemSection, buildSystemTypeSection } from '../src/interpreter.js';
import { detectIPO, buildIPOSection } from '../src/ipo.js';
import { computeScore } from '../src/scoring.js';
import { detectLanguages, buildTechSection } from '../src/language.js';
import { detectFrameworks } from '../src/framework.js';

const program = new Command();

program
  .name('ctxrun')
  .description('Aggregate project context into a single Markdown file or clipboard')
  .version('0.0.1')
  .option('-o, --output <file>', 'Output file', 'CONTEXT.md')
  .option('-c, --clipboard', 'Copy to clipboard instead of writing to file')
  .option('--explain', 'Show detailed architectural diagnostics')
  .option('--summary', 'Inclui apenas assinaturas dos arquivos, sem conteúdo completo')
  .action(async (options) => {
    const DEBUG = process.env.CTXRUN_DEBUG === 'true';
    const start = Date.now();

    try {
      if (DEBUG) console.log(chalk.gray('DEBUG: Starting file scan...'));
      const config = await loadConfig();
      const allFiles = await scanFiles(config.include, config.ignore);

      if (allFiles.length === 0) {
        console.log(chalk.yellow('⚠️ No files found to aggregate.'));
        return;
      }

      if (DEBUG) {
        console.log(chalk.gray(`DEBUG: Total files found: ${allFiles.length}`));
        console.log(chalk.gray(`DEBUG: Top 20 paths:\n${allFiles.slice(0, 20).join('\n')}`));
        console.log(chalk.gray(`DEBUG: Scan time: ${Date.now() - start}ms`));
      }

      console.log(chalk.cyan(`📂 FILES FOUND: ${allFiles.length}`));
      
      const MAX_FILES = 1000;
      let files = allFiles;

      if (allFiles.length > MAX_FILES) {
        console.log(chalk.yellow(`⚠️ Large project detected. Applying sampling (Limit: ${MAX_FILES})...`));
        files = allFiles
          .map(f => {
            let score = 0;
            if (f.includes('src/')) score += 10;
            if (/(engine|core|template|campaign|schema|contract)/i.test(f)) score += 20;
            if (f.endsWith('.ts') || f.endsWith('.tsx')) score += 5;
            return { path: f, score };
          })
          .sort((a, b) => b.score - a.score)
          .slice(0, MAX_FILES)
          .map(f => f.path);
      }
      
      const analysisFiles = files;
      const isOutputNoise = (f) => /(\.tsbuildinfo|package-lock\.json|yarn\.lock|pnpm-lock\.yaml|docs\/api\/|audit-history\.json|\.cursor\/|_NOTES\/|scripts\/|data\/.*\.json$|juma-previewer\/app\/api\/|clients\/.*\/campaigns\/.*\/(ads|config|plan|copy|flow)\.|storybook-static\/|\.next\/|\/build\/|\/dist\/|webpack|vendor\/|node_modules\/|bower_components\/)/.test(f);
      const outputFiles = analysisFiles.filter(f => !isOutputNoise(f));
      
      console.log(chalk.blue(`📦 FILES ANALYZED: ${analysisFiles.length}`));
      console.log(chalk.gray(`🔇 Noise filtered: ${analysisFiles.length - outputFiles.length} files removed from output`));
      console.log(chalk.magenta(`📄 FILES IN OUTPUT: ${outputFiles.length}`));
      
      const metadata = getMetadata();
      const header = formatMetadata(metadata);
      
      let insightsData = '';
      try {
        const root = process.cwd();
        
        const fileContents = [];
        for (const file of analysisFiles) {
          try {
            const content = await readFile(join(root, file), 'utf8');
            fileContents.push(content);
          } catch(e) {
            fileContents.push('');
          }
        }
        
        const languages = detectLanguages(analysisFiles, fileContents);
        const frameworks = detectFrameworks(analysisFiles, fileContents);
        const techSection = buildTechSection(languages, frameworks);

        const signals = await extractSignals(analysisFiles, root);
        const diagnostics = runDiagnostics(signals);
        const interpretation = interpretSystem(diagnostics, signals, analysisFiles);
        const score = computeScore(diagnostics, signals);
        
        const ipoData = detectIPO(analysisFiles);
        const ipoSection = buildIPOSection(ipoData);

        let healthLabel = '🔴 At Risk';
        if (score >= 8.5) healthLabel = '🟢 Healthy';
        else if (score >= 5) healthLabel = '🟡 Needs Attention';
        else if (score >= 4) healthLabel = '🔵 Early Stage';

        console.log(chalk.cyan(`📊 Health Score: ${score}/10 (${healthLabel})`));
        console.log(chalk.magenta(`🔎 Confidence: ${interpretation.confidence}`));
        if (interpretation.confidence < 0.6) {
          console.log(chalk.yellow(`   ⚠️ Analysis may be unreliable due to weak signals.`));
        }
        console.log(chalk.white(`🧠 Summary: ${interpretation.summary}`));

        if (options.explain) {
          console.log(chalk.gray('\n🔍 Detailed Diagnostics:'));
          diagnostics.forEach(d => {
            const icon = d.impact === 'positive' ? '✔' : d.impact === 'negative' ? '✘' : '●';
            console.log(chalk.gray(`  ${icon} [${d.name}] Level: ${d.level} - ${d.message}`));
          });
        }

        insightsData = `> This file is an auto-generated high-level context for understanding the system architecture and behavior.\n\n`;
        insightsData += `> This document separates observations into facts, inferences, and hypotheses.\n`;
        insightsData += `> Facts are directly supported by code, inferences are strong deductions, and hypotheses are possible interpretations.\n\n`;
        
        if (techSection) {
          insightsData += `${techSection}\n\n`;
        }
        
        insightsData += `## Project Health: ${score}/10\n\n`;
        insightsData += `> ${interpretation.summary}\n\n`;
        
        const modDiagnostic = diagnostics.find(d => d.name === 'Modularity');
        if (modDiagnostic && modDiagnostic.architecture) {
          insightsData += `## Architecture\n\n`;
          insightsData += `**Type:** ${modDiagnostic.architecture.label} (Level ${modDiagnostic.architecture.level})\n\n`;
          if (modDiagnostic.architecture.domains && modDiagnostic.architecture.domains.length > 0) {
            insightsData += `**Detected Domains:** ${modDiagnostic.architecture.domains.join(', ')}\n\n`;
          } else {
            insightsData += `**Detected Domains:** none\n\n`;
          }
        }
        
        const systemTypeSection = buildSystemTypeSection(interpretation.systemType);
        if (systemTypeSection) {
          insightsData += `${systemTypeSection}\n\n`;
        }

        const systemSection = buildSystemSection(interpretation);
        if (systemSection) {
          insightsData += `${systemSection}\n\n`;
        }

        if (ipoSection) {
          insightsData += `${ipoSection}\n\n`;
        }

        if (interpretation.strengths.length > 0) {
          insightsData += `### ✔ Strengths\n${interpretation.strengths.map(s => `- ${s}`).join('\n')}\n\n`;
        }
        if (interpretation.risks.length > 0) {
          insightsData += `### ⚠️ Risks\n${interpretation.risks.map(r => `- ${r}`).join('\n')}\n\n`;
        }
        if (interpretation.opportunities.length > 0) {
          insightsData += `### 💡 Opportunities\n${interpretation.opportunities.map(o => `- ${o}`).join('\n')}\n\n`;
        }
        
        insightsData += `---\n\n`;

      } catch(e) {
        if (DEBUG) console.error(chalk.red('DEBUG: Insights error:'), e);
      }

      const { content: aggregatedContent, groupCount, groupedFilesCount } = await aggregateFiles(outputFiles, { summary: options.summary });
      
      console.log(chalk.cyan(`🗂  Pattern groups: ${groupCount} groups detected`));
      console.log(chalk.gray(`   ${groupedFilesCount} files collapsed into ${groupCount} representative samples`));
      
      const finalContent = header + insightsData + aggregatedContent;

      const sizeKb = Math.round(Buffer.byteLength(finalContent, 'utf8') / 1024);
      const maxSizeKb = config.maxSizeKb || 300;
      if (sizeKb > maxSizeKb) {
        console.log(chalk.yellow(`⚠️  Output size: ${sizeKb}kb (${outputFiles.length} files in output / ${analysisFiles.length} analyzed) — consider --summary`));
      }

      if (options.clipboard) {
        await clipboard.write(finalContent);
        console.log(chalk.green('✅ Context copied to clipboard!'));
      } else {
        await writeFile(options.output, finalContent);
        console.log(chalk.green(`✅ Context written to ${options.output}`));
      }
    } catch (error) {
      console.error(chalk.red('❌ Error:'), error.message);
      process.exit(1);
    }
  });

program
  .command('multi')
  .description('Scan multiple projects and generate consolidated context')
  .option('-d, --dir <path>', 'Root folder containing projects', process.cwd())
  .option('-o, --out <file>', 'Output file', 'MULTI_CONTEXT.md')
  .option('-L, --depth <n>', 'Tree depth per project', '4')
  .option('-s, --summary', 'Snapshot enxuto sem source files')
  .option('--lang <lang>', 'Prompt language (pt or en)', 'en')
  .option('--exclude-self', 'Skip ctxrun project')
  .action(async (options) => {
    try {
      const { runMulti } = await import('../src/multi.js');
      await runMulti(options);
    } catch (error) {
      console.error(chalk.red('❌ Error:'), error.message);
      process.exit(1);
    }
  });

program.parse();
