"use client";

import { Slider } from "@/components/ui/slider";
import { YouTubeEmbed } from "@next/third-parties/google";
import dynamic from "next/dynamic";
import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";

import SeoComponent from "@/components/seo";
import { GetServerSideProps } from "next";
import { Inter } from "next/font/google";
const geistSans = Inter({
  variable: "--font-inter-sans",
  subsets: ["latin"],
});
const SEEK_SECONDS = 10;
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

function getYouTubeID(url: string) {
  const match = url.match(/(?:youtu\.be\/|v=)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}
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

export const delay = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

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

async function getYouTubeOEmbed(videoId: string) {
  try {
    const response = await fetch(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`
    );
    const data = await response.json();

    return {
      title: data.title,
      authorName: data.author_name,
      thumbnailUrl: data.thumbnail_url,
    };
  } catch (error) {
    console.error("Error fetching oEmbed data:", error);
    return null;
  }
}

function getYouTubeThumbnail(videoId: string, quality = "maxresdefault") {
  // const qualities = [
  //   "maxresdefault", // 1280x720
  //   "sddefault", // 640x480
  //   "hqdefault", // 480x360
  //   "mqdefault", // 320x180
  //   "default", // 120x90
  // ];

  return `https://img.youtube.com/vi/${videoId}/${quality}.jpg`;
}

type Props = {
  // Define los props que retornas
  videoId: string;
  thumbnailUrl: string;
  title: string;
  authorName: string;
};

// En tu componente Next.js
export const getServerSideProps: GetServerSideProps<Props> = async ({
  req,
}) => {
  const rawUrl = req.url ?? "";

  const ID = getYouTubeID(rawUrl);
  const videoID = typeof ID === "string" ? ID : "i-J5xW2ioHg";

  // const videoId = query.v || "defaultVideoId";
  const thumbnailUrl = getYouTubeThumbnail(videoID);
  const oEmbedData = await getYouTubeOEmbed(videoID);

  return {
    props: {
      videoId: videoID,
      thumbnailUrl,
      title: oEmbedData?.title || "Video sin título",
      authorName: oEmbedData?.authorName || "",
    },
  };
};

const AppleStyleYouTubePlayer = () => {
  const iframeRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const rafId = useRef<number | null>(null);
  const router = useRouter();

  const ID = router?.query?.v ?? getYouTubeID(router?.asPath);
  const videoID = typeof ID === "string" ? ID : "i-J5xW2ioHg";
  const [initialPreview, setinitialPreview] = useState(true);
  const [, setIsLandscape] = useState(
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
  const [ready, setReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showUI, setShowUI] = useState(true);
  const [duration, setDuration] = useState<number | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [title, setTitle] = useState<string | null>(null);
  // Agregar estos estados adicionales en tu componente
  const [volume, setVolume] = useState<number>(100); // Volumen inicial al 50%
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Función para cambiar el volumen
  const handleVolumeChange = (newVolume: number[]) => {
    const volumeValue = newVolume[0];
    setVolume(volumeValue);

    if (playerRef.current && ready) {
      playerRef.current.setVolume(volumeValue);

      // Si el volumen es 0, considerar como muted
      if (volumeValue === 0) {
        setIsMuted(true);
      } else if (isMuted) {
        setIsMuted(false);
      }
    }
  };

  // Función para mutear/desmutear
  const toggleMute = () => {
    if (!playerRef.current || !ready) return;

    if (isMuted) {
      playerRef.current.unMute();
      setIsMuted(false);
      // Restaurar el volumen anterior si era 0
      if (volume === 0) {
        setVolume(50);
        playerRef.current.setVolume(50);
      }
    } else {
      playerRef.current.mute();
      setIsMuted(true);
    }
  };
  const loadYouTubeAPI = () => {
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    document.body.appendChild(script);
  };

  const initPlayer = () => {
    if (!iframeRef.current) return;

    playerRef.current = new window.YT.Player(iframeRef.current, {
      videoId: videoID,
      playerVars: {
        controls: 0,
        modestbranding: 1,
        rel: 0,
        autoplay: 0,
        loop: 1,
        playlist: videoID,
      },
      events: {
        onReady: (event) => {
          setReady(true);
          setDuration(event.target.getDuration());
          setTitle(event.target.videoTitle);
          setCurrentTime(event.target.getCurrentTime());

          // Obtener volumen inicial
          const initialVolume = event.target.getVolume();
          setVolume(initialVolume);
          setIsMuted(event.target.isMuted());
        },
        onStateChange: (event) => {
          setIsPlaying(event.data === window.YT.PlayerState.PLAYING);
        },
      },
    });
  };
  useEffect(() => {
    if (!window.YT || !window.YT.Player) {
      loadYouTubeAPI();
      window.onYouTubeIframeAPIReady = initPlayer;
    } else {
      initPlayer();
    }
  }, [videoID]);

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

  const togglePlay = async () => {
    if (!playerRef.current) return;
    if (!ready) return;
    if (isPlaying) playerRef.current.pauseVideo();
    else playerRef.current.playVideo();
    if (initialPreview === true) {
      await delay(500);
      setinitialPreview(false);
    }
  };
  const handleSeek = (value: number[]) => {
    const newTime = value[0];

    if (playerRef.current && ready) {
      playerRef.current.seekTo(newTime, true); // true para que lo haga de inmediato
      setCurrentTime(newTime);
      setinitialPreview(false);
    }
  };

  return (
    <div
      className={`${geistSans.className} relative flex flex-col h-dvh w-dvw`}
    >
      <div
        ref={iframeRef}
        className="h-dvh w-dvw bg-black select-none pointer-events-none"
      />
      {initialPreview ? (
        <div className="absolute flex flex-col bg-black w-full h-dvh">
          <style>{`
        lite-youtube {
          max-width: 100% !important;
          width: 100vw !important;
          height: 100vh !important;
        }
        lite-youtube iframe {
          width: 100% !important;
          height: 100% !important;
        }
      `}</style>

          <div
            style={{
              zIndex: 0,
              width: "100%",
            }}
          >
            <YouTubeEmbed
              videoid={videoID}
              params="controls=0&modestbranding=1&rel=0"
              style="width: 100vw; height: 100vh; border: none; display: block; pointer-events: none"
            />
          </div>
        </div>
      ) : null}
      <div
        className={
          showUI
            ? "absolute inset-0 z-40 flex flex-col h-full justify-between items-start p-4 bg-black/10"
            : "absolute inset-0 z-40 flex flex-col h-full justify-between items-center p-4"
        }
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            setShowUI((prev) => !prev);
          }
        }}
      >
        {showUI ? (
          <>
            <div
              id="header"
              className="flex flex-row justify-between w-full "
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  setShowUI((prev) => !prev);
                }
              }}
            >
              <section className="  top-10  h-[54px]  left-10 flex flex-row gap-4">
                <button
                  onClick={() => {
                    setShowUI((prev) => !prev);
                  }}
                  className="glass bg-white/20 text-white p-4 flex justify-center items-center rounded-full border border-white/40 hover:bg-white/40 transition pointer-events-auto"
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 55 55"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="scale-140"
                  >
                    <path
                      d="M27.5 30.7077L16.2708 41.9368C15.8507 42.357 15.316 42.5671 14.6667 42.5671C14.0174 42.5671 13.4826 42.357 13.0625 41.9368C12.6424 41.5167 12.4323 40.982 12.4323 40.3327C12.4323 39.6834 12.6424 39.1487 13.0625 38.7285L24.2917 27.4993L13.0625 16.2702C12.6424 15.85 12.4323 15.3153 12.4323 14.666C12.4323 14.0167 12.6424 13.482 13.0625 13.0618C13.4826 12.6417 14.0174 12.4316 14.6667 12.4316C15.316 12.4316 15.8507 12.6417 16.2708 13.0618L27.5 24.291L38.7292 13.0618C39.1493 12.6417 39.684 12.4316 40.3333 12.4316C40.9826 12.4316 41.5174 12.6417 41.9375 13.0618C42.3576 13.482 42.5677 14.0167 42.5677 14.666C42.5677 15.3153 42.3576 15.85 41.9375 16.2702L30.7083 27.4993L41.9375 38.7285C42.3576 39.1487 42.5677 39.6834 42.5677 40.3327C42.5677 40.982 42.3576 41.5167 41.9375 41.9368C41.5174 42.357 40.9826 42.5671 40.3333 42.5671C39.684 42.5671 39.1493 42.357 38.7292 41.9368L27.5 30.7077Z"
                      fill="white"
                    />
                  </svg>
                </button>
                <div className="glass hidden sm:hidden [@media(orientation:landscape)]:flex  lg:flex bg-white/20 text-white px-5 gap-4  justify-between items-center rounded-full border border-white/40 hover:bg-white/40 transition pointer-events-auto">
                  <button className="flex justify-center items-center rounded-full  transition">
                    <svg
                      width="33"
                      height="33"
                      viewBox="0 0 33 33"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M25.5 17.625H17.25C16.4216 17.625 15.75 18.2966 15.75 19.125V23.625C15.75 24.4534 16.4216 25.125 17.25 25.125H25.5C26.3284 25.125 27 24.4534 27 23.625V19.125C27 18.2966 26.3284 17.625 25.5 17.625Z"
                        fill="white"
                      />
                      <path
                        d="M13.5 11.624V14.3135L10.2802 11.0938L9.21974 12.1543L12.4395 15.374H9.74999V16.874H15V11.624H13.5Z"
                        fill="white"
                      />
                      <path
                        d="M14.25 20.6231H7.5C7.10218 20.6231 6.72064 20.465 6.43934 20.1837C6.15804 19.9024 6 19.5209 6 19.1231V9.37305C6 8.97522 6.15804 8.59369 6.43934 8.31239C6.72064 8.03108 7.10218 7.87305 7.5 7.87305H24C24.3978 7.87305 24.7794 8.03108 25.0607 8.31239C25.342 8.59369 25.5 8.97522 25.5 9.37305V16.1231H24V9.37305H7.5V19.1231H14.25V20.6231Z"
                        fill="white"
                      />
                    </svg>
                  </button>
                  <button className="flex justify-center items-center rounded-full  transition">
                    <svg
                      width="33"
                      height="33"
                      viewBox="0 0 33 33"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M9.04301 9.32787L23.8889 9.4268V20.3772H20.7222V22.4282H26V7.55859H7V22.4282H12.2778V20.3772H9.11111L9.04301 9.32787Z"
                        fill="white"
                      />
                      <path
                        d="M20.7542 25.4427L16.2107 18.834L11.6673 25.4427H20.7542Z"
                        fill="white"
                      />
                    </svg>
                  </button>
                  <button className="flex justify-center items-center rounded-full  transition">
                    <svg
                      width="33"
                      height="33"
                      viewBox="0 0 33 33"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M15.7488 6.30743C15.9481 6.11058 16.2183 6 16.5 6C16.7817 6 17.0519 6.11058 17.2512 6.30743L20.4387 9.45746C20.6322 9.6555 20.7393 9.92073 20.7369 10.196C20.7345 10.4714 20.6227 10.7347 20.4257 10.9294C20.2287 11.1241 19.9623 11.2345 19.6837 11.2369C19.4051 11.2393 19.1367 11.1334 18.9363 10.9422L17.5625 9.58451V19.6499C17.5625 19.9284 17.4506 20.1955 17.2513 20.3924C17.052 20.5893 16.7818 20.6999 16.5 20.6999C16.2182 20.6999 15.948 20.5893 15.7487 20.3924C15.5494 20.1955 15.4375 19.9284 15.4375 19.6499V9.58451L14.0637 10.9422C13.8633 11.1334 13.5949 11.2393 13.3163 11.2369C13.0377 11.2345 12.7713 11.1241 12.5743 10.9294C12.3773 10.7347 12.2655 10.4714 12.2631 10.196C12.2607 9.92073 12.3678 9.6555 12.5613 9.45746L15.7488 6.30743ZM8 15.4499C8 14.8929 8.22388 14.3588 8.6224 13.9649C9.02091 13.5711 9.56141 13.3499 10.125 13.3499H12.25C12.5318 13.3499 12.802 13.4605 13.0013 13.6574C13.2006 13.8543 13.3125 14.1214 13.3125 14.3999C13.3125 14.6783 13.2006 14.9454 13.0013 15.1423C12.802 15.3393 12.5318 15.4499 12.25 15.4499H10.125V24.9H22.875V15.4499H20.75C20.4682 15.4499 20.198 15.3393 19.9987 15.1423C19.7994 14.9454 19.6875 14.6783 19.6875 14.3999C19.6875 14.1214 19.7994 13.8543 19.9987 13.6574C20.198 13.4605 20.4682 13.3499 20.75 13.3499H22.875C23.4386 13.3499 23.9791 13.5711 24.3776 13.9649C24.7761 14.3588 25 14.8929 25 15.4499V24.9C25 25.4569 24.7761 25.9911 24.3776 26.3849C23.9791 26.7787 23.4386 27 22.875 27H10.125C9.56141 27 9.02091 26.7787 8.6224 26.3849C8.22388 25.9911 8 25.4569 8 24.9V15.4499Z"
                        fill="white"
                      />
                    </svg>
                  </button>
                </div>
              </section>
              <section className="  top-10 right-10">
                <div className="glass bg-white/20 h-[54px] min-w-[13rem] p-2 text-white px-5 gap-4 flex justify-between items-center rounded-full border border-white/40 hover:bg-white/40 transition pointer-events-auto">
                  <Slider
                    value={[isMuted ? 0 : volume]}
                    max={100}
                    step={1}
                    onValueChange={handleVolumeChange}
                    className="flex-1"
                  />
                  <button
                    onClick={toggleMute}
                    className="flex justify-center items-center rounded-full transition"
                  >
                    {isMuted || volume === 0 ? (
                      // Ícono de volumen mutado
                      <svg
                        width="33"
                        height="33"
                        viewBox="0 0 33 33"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        className="scale-120"
                      >
                        <path
                          d="M5.71726 19.1534C5.23611 18.3519 4.98193 17.4346 4.98193 16.4997C4.98193 15.5648 5.23611 14.6475 5.71726 13.8459C5.86513 13.5991 6.063 13.386 6.29814 13.2203C6.53329 13.0545 6.80051 12.9398 7.08264 12.8834L9.41051 12.4173C9.54934 12.3898 9.67455 12.3156 9.76527 12.2069L12.6088 8.7928C14.234 6.8403 15.048 5.86543 15.7726 6.12805C16.4973 6.39068 16.5 7.66118 16.5 10.2022V22.7999C16.5 25.3396 16.5 26.6087 15.774 26.8727C15.0494 27.1339 14.2354 26.1591 12.6101 24.2079L9.76251 20.7924C9.67215 20.6841 9.54747 20.6098 9.40914 20.5821L7.08126 20.1159C6.79914 20.0596 6.53191 19.9449 6.29677 19.7791C6.06162 19.6133 5.86513 19.4002 5.71726 19.1534Z"
                          fill="white"
                        />
                        {/* Línea de mute */}
                        <path
                          d="M22 10L28 22M28 10L22 22"
                          stroke="white"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                    ) : (
                      // Tu ícono de volumen actual
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 33 33"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        className="scale-120"
                      >
                        <path
                          d="M5.71726 19.1534C5.23611 18.3519 4.98193 17.4346 4.98193 16.4997C4.98193 15.5648 5.23611 14.6475 5.71726 13.8459C5.86513 13.5991 6.063 13.386 6.29814 13.2203C6.53329 13.0545 6.80051 12.9398 7.08264 12.8834L9.41051 12.4173C9.54934 12.3898 9.67455 12.3156 9.76527 12.2069L12.6088 8.7928C14.234 6.8403 15.048 5.86543 15.7726 6.12805C16.4973 6.39068 16.5 7.66118 16.5 10.2022V22.7999C16.5 25.3396 16.5 26.6087 15.774 26.8727C15.0494 27.1339 14.2354 26.1591 12.6101 24.2079L9.76251 20.7924C9.67215 20.6841 9.54747 20.6098 9.40914 20.5821L7.08126 20.1159C6.79914 20.0596 6.53191 19.9449 6.29677 19.7791C6.06162 19.6133 5.86513 19.4002 5.71726 19.1534Z"
                          fill="white"
                        />
                        {volume > 50 && (
                          <>
                            <path
                              d="M22.8462 10.1543C24.4632 11.9194 25.3757 14.3107 25.3846 16.807C25.3935 19.3034 24.4982 21.7024 22.8939 23.4812"
                              stroke="white"
                              strokeWidth="2"
                              strokeLinecap="round"
                            />
                            <path
                              d="M26 9C27.9111 11.1191 28.9894 13.9901 28.9999 16.9871C29.0105 19.9842 27.9524 22.8644 26.0563 25"
                              stroke="white"
                              strokeWidth="2"
                              strokeLinecap="round"
                            />
                          </>
                        )}
                        {volume > 20 && (
                          <path
                            d="M20 12C21.274 13.192 21.9929 14.8069 21.9999 16.4928C22.007 18.1786 21.3016 19.7987 20.0376 21"
                            stroke="white"
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                        )}
                      </svg>
                    )}
                  </button>
                </div>
              </section>
            </div>

            <div
              id="play-pause"
              className="flex flex-row w-full justify-center gap-12 mt-6"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  setShowUI((prev) => !prev);
                }
              }}
            >
              <button
                id="control-before-10-seconds"
                onClick={() => {
                  if (playerRef.current && ready) {
                    playerRef.current.seekTo(currentTime - SEEK_SECONDS, true);
                    setinitialPreview(false);
                  }
                }}
                className="glass bg-white/20 text-white p-4 flex justify-center items-center rounded-full border border-white/40 hover:bg-white/40 transition pointer-events-auto"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 53 53"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    fill-rule="evenodd"
                    clip-rule="evenodd"
                    d="M25.0072 3.69831C25.1423 3.41715 25.3542 3.1799 25.6183 3.01385C25.8824 2.84781 26.188 2.75973 26.5 2.75977C39.6109 2.75977 50.2396 13.3885 50.2396 26.4993C50.2396 39.6102 39.6109 50.2389 26.5 50.2389C13.3891 50.2389 2.76041 39.6102 2.76041 26.4993C2.76041 16.7606 8.62353 8.39764 17.0042 4.73622C17.2046 4.64127 17.422 4.58753 17.6436 4.5782C17.8652 4.56887 18.0864 4.60414 18.2941 4.68192C18.5018 4.7597 18.6918 4.8784 18.8527 5.03098C19.0137 5.18356 19.1424 5.36692 19.2311 5.57017C19.3199 5.77342 19.3669 5.99243 19.3694 6.2142C19.3719 6.43597 19.3299 6.65599 19.2458 6.8612C19.1617 7.06641 19.0372 7.25264 18.8797 7.40883C18.7223 7.56503 18.535 7.688 18.3292 7.77047C13.8437 9.72704 10.2097 13.2288 8.08839 17.6387C5.96703 22.0486 5.49928 27.0735 6.77025 31.7991C8.04121 36.5248 10.9664 40.6371 15.0137 43.388C19.0609 46.1388 23.9612 47.3453 28.8229 46.788C33.6846 46.2306 38.1847 43.9464 41.5044 40.351C44.8241 36.7556 46.7428 32.088 46.9113 27.1973C47.0798 22.3066 45.4871 17.5179 42.4227 13.7026C39.3584 9.88718 35.0262 7.29864 30.2144 6.40793L32.2107 8.90335C32.4851 9.24656 32.6119 9.68472 32.5633 10.1214C32.5146 10.5581 32.2945 10.9576 31.9513 11.232C31.608 11.5064 31.1699 11.6332 30.7332 11.5846C30.2965 11.5359 29.897 11.3158 29.6226 10.9726L25.2059 5.45172C25.0109 5.20791 24.8887 4.91393 24.8536 4.60369C24.8184 4.29345 24.8716 3.97959 25.0072 3.69831ZM22.7988 17.2773C23.0804 17.4122 23.3181 17.6239 23.4845 17.8881C23.651 18.1522 23.7394 18.458 23.7396 18.7702V34.2285C23.7396 34.6678 23.5651 35.0891 23.2545 35.3997C22.9439 35.7103 22.5226 35.8848 22.0833 35.8848C21.6441 35.8848 21.2228 35.7103 20.9122 35.3997C20.6016 35.0891 20.4271 34.6678 20.4271 34.2285V22.2152L17.5982 24.4809C17.255 24.7556 16.8167 24.8827 16.3798 24.8343C15.9429 24.7858 15.5431 24.5658 15.2684 24.2226C14.9937 23.8793 14.8666 23.4411 14.9151 23.0042C14.9635 22.5672 15.1836 22.1675 15.5268 21.8928L21.0476 17.4761C21.2914 17.2811 21.5854 17.1589 21.8956 17.1238C22.2059 17.0886 22.5175 17.1418 22.7988 17.2773ZM31.4687 20.4264C30.8831 20.4264 30.3214 20.6591 29.9072 21.0732C29.4931 21.4874 29.2604 22.0491 29.2604 22.6348V30.3639C29.2604 30.9496 29.4931 31.5113 29.9072 31.9255C30.3214 32.3396 30.8831 32.5723 31.4687 32.5723C32.0544 32.5723 32.6161 32.3396 33.0303 31.9255C33.4444 31.5113 33.6771 30.9496 33.6771 30.3639V22.6348C33.6771 22.0491 33.4444 21.4874 33.0303 21.0732C32.6161 20.6591 32.0544 20.4264 31.4687 20.4264ZM25.9479 22.6348C25.9479 21.1705 26.5296 19.7663 27.5649 18.7309C28.6003 17.6956 30.0045 17.1139 31.4687 17.1139C32.933 17.1139 34.3372 17.6956 35.3726 18.7309C36.4079 19.7663 36.9896 21.1705 36.9896 22.6348V30.3639C36.9896 31.8281 36.4079 33.2324 35.3726 34.2677C34.3372 35.3031 32.933 35.8848 31.4687 35.8848C30.0045 35.8848 28.6003 35.3031 27.5649 34.2677C26.5296 33.2324 25.9479 31.8281 25.9479 30.3639V22.6348Z"
                    fill="white"
                  />
                </svg>
              </button>
              <button
                id="control-play-pause"
                onClick={togglePlay}
                className="glass bg-white/20 scale-160 text-white p-4 flex justify-center items-center rounded-full border border-white/40 hover:bg-white/40 transition pointer-events-auto"
              >
                {isPlaying ? (
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 48 54"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M1.5 51V3C1.5 2.40326 1.73705 1.83097 2.15901 1.40901C2.58097 0.987053 3.15326 0.75 3.75 0.75H14.25C14.8467 0.75 15.419 0.987053 15.841 1.40901C16.2629 1.83097 16.5 2.40326 16.5 3V51C16.5 51.5967 16.2629 52.169 15.841 52.591C15.419 53.0129 14.8467 53.25 14.25 53.25H3.75C3.15326 53.25 2.58097 53.0129 2.15901 52.591C1.73705 52.169 1.5 51.5967 1.5 51ZM31.5 51V3C31.5 2.40326 31.7371 1.83097 32.159 1.40901C32.581 0.987053 33.1533 0.75 33.75 0.75H44.25C44.8467 0.75 45.419 0.987053 45.841 1.40901C46.2629 1.83097 46.5 2.40326 46.5 3V51C46.5 51.5967 46.2629 52.169 45.841 52.591C45.419 53.0129 44.8467 53.25 44.25 53.25H33.75C33.1533 53.25 32.581 53.0129 32.159 52.591C31.7371 52.169 31.5 51.5967 31.5 51Z"
                      fill="white"
                      stroke="white"
                      strokeWidth="1.5"
                    />
                  </svg>
                ) : (
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M6.906 4.53702C6.81491 4.48301 6.71114 4.45407 6.60524 4.45315C6.49934 4.45222 6.39508 4.47934 6.30306 4.53175C6.21104 4.58417 6.13452 4.66 6.0813 4.75155C6.02807 4.84311 6.00002 4.94712 6 5.05302V18.947C6.00002 19.0529 6.02807 19.1569 6.0813 19.2485C6.13452 19.34 6.21104 19.4159 6.30306 19.4683C6.39508 19.5207 6.49934 19.5478 6.60524 19.5469C6.71114 19.546 6.81491 19.517 6.906 19.463L18.629 12.516C18.7185 12.4629 18.7927 12.3874 18.8442 12.2969C18.8957 12.2064 18.9228 12.1041 18.9228 12C18.9228 11.8959 18.8957 11.7936 18.8442 11.7031C18.7927 11.6127 18.7185 11.5371 18.629 11.484L6.906 4.53702Z"
                      fill="white"
                      stroke="white"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
              <button
                id="control-after-10-seconds"
                onClick={() => {
                  if (playerRef.current && ready) {
                    playerRef.current.seekTo(currentTime + SEEK_SECONDS, true);
                    setinitialPreview(false);
                  }
                }}
                className="glass bg-white/20 text-white p-4 flex justify-center items-center rounded-full border border-white/40 hover:bg-white/40 transition pointer-events-auto"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 56 56"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    fill-rule="evenodd"
                    clip-rule="evenodd"
                    d="M23.4438 16.9822C23.7727 17.1404 24.0502 17.3882 24.2445 17.6971C24.4387 18.0061 24.5417 18.3636 24.5417 18.7286V36.8119C24.5417 37.3258 24.3376 37.8186 23.9742 38.1819C23.6109 38.5453 23.1181 38.7494 22.6042 38.7494C22.0903 38.7494 21.5975 38.5453 21.2342 38.1819C20.8708 37.8186 20.6667 37.3258 20.6667 36.8119V22.7586L17.3574 25.4091C17.1586 25.568 16.9305 25.6862 16.686 25.757C16.4415 25.8278 16.1855 25.8497 15.9325 25.8215C15.6796 25.7933 15.4346 25.7156 15.2117 25.5927C14.9888 25.4699 14.7923 25.3043 14.6333 25.1055C14.4744 24.9067 14.3562 24.6786 14.2854 24.4341C14.2146 24.1896 14.1927 23.9336 14.2209 23.6806C14.2778 23.1697 14.5354 22.7024 14.9369 22.3814L21.3952 17.2147C21.6802 16.9871 22.0236 16.8445 22.386 16.8034C22.7484 16.7622 23.115 16.8242 23.4438 16.9822ZM33.5834 20.6661C32.8982 20.6661 32.2411 20.9382 31.7567 21.4227C31.2722 21.9072 31 22.5643 31 23.2494V32.2911C31 32.9762 31.2722 33.6333 31.7567 34.1178C32.2411 34.6022 32.8982 34.8744 33.5834 34.8744C34.2685 34.8744 34.9256 34.6022 35.4101 34.1178C35.8945 33.6333 36.1667 32.9762 36.1667 32.2911V23.2494C36.1667 22.5643 35.8945 21.9072 35.4101 21.4227C34.9256 20.9382 34.2685 20.6661 33.5834 20.6661ZM27.125 23.2494C27.125 21.5365 27.8055 19.8938 29.0166 18.6827C30.2278 17.4715 31.8705 16.7911 33.5834 16.7911C35.2962 16.7911 36.9389 17.4715 38.1501 18.6827C39.3613 19.8938 40.0417 21.5365 40.0417 23.2494V32.2911C40.0417 34.0039 39.3613 35.6466 38.1501 36.8578C36.9389 38.069 35.2962 38.7494 33.5834 38.7494C31.8705 38.7494 30.2278 38.069 29.0166 36.8578C27.8055 35.6466 27.125 34.0039 27.125 32.2911V23.2494Z"
                    fill="white"
                  />
                  <path
                    fill-rule="evenodd"
                    clip-rule="evenodd"
                    d="M29.5172 1.09792C29.359 0.76902 29.1112 0.491474 28.8023 0.297236C28.4933 0.102997 28.1358 -3.63416e-05 27.7708 9.61549e-09C25.8695 0.00344445 24.0181 0.188583 22.2167 0.555417C9.54542 3.12842 0 14.3323 0 27.7708C0 43.1081 12.4336 55.5417 27.7708 55.5417C43.1081 55.5417 55.5417 43.1081 55.5417 27.7708C55.5417 16.3783 48.6829 6.59525 38.8792 2.31208C38.4117 2.12484 37.8898 2.12694 37.4238 2.31794C36.9579 2.50893 36.5847 2.87382 36.3831 3.33529C36.1816 3.79676 36.1677 4.31855 36.3443 4.79012C36.5209 5.26169 36.8741 5.64599 37.3292 5.86158C41.2774 7.58471 44.6863 10.3431 47.1953 13.8448C49.7043 17.3466 51.22 21.4615 51.5821 25.754C51.9442 30.0466 51.1391 34.3572 49.2521 38.2298C47.3651 42.1023 44.4664 45.3928 40.8626 47.7529C37.2588 50.113 33.0841 51.455 28.7801 51.637C24.4761 51.8189 20.203 50.834 16.4129 48.7865C12.6228 46.7389 9.4567 43.7049 7.2496 40.0054C5.0425 36.306 3.87651 32.0787 3.875 27.7708C3.87579 22.6738 5.50548 17.7104 8.52623 13.605C11.547 9.49956 15.8007 6.46693 20.6667 4.94967V8.39583C20.6662 8.79764 20.7906 9.18966 21.0228 9.51761C21.2549 9.84557 21.5833 10.0932 21.9624 10.2263C22.3415 10.3594 22.7527 10.3713 23.1389 10.2605C23.5251 10.1496 23.8672 9.92136 24.118 9.60742L29.2847 3.14908C29.5128 2.86386 29.6557 2.51996 29.6968 2.15704C29.738 1.79412 29.6757 1.42697 29.5172 1.09792Z"
                    fill="white"
                  />
                </svg>
              </button>
            </div>
            <div className="flex flex-col w-full gap-6 pb-4">
              <header
                className="flex [@media(orientation:portrait)]:flex-col [@media(orientation:landscape)]:flex-row [@media(orientation:landscape)]:justify-between justify-between flex-wrap gap-4 sm:justify-end lg:justify-between"
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    setShowUI((prev) => !prev);
                  }
                }}
              >
                <div>
                  <p className="text-white">YouTube Liquid Glass</p>
                  <h1 className="font-bold text-xl text-white">{title}</h1>
                </div>
                <div className="glass w-fit bg-white/20  h-[54px] min-w-[12rem]  p-2 text-white px-5 gap-4 flex justify-between items-center rounded-full border border-white/40 hover:bg-white/40 transition pointer-events-auto">
                  <svg
                    width="25"
                    height="25"
                    viewBox="0 0 33 33"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M12.375 30.25C12.0103 30.25 11.6606 30.1051 11.4027 29.8473C11.1449 29.5894 11 29.2397 11 28.875V24.75H5.5C4.77065 24.75 4.07118 24.4603 3.55546 23.9445C3.03973 23.4288 2.75 22.7293 2.75 22V5.5C2.75 4.77065 3.03973 4.07118 3.55546 3.55546C4.07118 3.03973 4.77065 2.75 5.5 2.75H27.5C28.2293 2.75 28.9288 3.03973 29.4445 3.55546C29.9603 4.07118 30.25 4.77065 30.25 5.5V22C30.25 22.7293 29.9603 23.4288 29.4445 23.9445C28.9288 24.4603 28.2293 24.75 27.5 24.75H19.1125L14.025 29.8512C13.75 30.1125 13.4062 30.25 13.0625 30.25H12.375ZM13.75 22V26.235L17.985 22H27.5V5.5H5.5V22H13.75ZM8.25 9.625H24.75V12.375H8.25V9.625ZM8.25 15.125H20.625V17.875H8.25V15.125Z"
                      fill="white"
                    />
                  </svg>
                  <svg
                    width="25"
                    height="25"
                    viewBox="0 0 33 33"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M3.78125 13.665V19.3355M8.86875 9.41217V23.5884M13.9562 4.45117V28.5494M19.0438 9.8068V23.1938M24.1312 13.1535V19.847M29.2188 15.0827V17.9179"
                      stroke="white"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <svg
                    width="25"
                    height="25"
                    viewBox="0 0 33 33"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M21.0182 14.9466L17.9566 19.8128C17.8314 19.9864 17.6791 20.1387 17.5055 20.264C17.0864 20.5563 16.5689 20.6716 16.0654 20.5848C15.5619 20.498 15.1129 20.2161 14.8159 19.8003C14.5189 19.3845 14.3979 18.8684 14.4791 18.3639C14.5603 17.8594 14.8371 17.4073 15.2496 17.1058L20.1158 14.0442C20.2264 13.9671 20.358 13.9258 20.4929 13.9258C20.6277 13.9258 20.7593 13.9671 20.8699 14.0442C21.0088 14.1445 21.1024 14.2957 21.1302 14.4648C21.158 14.6339 21.1177 14.8071 21.0182 14.9466Z"
                      fill="white"
                    />
                    <path
                      d="M16.5 4.125C8.52716 4.125 2.06251 10.5832 2.06251 18.5561C2.05762 22.0835 3.34902 25.4898 5.69123 28.1273C5.76212 28.2047 5.82658 28.282 5.89748 28.3529C6.05 28.5181 6.23515 28.6497 6.4412 28.7395C6.64725 28.8294 6.86971 28.8755 7.0945 28.8749C7.31928 28.8743 7.54149 28.827 7.74706 28.736C7.95262 28.6451 8.13706 28.5124 8.28869 28.3465C9.3338 27.2107 10.6032 26.3041 12.0165 25.684C13.4299 25.0638 14.9566 24.7437 16.5 24.7437C18.0435 24.7437 19.5701 25.0638 20.9835 25.684C22.3969 26.3041 23.6662 27.2107 24.7113 28.3465C24.863 28.5124 25.0474 28.6451 25.253 28.736C25.4585 28.827 25.6808 28.8743 25.9055 28.8749C26.1303 28.8755 26.3528 28.8294 26.5588 28.7395C26.7649 28.6497 26.95 28.5181 27.1026 28.3529L27.3088 28.1273C29.651 25.4898 30.9424 22.0835 30.9375 18.5561C30.9375 10.5832 24.4729 4.125 16.5 4.125Z"
                      stroke="white"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M16.5 8.25V10.3125M26.8125 18.5625H24.75M8.25 18.5625H6.1875M10.6663 12.7288L9.20777 11.2703M22.3337 12.7288L23.7922 11.2703"
                      stroke="white"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </header>
              <div className="w-full cursor-pointer">
                <Slider
                  value={[currentTime]}
                  max={Number(duration)}
                  step={1}
                  onValueChange={handleSeek}
                />
              </div>
              <div
                className="flex flex-row gap-4 w-fit"
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    setShowUI((prev) => !prev);
                  }
                }}
              >
                <div className="glass bg-white/20  h-[40px] w-fit  p-2 text-white px-5 gap-4 flex justify-between items-center rounded-full border border-white/40 hover:bg-white/40 transition pointer-events-auto">
                  <p className="text-sm">Info</p>
                </div>
                <div className="glass bg-white/20  h-[40px] w-fit  p-2 text-white px-5 gap-4 flex justify-between items-center rounded-full border border-white/40 hover:bg-white/40 transition pointer-events-auto">
                  <p className="text-sm">InSight</p>
                </div>
                <div className="glass bg-white/20  h-[40px] w-fit  p-2 text-white px-5 gap-4 flex justify-between items-center rounded-full border border-white/40 hover:bg-white/40 transition pointer-events-auto">
                  <p className="text-sm">Continue Watching</p>
                </div>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
};

const PreviewVideo = dynamic(Promise.resolve(AppleStyleYouTubePlayer), {
  ssr: false,
});

export default function Page(props: Props) {
  return (
    <>
      <SeoComponent
        title={`${props?.title} with Liquid Glass Effect`}
        image={props?.thumbnailUrl}
        content={`liquid glass, YouTube visual effects, ${props?.authorName}, ${props?.title}`}
        description={`Watch how ${props?.authorName} transforms "${props?.title}" into a visually stunning journey using Liquid Glass.`}
      />

      <PreviewVideo />
    </>
  );
}
