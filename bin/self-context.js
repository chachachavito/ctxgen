#!/usr/bin/env node

import { Command } from 'commander';
import { writeFile } from 'fs/promises';
import clipboard from 'clipboardy';
import chalk from 'chalk';
import { loadConfig } from '../src/config.js';
import { scanFiles } from '../src/scanner.js';
import { aggregateFiles } from '../src/aggregator.js';
import { getMetadata, formatMetadata } from '../src/utils.js';
import { getProjectInsights } from '../src/insights.js';

const program = new Command();

program
  .name('self-context')
  .description('Aggregate project context into a single Markdown file or clipboard')
  .version('1.0.0')
  .option('-o, --output <file>', 'Output file', 'CONTEXT.md')
  .option('-c, --clipboard', 'Copy to clipboard instead of writing to file')
  .action(async (options) => {
    try {
      console.log(chalk.blue('🔍 Discovering files...'));
      const config = await loadConfig();
      const files = await scanFiles(config.include, config.ignore);

      if (files.length === 0) {
        console.log(chalk.yellow('⚠️ No files found to aggregate.'));
        return;
      }

      console.log(chalk.blue(`📦 Aggregating ${files.length} files...`));
      const metadata = getMetadata();
      const header = formatMetadata(metadata);
      
      let insightsData = '';
      try {
        const { insights, score, label } = await getProjectInsights(process.cwd());
        if (insights) {
          insightsData = `## Project Insights\n| Metric | Value |\n|---|---|\n${insights}\n\n---\n\n`;
          console.log(chalk.cyan(`📊 Health Score: ${score}/10 (${label})`));
        }
      } catch(e) {}

      const aggregatedContent = await aggregateFiles(files);
      
      const finalContent = header + insightsData + aggregatedContent;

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
  .option('-L, --depth <n>', 'Tree depth per project', '2')
  .option('-s, --summary', 'Snapshot enxuto sem source files')
  .option('--lang <lang>', 'Prompt language (pt or en)', 'en')
  .option('--exclude-self', 'Skip self-context project')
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
