"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";

import { AgencySealIcon } from "@/components/home/AgencySealIcon";
import {
  HOME_AGENCY_OPTIONS,
  type HomeAgencyOption,
} from "@/components/home/agency-home-options";
import { YouTubeEmbed } from "@/components/videos/YouTubeEmbed";

type AgencyOption = {
  slug: string;
  title: string;
  videoCount: number;
};

type VideoRow = {
  id: string;
  title: string;
  youtubeVideoId: string;
  embedUrl: string;
  category?: string | null;
  agencySlug?: string;
  agencyName?: string;
  agencyTitle?: string;
  createdAt?: string;
};

const HOME_BY_SLUG = new Map(
  HOME_AGENCY_OPTIONS.map((option) => [option.slug, option]),
);

function accentForSlug(slug: string): string {
  return HOME_BY_SLUG.get(slug)?.accent ?? "#1d4ed8";
}

function sealIdForSlug(slug: string): string {
  return HOME_BY_SLUG.get(slug)?.id ?? slug;
}

export function MediaScreen() {
  const [agencies, setAgencies] = useState<AgencyOption[]>([]);
  const [agencySlug, setAgencySlug] = useState<string | null>(null);
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loadingAgencies, setLoadingAgencies] = useState(true);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agenciesReloadKey, setAgenciesReloadKey] = useState(0);
  const [videosReloadKey, setVideosReloadKey] = useState(0);

  useEffect(() => {
    document.body.classList.add("media-screen-active");
    return () => document.body.classList.remove("media-screen-active");
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    setLoadingAgencies(true);
    setError(null);

    void (async () => {
      try {
        const res = await fetch("/api/agencies?mode=media", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) {
          if (!cancelled) {
            setError("โหลดรายชื่อหน่วยงานไม่สำเร็จ");
          }
          return;
        }
        const data = await res.json();
        if (cancelled) {
          return;
        }
        const list = (
          (data.agencies ?? []) as Array<{
            slug: string;
            title: string;
            videoCount?: number;
          }>
        ).map((a) => ({
          slug: a.slug,
          title: a.title,
          videoCount: Number(a.videoCount ?? 0) || 0,
        }));
        setAgencies(list);
        setError(null);
      } catch (err) {
        if (
          cancelled ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }
        setError("โหลดรายชื่อหน่วยงานไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
      } finally {
        if (!cancelled) {
          setLoadingAgencies(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [agenciesReloadKey]);

  useEffect(() => {
    if (!agencySlug) {
      setVideos([]);
      setActiveId(null);
      setLoadingVideos(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    setLoadingVideos(true);
    setError(null);

    void (async () => {
      try {
        const res = await fetch(
          `/api/agencies/${encodeURIComponent(agencySlug)}/videos`,
          {
            cache: "no-store",
            signal: controller.signal,
          },
        );
        const data = await res.json();
        if (cancelled) {
          return;
        }
        if (!res.ok) {
          setError(data.error ?? "โหลดคลิปวิดีโอไม่สำเร็จ");
          setVideos([]);
          setActiveId(null);
          return;
        }
        const list = (data.videos ?? []) as VideoRow[];
        setVideos(list);
        setActiveId(list[0]?.id ?? null);
      } catch (err) {
        if (
          cancelled ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }
        setError("โหลดคลิปวิดีโอไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        setVideos([]);
        setActiveId(null);
      } finally {
        if (!cancelled) {
          setLoadingVideos(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [agencySlug, videosReloadKey]);

  const agencyTitle = useMemo(
    () => agencies.find((a) => a.slug === agencySlug)?.title ?? "",
    [agencies, agencySlug],
  );

  const active = videos.find((v) => v.id === activeId) ?? videos[0] ?? null;

  const retryAgencies = useCallback(() => {
    setAgenciesReloadKey((k) => k + 1);
  }, []);

  const retryVideos = useCallback(() => {
    setVideosReloadKey((k) => k + 1);
  }, []);

  function openAgency(slug: string) {
    setError(null);
    setAgencySlug(slug);
  }

  function backToAgencies() {
    setAgencySlug(null);
    setVideos([]);
    setActiveId(null);
    setError(null);
  }

  if (!agencySlug) {
    return (
      <div className="media-screen">
        <div className="media-pick-header">
          <h1 className="media-pick-title">คลิปวิดีโอ</h1>
          <p className="media-pick-lead">เลือกหน่วยงานเพื่อดูคลิปของหน่วยงานนั้น</p>
        </div>

        {error ? (
          <div className="media-error-box" role="alert">
            <p className="media-error-text">{error}</p>
            <button
              type="button"
              className="media-retry-btn tap-target"
              onClick={retryAgencies}
            >
              ลองโหลดใหม่
            </button>
          </div>
        ) : null}

        {loadingAgencies ? (
          <p className="media-empty-hint">กำลังโหลดหน่วยงาน…</p>
        ) : agencies.length === 0 ? (
          <div className="media-error-box">
            <p className="media-empty-hint">ยังไม่มีหน่วยงานในระบบ</p>
            <button
              type="button"
              className="media-retry-btn tap-target"
              onClick={retryAgencies}
            >
              ลองโหลดใหม่
            </button>
          </div>
        ) : (
          <ul className="media-agency-grid" aria-label="เลือกหน่วยงาน">
            {agencies.map((agency) => {
              const home: HomeAgencyOption | undefined = HOME_BY_SLUG.get(
                agency.slug,
              );
              return (
                <li key={agency.slug}>
                  <button
                    type="button"
                    className="media-agency-card tap-target"
                    style={
                      {
                        "--media-agency-accent":
                          home?.accent ?? accentForSlug(agency.slug),
                      } as CSSProperties
                    }
                    onClick={() => openAgency(agency.slug)}
                  >
                    <AgencySealIcon
                      optionId={sealIdForSlug(agency.slug)}
                      accent={accentForSlug(agency.slug)}
                      className="media-agency-card-seal"
                    />
                    <span className="media-agency-card-title">
                      {agency.title}
                    </span>
                    <span className="media-agency-card-count">
                      {agency.videoCount > 0
                        ? `${agency.videoCount} คลิป`
                        : "ยังไม่มีคลิป"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div className="media-screen">
      <div className="media-detail-bar">
        <button
          type="button"
          className="media-back-btn tap-target"
          onClick={backToAgencies}
        >
          ← ย้อนกลับ
        </button>
        <div className="media-detail-bar-text">
          <p className="media-detail-kicker">คลิปวิดีโอ</p>
          <h1 className="media-detail-title">{agencyTitle || "หน่วยงาน"}</h1>
        </div>
      </div>

      {error ? (
        <div className="media-error-box" role="alert">
          <p className="media-error-text">{error}</p>
          <button
            type="button"
            className="media-retry-btn tap-target"
            onClick={retryVideos}
          >
            ลองโหลดใหม่
          </button>
        </div>
      ) : null}

      {loadingVideos ? (
        <p className="media-empty-hint">กำลังโหลดคลิปวิดีโอ…</p>
      ) : null}

      {!loadingVideos && videos.length === 0 && !error ? (
        <p className="media-empty-hint">
          ยังไม่มีคลิปวิดีโอสำหรับ{agencyTitle || "หน่วยงานนี้"} —
          แอดมินสามารถเพิ่มจากห้องแอดมิน
        </p>
      ) : null}

      {active ? (
        <>
          <div className="media-player">
            <YouTubeEmbed
              embedUrl={active.embedUrl}
              title={active.title}
              fullBleed
            />
          </div>

          <div className="media-meta">
            <p className="media-agency-chip">{agencyTitle || active.agencyName}</p>
            <h2 className="media-title">{active.title}</h2>
            {active.category ? (
              <p className="media-desc">{active.category}</p>
            ) : (
              <p className="media-desc">
                คลิปวิดีโอของ{agencyTitle || "หน่วยงาน"}
              </p>
            )}
            {videos.length > 1 ? (
              <p className="media-desc">
                กำลังเล่นคลิปที่{" "}
                {Math.max(
                  1,
                  videos.findIndex((v) => v.id === active.id) + 1,
                )}{" "}
                จาก {videos.length} คลิป — เลือกจากรายการด้านล่างได้
              </p>
            ) : null}
          </div>
        </>
      ) : null}

      {videos.length > 0 ? (
        <div className="media-playlist-wrap">
          <h3 className="media-playlist-heading">
            รายการคลิป ({videos.length})
          </h3>
          <ul
            className="media-playlist"
            aria-label={`คลิปวิดีโอของ${agencyTitle}`}
          >
            {videos.map((v, index) => (
              <li key={v.id}>
                <button
                  type="button"
                  onClick={() => setActiveId(v.id)}
                  className={`media-playlist-item ${
                    active?.id === v.id ? "media-playlist-item-active" : ""
                  }`}
                >
                  <span className="media-playlist-index tabular-nums">
                    {index + 1}
                  </span>
                  <span className="media-playlist-body">
                    <span className="media-playlist-title">{v.title}</span>
                    {v.category ? (
                      <span className="media-playlist-meta">{v.category}</span>
                    ) : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
