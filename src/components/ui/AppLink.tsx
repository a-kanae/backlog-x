import NextLink from "next/link";
import type { ComponentProps } from "react";

/**
 * 先読み（prefetch）を必ず止めた Link。**アプリ内のリンクはこれを使う**（`next/link` を直接
 * import すると lint で止まる）。
 *
 * Next.js 16.5 の先読みは、静的書き出し（output: "export"）と Hosting の rewrites（どの ID の URL
 * にも同じ雛形のページを返す）の組み合わせで、同じリンクの先読みを終わりなく繰り返す。タブを開いて
 * いる間ずっと毎秒数十回の通信が続き、転送量が 1 時間に数百 MB になった。
 * よく似た報告: https://github.com/vercel/next.js/pull/100464
 */
export default function AppLink(props: ComponentProps<typeof NextLink>) {
  return <NextLink {...props} prefetch={false} />;
}
