"use client";

import { useState } from "react";

const VIDEO_ID = "4_AgdJE_hkw";

/** Thumbnail first; the YouTube player loads only when someone presses play. */
export function VideoDemo() {
  const [playing, setPlaying] = useState(false);
  return (
    <div className="glass ticks relative overflow-hidden p-1.5">
      <div className="relative aspect-video overflow-hidden rounded-[4px] bg-black">
        {playing ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&rel=0&modestbranding=1`}
            title="Leash video demo"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="group absolute inset-0 h-full w-full cursor-pointer"
            aria-label="Play the Leash video demo"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/demo-thumb.jpg" alt="" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]" />
            <span className="absolute inset-0 bg-black/10 transition group-hover:bg-black/0" />
            <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-accent text-white shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition group-hover:scale-110 sm:h-20 sm:w-20">
              <svg viewBox="0 0 24 24" className="ml-1 h-7 w-7 sm:h-8 sm:w-8" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.53.85l10.2-6.5a1 1 0 0 0 0-1.7L9.53 4.65A1 1 0 0 0 8 5.5Z" /></svg>
            </span>
          </button>
        )}
        <span className={`pointer-events-none absolute left-3 top-3 transition-opacity ${playing ? "opacity-0" : ""} inline-flex items-center gap-2 rounded-[3px] bg-accent px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-white shadow-md`}>
          <span className="h-1.5 w-1.5 rounded-full bg-white" />
          Video demo
        </span>
      </div>
    </div>
  );
}
