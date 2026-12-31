"use client";

import Image from "next/image";
import { useRef, type MouseEvent } from "react";

type Props = {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  fill?: boolean;
  priority?: boolean;
  sizes?: string;
  unoptimized?: boolean;
};

export function BlogImageLightbox({
  src,
  alt,
  width = 1200,
  height = 675,
  fill = false,
  priority = false,
  sizes = "100vw",
  unoptimized = false,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const label = alt.trim() ? `Perbesar gambar: ${alt}` : "Perbesar gambar";

  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) dialogRef.current?.close();
  }

  return (
    <>
      <button
        className="blog-image-zoom-trigger"
        type="button"
        aria-label={label}
        onClick={() => dialogRef.current?.showModal()}
      >
        <Image
          src={src}
          alt={alt}
          {...(fill ? { fill: true } : { width, height })}
          priority={priority}
          sizes={sizes}
          unoptimized={unoptimized}
        />
        <span className="blog-image-zoom-label" aria-hidden="true">Perbesar ↗</span>
      </button>

      <dialog
        ref={dialogRef}
        className="blog-image-dialog"
        aria-label={alt.trim() ? `Tampilan gambar: ${alt}` : "Tampilan gambar"}
        onClick={closeOnBackdrop}
      >
        <button
          className="blog-image-dialog-close"
          type="button"
          aria-label="Tutup gambar"
          onClick={() => dialogRef.current?.close()}
        >
          <span aria-hidden="true">×</span>
          <span>Tutup</span>
        </button>
        <div className="blog-image-dialog-image">
          <Image
            src={src}
            alt={alt}
            fill
            sizes="94vw"
            unoptimized={unoptimized}
          />
        </div>
      </dialog>
    </>
  );
}
