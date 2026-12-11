"use client";
import { useEffect, useRef, useState } from "react";
import { ATTACHMENT_LIMITS, type Attachment } from "@/lib/model";
import {
  attachmentUrl,
  downloadAttachment,
  uploadAttachment,
} from "@/lib/attachment-client";
import { fileSize, isImage } from "@/lib/attachment-types";
import { Icon } from "./icon";
import { Callout } from "./callout";

type Mode = "demo" | "server";
type T = (s: string) => string;

/** URL for showing an attachment (object URL in the demo, owner-checked API URL when signed in). */
export function useAttachmentUrl(mode: Mode, a: Attachment | undefined) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setUrl("");
    setFailed(false);
    if (!a) return;
    let live = true,
      made = "";
    setFailed(false);
    attachmentUrl(mode, a)
      .then((u) => {
        made = u;
        if (live) setUrl(u);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      if (mode === "demo" && made) URL.revokeObjectURL(made);
    };
  }, [mode, a]);
  return { url, failed, onError: () => setFailed(true) };
}

function Thumb({
  mode,
  a,
  size = 44,
}: {
  mode: Mode;
  a: Attachment;
  size?: number;
}) {
  const { url, failed } = useAttachmentUrl(
    mode,
    isImage(a.type) ? a : undefined,
  );
  return (
    <span
      className="attachment-thumb"
      style={{ inlineSize: size, blockSize: size }}
      aria-hidden="true"
    >
      {isImage(a.type) && url && !failed ? (
        <img src={url} alt="" />
      ) : (
        <Icon
          name={isImage(a.type) ? "image" : "file"}
          size={size > 40 ? 20 : 16}
        />
      )}
    </span>
  );
}

/** Add-record form: choose photos or PDFs; they upload right away and are linked when the record is saved. */
export function AttachmentPicker({
  mode,
  value,
  onChange,
  onBusy,
  t,
  lang,
}: {
  mode: Mode;
  value: Attachment[];
  onChange: (list: Attachment[]) => void;
  onBusy: (busy: boolean) => void;
  t: T;
  lang: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(0);
  const room = ATTACHMENT_LIMITS.perRecord - value.length;
  async function add(files: FileList | null) {
    if (!files?.length) return;
    setError("");
    const chosen = [...files].slice(0, Math.max(0, room));
    if (files.length > room)
      setError(t("You can attach up to 5 files to a record."));
    setUploading(chosen.length);
    onBusy(true);
    const added: Attachment[] = [];
    for (const f of chosen) {
      try {
        added.push(await uploadAttachment(mode, f));
      } catch (e) {
        setError(`${f.name}: ${t((e as Error).message)}`);
      }
      setUploading((n) => n - 1);
    }
    onChange([...value, ...added]);
    onBusy(false);
    if (input.current) input.current.value = "";
  }
  return (
    <fieldset className="attachment-field" disabled={uploading > 0}>
      <legend>
        {t("Receipts and files")}{" "}
        <small className="muted">· {t("Optional")}</small>
      </legend>
      <small className="muted">
        {t("25 MB total attachment storage per workspace.")}
      </small>
      {value.length > 0 && (
        <ul className="attachment-chips">
          {value.map((a) => (
            <li key={a.id}>
              <Thumb mode={mode} a={a} size={40} />
              <span className="attachment-meta">
                <bdi>{a.name}</bdi>
                <small className="muted">{fileSize(a.size, lang)}</small>
              </span>
              <button
                type="button"
                className="icon-button small"
                aria-label={t("Remove") + " " + a.name}
                onClick={() => onChange(value.filter((x) => x.id !== a.id))}
              >
                <Icon name="close" size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {room > 0 && (
        <label className="attachment-drop">
          <input
            ref={input}
            type="file"
            name="attachment-files"
            accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,.jpg,.jpeg,.png,.webp,.gif,.pdf"
            multiple
            onChange={(e) => add(e.target.files)}
            disabled={uploading > 0}
          />
          <Icon name="paperclip" size={18} />
          <span>
            <strong>
              {uploading > 0 ? t("Uploading…") : t("Attach a photo or file")}
            </strong>
            <small className="muted">
              {t("JPG, PNG, WebP, GIF or PDF · up to 5 MB each · 5 per record")}
            </small>
          </span>
        </label>
      )}
      {error && (
        <Callout
          tone="error"
          compact
          onDismiss={() => setError("")}
          dismissLabel={t("Close")}
        >
          {error}
        </Callout>
      )}
    </fieldset>
  );
}

/** Record details and reports: thumbnails that open the previewer, each with a download button. */
export function AttachmentGallery({
  mode,
  items,
  t,
  lang,
  onOpen,
  compact = false,
}: {
  mode: Mode;
  items: Attachment[];
  t: T;
  lang: string;
  onOpen: (index: number) => void;
  compact?: boolean;
}) {
  return (
    <ul className={"attachment-gallery" + (compact ? " compact" : "")}>
      {items.map((a, i) => (
        <li key={a.id}>
          <button
            type="button"
            className="attachment-open"
            onClick={() => onOpen(i)}
            aria-label={t("Preview") + " " + a.name}
          >
            <Thumb mode={mode} a={a} size={compact ? 36 : 56} />
            {!compact && (
              <span className="attachment-meta">
                <bdi>{a.name}</bdi>
                <small className="muted">{fileSize(a.size, lang)}</small>
              </span>
            )}
          </button>
          <button
            type="button"
            className="icon-button small"
            aria-label={t("Download") + " " + a.name}
            title={t("Download")}
            onClick={() => downloadAttachment(mode, a)}
          >
            <Icon name="download" size={15} />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Full-screen preview of images and PDFs, with previous/next, download and close. */
export function AttachmentViewer({
  mode,
  items,
  start,
  title,
  t,
  lang,
  onClose,
}: {
  mode: Mode;
  items: Attachment[];
  start: number;
  title?: string;
  t: T;
  lang: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(start);
  const a = items[index];
  const { url, failed, onError } = useAttachmentUrl(mode, a);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  const move = (step: number) =>
    setIndex((i) => (i + step + items.length) % items.length);
  return (
    <dialog
      ref={ref}
      className="attachment-viewer"
      aria-label={t("Preview") + ": " + (a?.name || "")}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
        if (items.length < 2) return;
        const rtl = lang === "ar";
        if (e.key === (rtl ? "ArrowLeft" : "ArrowRight")) move(1);
        if (e.key === (rtl ? "ArrowRight" : "ArrowLeft")) move(-1);
      }}
    >
      <header className="viewer-bar">
        <span className="viewer-title">
          <strong>
            <bdi>{a?.name}</bdi>
          </strong>
          <small className="muted">
            {title ? <bdi>{title}</bdi> : null}
            {title ? " · " : ""}
            {a ? fileSize(a.size, lang) : ""}
            {items.length > 1 ? ` · ${index + 1} / ${items.length}` : ""}
          </small>
        </span>
        <span className="viewer-actions">
          {a && (
            <button
              type="button"
              className="button"
              onClick={() => downloadAttachment(mode, a)}
            >
              <Icon name="download" size={16} />
              {t("Download")}
            </button>
          )}
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label={t("Close")}
            autoFocus
          >
            <Icon name="close" />
          </button>
        </span>
      </header>
      <div className="viewer-stage">
        {failed ? (
          <Callout tone="error" title={t("This file can’t be shown")}>
            {t("It may have been removed. Try downloading it instead.")}
          </Callout>
        ) : !url ? (
          <div className="loader" aria-label={t("Loading…")} />
        ) : isImage(a.type) ? (
          <img src={url} alt={a.name} onError={onError} />
        ) : (
          <iframe src={url} title={a.name} />
        )}
        {items.length > 1 && (
          <>
            <button
              type="button"
              className="viewer-nav prev"
              onClick={() => move(-1)}
              aria-label={t("Previous")}
            >
              <Icon name="right" size={22} />
            </button>
            <button
              type="button"
              className="viewer-nav next"
              onClick={() => move(1)}
              aria-label={t("Next")}
            >
              <Icon name="right" size={22} />
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}
