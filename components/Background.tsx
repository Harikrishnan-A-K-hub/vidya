"use client";

import { useEffect, useState } from "react";

// Full-screen animated background. Plays an abstract looping video when the
// device/network allows, and always keeps a lightweight CSS aurora underneath
// as an instant-paint fallback (also used when the user prefers reduced motion).
export default function Background() {
  const [showVideo, setShowVideo] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    // Skip the heavy video on data-saver / very slow connections.
    const conn = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    const slow =
      conn?.saveData === true ||
      (conn?.effectiveType ? /2g/.test(conn.effectiveType) : false);
    if (!reduced && !slow) setShowVideo(true);
  }, []);

  return (
    <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden bg-[#0a0a18]">
      {/* CSS aurora fallback (always present under the video) */}
      <div className="absolute -top-40 -left-40 w-[34rem] h-[34rem] rounded-full bg-indigo-600/25 blur-3xl animate-[blob-float_18s_ease-in-out_infinite]" />
      <div className="absolute top-1/4 -right-48 w-[36rem] h-[36rem] rounded-full bg-violet-600/20 blur-3xl animate-[blob-float_24s_ease-in-out_infinite_reverse]" />
      <div className="absolute -bottom-48 left-1/4 w-[30rem] h-[30rem] rounded-full bg-fuchsia-600/15 blur-3xl animate-[blob-float_28s_ease-in-out_infinite]" />

      {/* Abstract looping video */}
      {showVideo && (
        <video
          className="absolute inset-0 w-full h-full object-cover opacity-70 transition-opacity duration-1000"
          src="/loop.mp4"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
        />
      )}

      {/* Dark wash + starfield so foreground text stays readable over the video */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0a0a18]/70 via-[#0a0a18]/60 to-[#0a0a18]/85" />
      <div
        className="absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(165,180,252,0.14) 1px, transparent 1px)",
          backgroundSize: "26px 26px",
        }}
      />
    </div>
  );
}
