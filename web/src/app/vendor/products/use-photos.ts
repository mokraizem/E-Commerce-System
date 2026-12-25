import { useEffect, useRef, useState } from "react";
import { type Goods, MOST_PHOTOS, PHOTO_TYPES, photoPath } from "@/lib/goods";
import { prepare, upload } from "@/lib/photo-tools";

export type Photo = {
  key: string;
  /** What the page shows. */
  src: string;
  /** Its address once it is uploaded. */
  url?: string;
  isCutout: boolean;
};

const WRONG_TYPE = "Use a JPG, PNG, WebP or AVIF photo.";
const TOO_MANY = `Use at most ${MOST_PHOTOS} photos.`;
const NOT_SENT = "A photo could not be uploaded. Add it again.";

/** The photos of one product. They are uploaded as soon as they are chosen, so saving is quick. */
export function usePhotos(
  goods: Goods | undefined,
  onError: (message: string) => void,
) {
  const [photos, setPhotos] = useState<Photo[]>(() =>
    (goods?.photos ?? []).map((url, i) => ({
      key: url,
      src: photoPath(url),
      url,
      isCutout: i === 0 && !!goods?.cutout,
    })),
  );
  const [shown, setShown] = useState(photos[0]?.key);
  const uploads = useRef(new Map<string, Promise<string | undefined>>());
  const previews = useRef<string[]>([]);

  useEffect(
    () => () => {
      for (const src of previews.current) URL.revokeObjectURL(src);
    },
    [],
  );

  async function send(key: string, file: File) {
    try {
      const { photo, isCutout } = await prepare(file);
      setPhotos((all) =>
        all.map((p) => (p.key === key ? { ...p, isCutout } : p)),
      );
      const url = await upload(photo);
      setPhotos((all) => all.map((p) => (p.key === key ? { ...p, url } : p)));
      return url;
    } catch {
      setPhotos((all) => all.filter((p) => p.key !== key));
      onError(NOT_SENT);
    }
  }

  function add(files: Iterable<File>) {
    const chosen = [...files];
    const good = chosen.filter((f) => PHOTO_TYPES.includes(f.type));
    const room = good.slice(0, MOST_PHOTOS - photos.length);
    const added = room.map((file) => {
      const src = URL.createObjectURL(file);
      previews.current.push(src);
      uploads.current.set(src, send(src, file));
      return { key: src, src, isCutout: false };
    });
    if (added[0]) {
      setPhotos([...photos, ...added]);
      setShown(added[0].key);
    }
    onError(
      good.length < chosen.length
        ? WRONG_TYPE
        : room.length < good.length
          ? TOO_MANY
          : "",
    );
  }

  function move(key: string, to: number) {
    const photo = photos.find((p) => p.key === key);
    if (!photo) return;
    const next = photos.filter((p) => p !== photo);
    next.splice(to, 0, photo);
    setPhotos(next);
    setShown(key);
  }

  function remove(key: string) {
    const at = photos.findIndex((p) => p.key === key);
    const next = photos.filter((p) => p.key !== key);
    setPhotos(next);
    setShown(next[Math.max(0, at - 1)]?.key);
  }

  /** Waits for the uploads. Gives nothing when one of them failed. */
  async function addresses() {
    const all = await Promise.all(
      photos.map((p) => p.url ?? uploads.current.get(p.key)),
    );
    return all.every((url) => url !== undefined) ? all : undefined;
  }

  const current = photos.find((p) => p.key === shown) ?? photos[0];
  return { photos, current, show: setShown, add, move, remove, addresses };
}
