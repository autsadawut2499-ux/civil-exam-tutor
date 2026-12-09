import Image from "next/image";

import { sanitizeSvg } from "@/lib/svg-sanitize";
import type { ExamMedia } from "@/types/exam";

type Props = {
  media?: ExamMedia;
};

export function MediaBlock({ media }: Props) {
  if (!media?.imageUrl && !media?.svgCode) {
    return null;
  }

  return (
    <div className="my-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      {media.imageUrl ? (
        media.imageUrl.endsWith(".svg") ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={media.imageUrl}
            alt=""
            className="mx-auto max-h-48 w-auto"
          />
        ) : (
          <Image
            src={media.imageUrl}
            alt=""
            width={400}
            height={240}
            className="mx-auto h-auto max-h-48 w-auto rounded"
            unoptimized
          />
        )
      ) : null}
      {media.svgCode ? (
        <div
          className="flex justify-center overflow-auto [&_svg]:max-h-48 [&_svg]:w-auto"
          dangerouslySetInnerHTML={{ __html: sanitizeSvg(media.svgCode) }}
        />
      ) : null}
    </div>
  );
}