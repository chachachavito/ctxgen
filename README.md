# self-context

CLI tool to aggregate project documentation and key files into a single Markdown context for AI.

## Installation

```bash
npm install -g .
```

or use via npx:

```bash
npx self-context
```

## Usage

- `npx self-context`: Generates `CONTEXT.md` for the current project.
- `npx self-context -c`: Copies context to clipboard.
- `npx self-context multi --dir <path>`: Generates a portfolio snapshot analyzing multiple projects.
  - Adds **Project Insights** and a heuristic **Health Score (0-10)** based on DORA metrics and Technical Debt.
  - `--summary`: Optimizes token usage by removing source files and truncating logs.

## Configuration

Create a `.self-contextrc` file:

```json
{
  "include": ["custom-file.md"],
  "ignore": ["temp/**"]
}
```
