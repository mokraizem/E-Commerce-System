/** The widths that `/media` makes smaller pictures in. Few, so Vercel keeps few copies of each photo. */
export const WIDTHS = [160, 400, 800, 1600];

/** For next/image, which asks for the width it needs. Pictures that come with the site are small already. */
export default function pictureAt({
  src,
  width,
}: {
  src: string;
  width: number;
}) {
  if (!src.startsWith("/media/")) return src;
  return `${src}?w=${WIDTHS.find((w) => w >= width) ?? WIDTHS.at(-1)}`;
}
