type Props = {
  embedUrl: string;
  title: string;
  fullBleed?: boolean;
};

export function YouTubeEmbed({ embedUrl, title, fullBleed }: Props) {
  const src = embedUrl.includes("?")
    ? `${embedUrl}&rel=0`
    : `${embedUrl}?rel=0`;

  return (
    <div
      className={
        fullBleed
          ? "aspect-video w-full max-w-full overflow-hidden bg-black"
          : "aspect-video w-full max-w-full overflow-hidden rounded-none border-0 bg-black sm:rounded-md sm:border sm:border-[var(--note-border)]"
      }
    >
      <iframe
        src={src}
        title={title}
        className="h-full w-full"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>
  );
}