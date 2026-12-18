/**
 * エージェントのメモリ（`~/.claude/projects/<名前>/memory/`）へ書く直前に、置き場の確かめを載せる。止めない。
 *
 * なぜ要るか:
 *   「メモリにはこのマシンだけのことを置き、決まりはリポジトリへ」は、CLAUDE.md の1行と skill `claude-config`
 *   だけでは守られない。メモリ機能には「覚えたことはメモリへ」という組み込みの指示があり、「覚えておいて」と
 *   言われたエージェントは skill を呼ばずにメモリへ書く。メモリはクローン・人・マシンの間で共有されず、
 *   Codex にも届かない。書く瞬間はこのフックしか捕まえられない。
 *
 * 止めない理由:
 *   このマシンだけのパスや公開できない事実は、メモリが正しい置き場。止めると正しい書き込みまで回り道になる。
 *   知らせるだけなので `permissionDecision` は返さない（`allow` を返すと許可の流れを飛ばす穴になる）。
 *
 * 拾うもの:
 *   Write・Edit・MultiEdit・NotebookEdit は書き込み先のパス。Bash は、メモリへのリダイレクトと、
 *   書き込む動詞（tee・`sed -i`・`perl -i`・mv・cp・touch）の引数にメモリのパスが出たとき。
 *   読む（cat）・一覧（ls）・消す（rm。移した後の片づけ）では載せない。
 */
import type { SimpleCommand } from "./shell.ts";

const MEMORY_PATH = /(?:^|\/)\.claude\/projects\/[^/]+\/memory(?:\/|$)/;

const EDIT_TOOLS = new Set(["Write", "Edit", "MultiEdit", "NotebookEdit"]);
const WRITING_VERBS = new Set(["tee", "mv", "cp", "touch"]);
const IN_PLACE_VERBS = new Set(["sed", "perl"]);

export const MEMORY_NOTICE = [
  "エージェントのメモリへ書こうとしている。書く前に置き場を確かめる（このフックは止めない）:",
  "- メモリに置くのは、このマシンにしか意味の無いこと（手元のパス・インストールの癖）と、public なリポジトリに書けないことだけ。",
  "- このリポジトリで作業する誰にでも効くこと（「今後は〜する」という決まり・手順・決定・事実）は、メモリではなくリポジトリへ書く。置き場は skill `claude-config` の順に当てはめる。食い違ったらリポジトリが正。",
  "- その対応でしか使わないこと（今回の経緯・日付つきの出来事・作業中の決めごと）と、リポジトリに既にあることも書かない。メモリの索引は毎セッション読み込まれるので、二度と使わない内容は文脈だけを食う。",
  "- 既にメモリへ書いてしまったなら、リポジトリへ移してメモリ側を消す。",
  "- 報告では「メモリに保存した」で済ませず、どこへ書いたか（メモリに残したならその理由）を1行で言う。",
].join("\n");

const isMemoryPath = (p: string) => MEMORY_PATH.test(p);

function writesMemory(command: SimpleCommand): boolean {
  if (command.redirectTargets.some(isMemoryPath)) return true;
  const [verb, ...args] = command.argv;
  if (verb === undefined || !args.some(isMemoryPath)) return false;
  if (WRITING_VERBS.has(verb)) return true;
  return IN_PLACE_VERBS.has(verb) && args.some((a) => /^-[a-zA-Z]*i/.test(a));
}

/** メモリへ書くなら置き場の確かめの文を返す。書かないなら `undefined`。 */
export function memoryNotice(
  tool: string,
  toolInput: Record<string, unknown>,
  commands: readonly SimpleCommand[] | undefined,
): string | undefined {
  if (EDIT_TOOLS.has(tool)) {
    const target = toolInput["file_path"] ?? toolInput["notebook_path"];
    return typeof target === "string" && isMemoryPath(target) ? MEMORY_NOTICE : undefined;
  }
  if (tool === "Bash" && commands?.some(writesMemory)) return MEMORY_NOTICE;
  return undefined;
}
