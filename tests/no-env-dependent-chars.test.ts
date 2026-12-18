/**
 * 画面の文言に、絵文字と環境依存文字を書かない（CLAUDE.md「画面の作り方」）。
 *
 * 絵文字は OS・ブラウザで絵柄が変わり、字形を持たないフォントでは □ になる。色をテーマに合わせられず、
 * 行の高さや幅も周りの文字と揃わない。丸数字・ローマ数字・組文字・単位記号は Shift_JIS への書き出しで化ける。
 * 読み上げでは名前が読まれる。アイコンや記号が要るときは lucide の SVG で描く。
 *
 * 判定の範囲:
 *   `\p{Emoji}` は使わない（`#`・`*`・数字まで当たる）。絵として描かれうる `\p{Extended_Pictographic}` を基本に、
 *   それに入らない国旗の材料（Regional_Indicator）・絵文字にする合図（U+FE0F）・キーキャップ（U+20E3）・
 *   ローマ数字・丸数字・Dingbats（チェックやバツの記号）・組文字と単位記号を足す。
 *   通すのは `© ® ™` と、JIS の通常の記号（※ → × ○ ● ★ ・ 〜。どれも上の範囲に入らない）。
 *   このファイル自身に当たらないよう、範囲と見本は `\u{…}` の書き方だけで書く。
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lineOf, REPO_ROOT, sourceTexts } from "./lib/sources.ts";

const FORBIDDEN =
  /[\p{Extended_Pictographic}\p{Regional_Indicator}\u{FE0F}\u{20E3}\u{2160}-\u{217F}\u{2460}-\u{24FF}\u{2700}-\u{27BF}\u{3200}-\u{33FF}]/gu;

/** `Extended_Pictographic` に入るが、表記として使ってよいもの。 */
const ALLOWED = new Set(["\u{00A9}", "\u{00AE}", "\u{2122}"]);

function hitsIn(text: string): { index: number; char: string }[] {
  return [...text.matchAll(FORBIDDEN)].filter((m) => !ALLOWED.has(m[0])).map((m) => ({ index: m.index, char: m[0] }));
}

const codePoint = (c: string) => `U+${(c.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}`;

/** 画面の文言を持つファイル。生成物（web/src/wasm）とテストは sourceTexts が外す。 */
const SOURCES = [
  ...sourceTexts({ roots: ["web/src"] }),
  { rel: "web/index.html", text: readFileSync(`${REPO_ROOT}web/index.html`, "utf8") },
  { rel: "web/src/style.css", text: readFileSync(`${REPO_ROOT}web/src/style.css`, "utf8") },
];

describe("画面の文言に絵文字と環境依存文字を書かない", () => {
  it("走査が空振りしていない", () => {
    expect(SOURCES.length).toBeGreaterThan(10);
    // 絵文字・チェック・丸数字・ローマ数字・組文字・単位記号・国旗・異体字セレクタは当たる
    for (const c of [
      "\u{2705}",
      "\u{1F525}",
      "\u{2714}",
      "\u{2460}",
      "\u{2776}",
      "\u{2160}",
      "\u{3231}",
      "\u{338F}",
      "\u{1F1EF}\u{1F1F5}",
      "\u{26A0}\u{FE0F}",
    ]) {
      expect(hitsIn(`a${c}b`).length, codePoint(c)).toBeGreaterThan(0);
    }
    // 表記の記号・JIS の通常の記号・数字と # * は当たらない
    for (const c of ["\u{00A9}", "\u{00AE}", "\u{2122}", "※", "→", "×", "○", "●", "★", "・", "〜", "#", "*", "1"]) {
      expect(hitsIn(`a${c}b`), codePoint(c)).toEqual([]);
    }
  });

  it("画面のファイルに書いていない", () => {
    const offenders = SOURCES.flatMap(({ rel, text }) =>
      hitsIn(text).map(({ index, char }) => `${rel}:${lineOf(text, index)}（${codePoint(char)}）`),
    );
    expect(offenders, "lucide の SVG で描くか、普通の文字に直す（① → 1、㈱ → （株）、㎏ → kg）").toEqual([]);
  });
});
