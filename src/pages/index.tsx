"use client";

import { useEffect, useRef, useState } from "react";

type YouTubePlayer = {
  playVideo: () => void;
  pauseVideo: () => void;
  getDuration: () => number;
};

type PlayerOptions = {
  videoId: string;
  playerVars?: {
    controls?: 0 | 1;
    modestbranding?: 0 | 1;
    rel?: 0 | 1;
    autoplay?: 0 | 1;
    loop?: 0 | 1;
    playlist?: string;
  };
  events?: {
    onReady?: (event: { target: YouTubePlayer }) => void;
    onStateChange?: (event: { data: number; target: YouTubePlayer }) => void;
  };
};

// Declarar solo lo necesario en `window`
declare global {
  interface Window {
    YT: {
      Player: new (
        elementId: string | HTMLElement,
        options: PlayerOptions
      ) => YouTubePlayer;
      PlayerState: {
        PLAYING: number;
      };
    };
    onYouTubeIframeAPIReady: () => void;
  }
}

export default function AppleStyleYouTubePlayer() {
  const iframeRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);

  const [ready, setReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState<number | null>(null);

  useEffect(() => {
    const loadYouTubeAPI = () => {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      document.body.appendChild(script);
    };

    const initPlayer = () => {
      if (!iframeRef.current) return;

      playerRef.current = new window.YT.Player(iframeRef.current, {
        videoId: "L4p2gN2CzsA",
        playerVars: {
          controls: 0,
          modestbranding: 1,
          rel: 0,
          autoplay: 1,
          loop: 1,
          playlist: "L4p2gN2CzsA", // necesario para loop
        },
        events: {
          onReady: (event) => {
            setReady(true);
            setDuration(event.target.getDuration());
          },
          onStateChange: (event) => {
            setIsPlaying(event.data === window.YT.PlayerState.PLAYING);
          },
        },
      });
    };

    if (!window.YT || !window.YT.Player) {
      loadYouTubeAPI();
      window.onYouTubeIframeAPIReady = initPlayer;
    } else {
      initPlayer();
    }
  }, []);

  const togglePlay = () => {
    if (!playerRef.current) return;
    if (isPlaying) {
      playerRef.current.pauseVideo();
    } else {
      playerRef.current.playVideo();
    }
  };

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="relative w-full max-w-2xl aspect-video mx-auto">
      <div ref={iframeRef} className="w-full h-full" />

      <div className="absolute inset-0 flex flex-col justify-end items-center p-4 bg-black/10 backdrop-blur-sm pointer-events-none">
        {duration !== null && (
          <div className="absolute top-2 right-2 bg-black/60 text-white text-sm px-3 py-1 rounded pointer-events-auto">
            Duración: {formatDuration(duration)}
          </div>
        )}

        <button
          onClick={togglePlay}
          className="mt-auto bg-white/10 text-white px-6 py-2 rounded-full border border-white/30 hover:bg-white/20 transition pointer-events-auto"
        >
          {isPlaying ? "⏸ Pausar" : "▶️ Reproducir"}
        </button>
      </div>
    </div>
  );
}
