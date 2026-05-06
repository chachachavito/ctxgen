export function detectIPO(files) {
  const inputs = [];
  const processes = [];
  const outputs = [];
  const interfaces = [];

  // --- INPUT DETECTION
  if (files.some(f => /(scanner|read|load|fetch)/i.test(f))) {
    inputs.push('Reads data from files or external sources');
  }

  if (files.some(f => /(api|client|http|fetch|axios)/i.test(f))) {
    inputs.push('Receives data from external APIs or services');
  }

  if (files.some(f => /(form|input|handler)/i.test(f))) {
    inputs.push('Accepts user input through UI or handlers');
  }

  // --- PROCESS DETECTION
  if (files.some(f => /(process|transform|analyze|compute)/i.test(f))) {
    processes.push('Processes and transforms data internally');
  }

  if (files.some(f => /(diagnostic|rule|engine|validator)/i.test(f))) {
    processes.push('Applies rules or validations to data');
  }

  if (files.some(f => /(pipeline|orchestrator|flow)/i.test(f))) {
    processes.push('Executes logic through a pipeline or orchestrated flow');
  }

  // --- OUTPUT DETECTION
  if (files.some(f => /(write|output|generate|export)/i.test(f))) {
    outputs.push('Generates structured output files or artifacts');
  }

  if (files.some(f => /(context\.md|\.json$|\.html$)/i.test(f))) {
    outputs.push('Produces structured data or documents');
  }

  if (files.some(f => /(render|component|view)/i.test(f))) {
    outputs.push('Renders output through a user interface');
  }

  // --- INTERFACE DETECTION
  if (files.some(f => /^bin\//.test(f))) {
    interfaces.push('Command-line interface (CLI)');
  }

  if (files.some(f => /(app\/|pages\/)/i.test(f))) {
    interfaces.push('Web-based user interface');
  }

  if (files.some(f => /(api\/|route\.ts)/i.test(f))) {
    interfaces.push('API endpoints');
  }

  return { inputs, processes, outputs, interfaces };
}

export function buildIPOSection({ inputs, processes, outputs, interfaces }) {
  if (!inputs.length && !processes.length && !outputs.length && !interfaces.length) return '';

  const lines = [];

  lines.push('## System Flow (Input → Process → Output)');
  lines.push('');

  if (interfaces.length) {
    lines.push('### Interfaces');
    lines.push(...interfaces.map(i => `- ${i}`));
    lines.push('');
  }

  if (inputs.length) {
    lines.push('### Inputs');
    lines.push(...inputs.map(i => `- ${i}`));
    lines.push('');
  }

  if (processes.length) {
    lines.push('### Processing');
    lines.push(...processes.map(p => `- ${p}`));
    lines.push('');
  }

  if (outputs.length) {
    lines.push('### Outputs');
    lines.push(...outputs.map(o => `- ${o}`));
    lines.push('');
  }

  return lines.join('\n');
}
