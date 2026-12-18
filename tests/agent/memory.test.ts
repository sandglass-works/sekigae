/**
 * メモリへ書く直前に置き場の確かめを載せる（.claude/hooks/lib/memory.ts）。知らせるだけで止めない。
 * 入口（run.sh → pre-tool-use.ts）を通した確かめは hooks.shell.test.ts。
 */
import { describe, expect, it } from "vitest";
import { MEMORY_NOTICE, memoryNotice } from "../../.claude/hooks/lib/memory.ts";
import { commandsOf } from "../../.claude/hooks/lib/shell.ts";

const MEMORY = "/tmp/u/.claude/projects/-tmp-u-dev-app/memory";

interface Case {
  readonly tool?: string;
  readonly input: string | Record<string, unknown>;
}

function notice({ tool = "Bash", input }: Case): string | undefined {
  const toolInput = typeof input === "string" ? { command: input } : input;
  const commands = tool === "Bash" ? commandsOf(String(toolInput["command"])) : undefined;
  return memoryNotice(tool, toolInput, commands);
}

const label = (c: Case) => `${c.tool ?? "Bash"}: ${JSON.stringify(c.input)}`;

const MUST_NOTIFY: readonly Case[] = [
  { tool: "Write", input: { file_path: `${MEMORY}/feedback-commit-style.md`, content: "x" } },
  { tool: "Edit", input: { file_path: `${MEMORY}/MEMORY.md`, old_string: "a", new_string: "b" } },
  { tool: "MultiEdit", input: { file_path: `${MEMORY}/MEMORY.md`, edits: [] } },
  { tool: "NotebookEdit", input: { notebook_path: `${MEMORY}/x.ipynb` } },
  { input: `cat >> ${MEMORY}/MEMORY.md <<'EOF'\n- x\nEOF` },
  { input: "printf '%s\\n' x | tee -a ~/.claude/projects/-r/memory/a.md" },
  { input: "sed -i '' 's/a/b/' ~/.claude/projects/-r/memory/a.md" },
  { input: "perl -pi -e 's/a/b/' ~/.claude/projects/-r/memory/a.md" },
  { input: `cp notes.md ${MEMORY}/notes.md` },
  { input: `echo x > ${MEMORY}/a.md && git status` },
];

const MUST_SILENT: readonly Case[] = [
  { tool: "Write", input: { file_path: "/tmp/u/dev/app/CLAUDE.md", content: "x" } },
  { tool: "Write", input: { file_path: "/tmp/u/dev/app/docs/memory/notes.md", content: "x" } },
  { tool: "Write", input: { file_path: "/tmp/u/.claude/projects/-r/session.jsonl", content: "x" } },
  { tool: "Read", input: { file_path: `${MEMORY}/MEMORY.md` } },
  { input: `cat ${MEMORY}/MEMORY.md` },
  { input: "ls ~/.claude/projects/-r/memory/" },
  { input: `rm ${MEMORY}/old.md` },
  { input: `sed -n 1,5p ${MEMORY}/a.md` },
  { input: "echo hi > /tmp/x" },
  // 引用符の中・ヒアドキュメントの本文に出るだけ（データ）
  { input: `gh issue comment 1 --body "tee ${MEMORY}/a.md"` },
  { input: `cat <<'EOF'\necho x > ${MEMORY}/a.md\nEOF` },
];

describe("メモリへ書く直前に置き場の確かめを載せる", () => {
  it.each(MUST_NOTIFY.map((c) => [label(c), c] as const))("載せる %s", (_, c) => {
    expect(notice(c)).toBe(MEMORY_NOTICE);
  });

  it.each(MUST_SILENT.map((c) => [label(c), c] as const))("黙る %s", (_, c) => {
    expect(notice(c)).toBeUndefined();
  });

  it("文に置き場の決め方・その場かぎりを書かない・報告の仕方がある", () => {
    expect(MEMORY_NOTICE).toContain("リポジトリへ書く");
    expect(MEMORY_NOTICE).toContain("その対応でしか使わないこと");
    expect(MEMORY_NOTICE).toContain("どこへ書いたか");
  });
});
