"use client";

import { useEffect, useState } from "react";
import type { AttachmentMeta } from "@/types/entities";
import { getAttachmentBlob } from "@/lib/storage/opfs";

/** 拡張子から引く画像の種類（ラスター画像のみ。SVG は含めない — 下の detectImageType を参照） */
const IMAGE_TYPE_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  bmp: "image/bmp",
  avif: "image/avif",
};

/** 先頭のバイト列が prefix と一致するか（offset から比較） */
function startsWith(bytes: Uint8Array, prefix: number[], offset = 0): boolean {
  if (bytes.length < offset + prefix.length) return false;
  return prefix.every((b, i) => bytes[offset + i] === b);
}

/**
 * 画像の種類（MIME）を決める。先頭のバイト列で判定し、分からなければ拡張子で決める。
 *
 * OPFS に保存したファイルは種類が空なので、そのまま objectURL にしてリンクで開くと、
 * 中身によってはブラウザが HTML などとして扱いうる。blob の URL はアプリと同じオリジンなので、
 * 開く blob には必ず画像の種類を付ける。SVG はスクリプトを含められるので対象にしない
 * （null を返し、呼び出し側はリンクを付けない）。
 */
async function detectImageType(
  blob: Blob,
  name: string,
): Promise<string | null> {
  const bytes = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47])) return "image/png";
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x47, 0x49, 0x46, 0x38])) return "image/gif";
  if (
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return "image/webp";
  }
  if (startsWith(bytes, [0x42, 0x4d])) return "image/bmp";
  if (startsWith(bytes, [0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66], 4)) {
    return "image/avif";
  }
  const dot = name.lastIndexOf(".");
  const ext = dot < 0 ? "" : name.slice(dot + 1).toLowerCase();
  return IMAGE_TYPE_BY_EXT[ext] ?? null;
}

/**
 * 本文に埋め込まれた画像（Backlog 記法の `#image(name)`）。
 *
 * Backlog は**添付ファイル名**でしか参照しないので、課題の添付メタから同名のものを引き、
 * OPFS に保存されているバイナリを objectURL にして表示する（同名が複数あれば先頭 1 件）。
 *
 * 本体が無いとき（添付メタが無い / 取り込み時に「添付ファイルも含める」を選ばなかった）は、
 * 従来どおり `（画像: name）` のプレースホルダを出す。アーカイヴの正確性を優先し、
 * 「参照されているが手元に無い」ことを黙って消さない。
 */
export function EmbeddedImage({
  projectId,
  name,
  attachments,
}: {
  projectId: number;
  /** `#image(...)` に書かれた添付ファイル名 */
  name: string;
  /** この本文が属する課題の添付メタ（名前で照合する） */
  attachments: AttachmentMeta[];
}) {
  const meta = attachments.find((a) => a.name === name) ?? null;
  const attachmentId = meta?.id ?? null;
  const [url, setUrl] = useState<string | null>(null);
  // 画像の種類が分かったときだけ、新しいタブで開くリンクを付ける
  const [linkable, setLinkable] = useState(false);

  useEffect(() => {
    if (attachmentId === null) return;
    let cancelled = false;
    // objectURL は「この effect で作ったもの」だけを解放したいので、
    // state ではなくローカル変数を cleanup で参照する。
    let objectUrl: string | null = null;
    (async () => {
      const blob = await getAttachmentBlob(projectId, attachmentId);
      if (!blob || cancelled) return;
      const type = await detectImageType(blob, name);
      if (cancelled) return;
      // 種類が分からないものは application/octet-stream にする（<img> は中身から判定して描く。
      // タブで開かれても描画されずダウンロードになる）
      const typed = new Blob([blob], {
        type: type ?? "application/octet-stream",
      });
      objectUrl = URL.createObjectURL(typed);
      setUrl(objectUrl);
      setLinkable(type !== null);
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setUrl(null);
      setLinkable(false);
    };
  }, [projectId, attachmentId, name]);

  if (url === null) {
    // 解決前・本体なしのいずれもプレースホルダ（読み込みは一瞬なのでスピナーは出さない）。
    return <span className="text-zinc-400">（画像: {name}）</span>;
  }
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={name}
      title={name}
      className="my-2 max-h-[30rem] max-w-full rounded-lg border border-zinc-200 dark:border-zinc-700/60"
    />
  );
  if (!linkable) return img;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {img}
    </a>
  );
}
