# ctxrun

CLI tool to aggregate project documentation and key files into a single Markdown context for AI.

## Installation

```bash
npm install -g .
```

or use via npx:

```bash
npx ctxrun
```

## Usage

- `npx ctxrun`: Generates `CONTEXT.md` for the current project.
- `npx ctxrun -c`: Copies context to clipboard.
- `npx ctxrun multi --dir <path>`: Generates a portfolio snapshot analyzing multiple projects.
  - Adds **Project Insights** and a heuristic **Health Score (0-10)** based on DORA metrics and Technical Debt.
  - `--summary`: Optimizes token usage by removing source files and truncating logs.

## Configuration

Create a `.ctxrunrc` file:

```json
{
  "include": ["custom-file.md"],
  "ignore": ["temp/**"]
}
```
