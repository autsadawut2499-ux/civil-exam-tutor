const ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/;

export type ParsedYouTube = {
  videoId: string;
  embedUrl: string;
};

export function parseYouTubeInput(raw: string): ParsedYouTube | null {
  const input = raw.trim();
  if (!input) {
    return null;
  }

  if (ID_PATTERN.test(input)) {
    return toParsed(input);
  }

  try {
    const url = new URL(input.startsWith("http") ? input : `https://${input}`);
    const host = url.hostname.replace(/^www\./, "");

    if (host === "youtu.be") {
      const id = url.pathname.slice(1).split("/")[0];
      if (id && ID_PATTERN.test(id)) {
        return toParsed(id);
      }
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      if (url.pathname === "/watch") {
        const id = url.searchParams.get("v");
        if (id && ID_PATTERN.test(id)) {
          return toParsed(id);
        }
      }
      const embedMatch = url.pathname.match(/^\/embed\/([a-zA-Z0-9_-]{11})/);
      if (embedMatch?.[1]) {
        return toParsed(embedMatch[1]);
      }
      const shortsMatch = url.pathname.match(/^\/shorts\/([a-zA-Z0-9_-]{11})/);
      if (shortsMatch?.[1]) {
        return toParsed(shortsMatch[1]);
      }
      const liveMatch = url.pathname.match(/^\/live\/([a-zA-Z0-9_-]{11})/);
      if (liveMatch?.[1]) {
        return toParsed(liveMatch[1]);
      }
    }
  } catch {
    return null;
  }

  return null;
}

function toParsed(videoId: string): ParsedYouTube {
  return {
    videoId,
    embedUrl: `https://www.youtube.com/embed/${videoId}`,
  };
}