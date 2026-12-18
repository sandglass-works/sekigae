/**
 * 画面確認用の Playwright MCP の登録と設定が、リポジトリだけで揃っていること。
 *
 * ユーザー設定に頼ると、別のマシンで clone したときに登録が無い・古い・headed（窓が人の作業の前面に出る）になる。
 * 信頼したフォルダでは、同じ名前の MCP はリポジトリの設定がユーザー設定に勝つので、ここだけで揃える。
 */
import { describe, expect, it } from "vitest";
import { read, settings } from "./helpers.ts";

interface McpJson {
  readonly mcpServers: Record<string, { command: string; args: string[] }>;
}

interface PlaywrightConfig {
  readonly browser: {
    readonly browserName: string;
    readonly launchOptions: { channel: string; headless: boolean; args: string[] };
    readonly contextOptions: { locale: string; timezoneId: string };
  };
}

const mcp = JSON.parse(read(".mcp.json")) as McpJson;
const config = JSON.parse(read(".claude/playwright-mcp.json")) as PlaywrightConfig;
const launcher = mcp.mcpServers["playwright"]?.args.join(" ") ?? "";
const VERSION = /@playwright\/mcp@(\d+\.\d+\.\d+)/;

describe("Playwright MCP の登録と設定", () => {
  it("headless の headless shell で、言語と時刻帯を利用者に合わせて立てる", () => {
    expect(config.browser.browserName).toBe("chromium");
    expect(config.browser.launchOptions.headless).toBe(true);
    expect(config.browser.launchOptions.channel).toBe("chromium-headless-shell");
    expect(config.browser.launchOptions.args).toContain("--lang=ja-JP");
    expect(config.browser.contextOptions).toEqual({ locale: "ja-JP", timezoneId: "Asia/Tokyo" });
  });

  it("起動コマンドは作業ツリーの根の設定を読み、版を固定し、画像を会話に返さない", () => {
    expect(mcp.mcpServers["playwright"]?.command).toBe("/bin/sh");
    expect(launcher).toContain("git rev-parse --show-toplevel");
    // リポジトリの中で npx を叩くと、devEngines.runtime を踏んで起動のたびに Node を取りに行く。
    expect(launcher).toContain('cd "$HOME"');
    expect(launcher).toContain('--config "$r/.claude/playwright-mcp.json"');
    expect(launcher).toContain("--image-responses omit");
    expect(launcher).toMatch(VERSION);
    expect(launcher).not.toContain("@latest");
  });

  it("Claude Code と Codex で同じ版を使う", () => {
    expect(read(".codex/config.toml").match(VERSION)?.[1]).toBe(launcher.match(VERSION)?.[1]);
  });

  it(".mcp.json の playwright を承認し、プラグイン版は切る（二重に起動しない）", () => {
    const s = settings() as unknown as {
      enabledMcpjsonServers?: string[];
      enabledPlugins?: Record<string, boolean>;
    };
    expect(s.enabledMcpjsonServers).toContain("playwright");
    expect(s.enabledPlugins?.["playwright@claude-plugins-official"]).toBe(false);
  });
});
