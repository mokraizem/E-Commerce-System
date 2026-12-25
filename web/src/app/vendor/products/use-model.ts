import { useEffect, useRef, useState } from "react";
import { type Goods, LARGEST_FILE, photoPath } from "@/lib/goods";

type Model = {
  /** What the page shows. */
  src: string;
  /** Its address once it is uploaded. */
  url?: string;
};

const WRONG_TYPE = "Use a 3D file that ends in .glb.";
const TOO_LARGE =
  "This 3D file is larger than 4 MB. Save a smaller one and add it again.";
const BROKEN =
  "This 3D file can’t be shown. Save it again and add it once more.";
const NOT_SENT = "The 3D file could not be uploaded. Add it again.";

/** Browsers don't know the type of a 3D file, so its name decides. */
export const isModel = (file: File) => /\.glb$/i.test(file.name);

/** The 3D file of one product. Like a photo, it is uploaded as soon as it is chosen. */
export function useModel(goods: Goods | undefined) {
  const [model, setModel] = useState<Model | undefined>(
    goods?.model
      ? { src: photoPath(goods.model), url: goods.model }
      : undefined,
  );
  const [isShown, setShown] = useState(false);
  const [error, setError] = useState("");
  const sending = useRef<Promise<string | undefined>>(undefined);
  const preview = useRef("");

  const forget = () => {
    if (preview.current) URL.revokeObjectURL(preview.current);
    preview.current = "";
  };
  useEffect(() => () => URL.revokeObjectURL(preview.current), []);

  async function send(src: string, file: File) {
    const answer = await fetch("/vendor/products/model", {
      method: "POST",
      body: file,
    }).catch(() => undefined);
    const { url, error }: { url?: string; error?: string } =
      (await answer?.json().catch(() => undefined)) ?? {};
    // Another file, or none, may have taken its place by now.
    if (preview.current !== src) return url;
    if (url) setModel({ src, url });
    else {
      setModel(undefined);
      setShown(false);
      setError(error ?? NOT_SENT);
    }
    return url;
  }

  function add(file: File) {
    if (!isModel(file)) return setError(WRONG_TYPE);
    if (file.size > LARGEST_FILE) return setError(TOO_LARGE);
    forget();
    const src = URL.createObjectURL(file);
    preview.current = src;
    sending.current = send(src, file);
    setModel({ src });
    setShown(true);
    setError("");
  }

  function remove() {
    forget();
    setModel(undefined);
    setShown(false);
    setError("");
  }

  /** The 3D view can't read it. The browser's own copy may be gone, so the uploaded one has the last word. */
  async function refuse() {
    const src = preview.current;
    const uploaded = await sending.current;
    // Another file may have taken its place, and a failed upload has said so already.
    if (preview.current !== src || (sending.current && !uploaded)) return;
    if (src && uploaded) {
      forget();
      setModel({ src: photoPath(uploaded), url: uploaded });
      return;
    }
    // What was saved before stays until the vendor removes it.
    if (uploaded) remove();
    setError(BROKEN);
  }

  /** Waits for the upload. `null` without a 3D file, and nothing when it failed. */
  const address = async () =>
    model ? (model.url ?? (await sending.current)) : null;

  return {
    model,
    isShown: isShown && !!model,
    show: setShown,
    error,
    add,
    remove,
    refuse,
    address,
  };
}
