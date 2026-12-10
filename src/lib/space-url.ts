/**
 * Backlog のスペース URL の判定。
 *
 * API キーはクエリに載せて送るので、宛先は Backlog のホストに限る（ホスト版は CSP の
 * connect-src でも止まるが、自分でホストする場合に備えてここでも止める）。
 * 取り込んだダンプ・アーカイブの spaceUrl から作るリンクも同じ判定を通す。
 */

/** Backlog のスペースのホスト名の末尾（`<スペース>.backlog.jp` など） */
const BACKLOG_HOST_SUFFIXES = [
  ".backlog.jp",
  ".backlog.com",
  ".backlogtool.com",
] as const;

/**
 * 入力（"example.backlog.jp" / "https://example.backlog.jp/projects/FOO" など）から
 * "https://example.backlog.jp" を返す。Backlog のホストでなければ null。
 *
 * - スキームが無ければ https を補う。http は https に読み替える（Backlog は https のみ）
 * - パス・クエリは捨て、オリジンだけを返す
 * - ポート・ユーザー情報の付いたものは受け付けない
 */
export function toBacklogSpaceOrigin(input: string): string | null {
  const s = input.trim();
  if (s === "") return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
  let u: URL;
  try {
    u = new URL(withScheme);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.port !== "" || u.username !== "" || u.password !== "") return null;
  const host = u.hostname.toLowerCase();
  const ok = BACKLOG_HOST_SUFFIXES.some(
    (suffix) => host.length > suffix.length && host.endsWith(suffix),
  );
  return ok ? `https://${host}` : null;
}

/**
 * API の接続先として正規化する。Backlog のホストでなければ投げる
 * （API キーを送る前に止めるため、呼び出し側は例外のメッセージをそのまま表示してよい）。
 */
export function normalizeSpaceUrl(input: string): string {
  const origin = toBacklogSpaceOrigin(input);
  if (origin === null) {
    throw new Error(
      "スペース URL は Backlog のもの（https://<スペース>.backlog.jp・.backlog.com・.backlogtool.com）を入力してください",
    );
  }
  return origin;
}
