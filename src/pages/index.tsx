"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

type YouTubePlayer = {
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;

  getDuration: () => number;
  getCurrentTime: () => number;

  getVideoUrl: () => string;
  getVideoEmbedCode: () => string;
  getVideoData: () => {
    video_id: string;
    author: string;
    title: string;
    video_quality: string;
  };
  videoTitle: string | null;

  getPlayerState: () => number;
  getPlaybackQuality: () => string;
  setPlaybackQuality: (quality: string) => void;
  getAvailableQualityLevels: () => string[];
  getPlaybackRate: () => number;
  setPlaybackRate: (rate: number) => void;

  getVolume: () => number;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;

  getPlaylist: () => string[];
  getPlaylistIndex: () => number;
  cuePlaylist: (
    playlist: string[],
    index?: number,
    startSeconds?: number
  ) => void;
  loadPlaylist: (
    playlist: string[],
    index?: number,
    startSeconds?: number
  ) => void;
  nextVideo: () => void;
  previousVideo: () => void;

  getVideoBytesLoaded: () => number;
  getVideoBytesTotal: () => number;
  getVideoLoadedFraction: () => number;

  isVideoInfoVisible: () => boolean;
  showVideoInfo: () => void;
  hideVideoInfo: () => void;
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

const AppleStyleYouTubePlayer = () => {
  const iframeRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const rafId = useRef<number | null>(null);
  const [isLandscape, setIsLandscape] = useState(
    window.matchMedia("(orientation: landscape)").matches
  );

  useEffect(() => {
    const onChange = (e: MediaQueryListEvent) => {
      setIsLandscape(e.matches);
    };
    const mql = window.matchMedia("(orientation: landscape)");
    mql.addEventListener("change", onChange);

    return () => {
      mql.removeEventListener("change", onChange);
    };
  }, []);
  // const [ready, setReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState<number | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [title, setTitle] = useState<string | null>(null);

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
          playlist: "L4p2gN2CzsA",
        },
        events: {
          onReady: (event) => {
            // setReady(true);
            setDuration(event.target.getDuration());
            setTitle(event.target.videoTitle);
            setCurrentTime(event.target.getCurrentTime());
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

  useEffect(() => {
    const updateTime = () => {
      if (playerRef.current && isPlaying) {
        setCurrentTime(playerRef.current.getCurrentTime());
        rafId.current = requestAnimationFrame(updateTime);
      }
    };

    if (isPlaying) {
      rafId.current = requestAnimationFrame(updateTime);
    } else if (rafId.current !== null) {
      cancelAnimationFrame(rafId.current);
      rafId.current = null;
    }

    return () => {
      if (rafId.current !== null) {
        cancelAnimationFrame(rafId.current);
      }
    };
  }, [isPlaying]);

  const togglePlay = () => {
    if (!playerRef.current) return;
    if (isPlaying) playerRef.current.pauseVideo();
    else playerRef.current.playVideo();
  };

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  if (!isLandscape) {
    return (
      <div
        style={{
          height: "100vh",
          width: "100vw",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          background: "black",
          color: "white",
          textAlign: "center",
          padding: 20,
        }}
      >
        Por favor gira tu dispositivo a orientación horizontal para continuar
      </div>
    );
  }
  return (
    <div className="relative flex flex-col bg-red-400 h-screen w-screen">
      <div ref={iframeRef} className="h-full w-full bg-black" />

      <div className="absolute inset-0 flex flex-col justify-end items-center p-4 bg-black/30 pointer-events-none">
        {duration !== null && (
          <div className="absolute top-2 right-2 bg-black/80 text-white text-sm px-3 py-1 rounded pointer-events-auto">
            Duración: {formatDuration(duration)}
          </div>
        )}

        <button
          onClick={togglePlay}
          className="mt-auto bg-white/20 text-white px-6 py-2 rounded-full border border-white/40 hover:bg-white/40 transition pointer-events-auto"
        >
          {isPlaying ? "⏸ Pausar" : "▶️ Reproducir"}
        </button>

        <div
          className="mt-2 text-white pointer-events-auto"
          aria-live="polite"
          aria-atomic="true"
        >
          {formatDuration(currentTime)}
        </div>

        <p className="capitalize mt-1 pointer-events-auto">{title}</p>
      </div>
    </div>
  );
};

const PreviewVideo = dynamic(Promise.resolve(AppleStyleYouTubePlayer), {
  ssr: false,
});

export default function Page() {
  return <PreviewVideo />;
}
