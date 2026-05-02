# ctxr

CLI tool to aggregate project documentation and key files into a single Markdown context for AI.

## Installation

```bash
npm install -g .
```

or use via npx:

```bash
npx ctxr
```

## Usage

- `npx ctxr`: Generates `CONTEXT.md` for the current project.
- `npx ctxr -c`: Copies context to clipboard.
- `npx ctxr multi --dir <path>`: Generates a portfolio snapshot analyzing multiple projects.
  - Adds **Project Insights** and a heuristic **Health Score (0-10)** based on DORA metrics and Technical Debt.
  - `--summary`: Optimizes token usage by removing source files and truncating logs.

## Configuration

Create a `.ctxrrc` file:

```json
{
  "include": ["custom-file.md"],
  "ignore": ["temp/**"]
}
```
