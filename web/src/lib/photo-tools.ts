/** Longest side in pixels. Enough for a large screen, and quick to send from a phone. */
const LONGEST = 2000;
const SEEN = 160;

type Picture = CanvasImageSource & { width: number; height: number };

function draw(picture: Picture, scale: number, from = whole(picture)) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(from.width * scale));
  canvas.height = Math.max(1, Math.round(from.height * scale));
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("This browser can't draw.");
  pen.imageSmoothingQuality = "high";
  const { x, y, width, height } = from;
  pen.drawImage(
    picture,
    x,
    y,
    width,
    height,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  return { canvas, pen };
}

const whole = ({ width, height }: Picture) => ({ x: 0, y: 0, width, height });

/** Where the thing itself is, in a picture without a background. Nothing for an ordinary photo. */
function findOutline(picture: Picture) {
  const scale = Math.min(1, SEEN / Math.max(picture.width, picture.height));
  const { canvas, pen } = draw(picture, scale);
  const { width, height } = canvas;
  const { data } = pen.getImageData(0, 0, width, height);
  const isClear = (x: number, y: number) =>
    (data[(y * width + x) * 4 + 3] ?? 0) < 16;
  const corners = [0, width - 1].flatMap((x) =>
    [0, height - 1].map((y) => isClear(x, y)),
  );
  // Something that fills its picture can still touch a corner or two.
  if (corners.filter(Boolean).length < 2) return;
  let [left, top, right, bottom] = [width, height, 0, 0];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (!isClear(x, y)) {
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x + 1);
        bottom = Math.max(bottom, y + 1);
      }
  if (left >= right) return;
  const x = left / scale;
  const y = top / scale;
  return {
    x,
    y,
    width: Math.min(picture.width - x, (right - left) / scale),
    height: Math.min(picture.height - y, (bottom - top) / scale),
  };
}

const encode = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.86));

/** Makes a photo small enough to send, and cuts the empty edge off a picture without a background, so its size is true. */
export async function prepare(file: Blob) {
  const picture = await createImageBitmap(file);
  const outline = findOutline(picture);
  const from = outline ?? whole(picture);
  const scale = Math.min(1, LONGEST / Math.max(from.width, from.height));
  const { canvas } = draw(picture, scale, from);
  picture.close();
  let photo = await encode(canvas, "image/webp");
  // Safari can't write WebP and gives a PNG, which is far too large for a photo.
  if (photo?.type !== "image/webp" && !outline)
    photo = await encode(canvas, "image/jpeg");
  if (!photo) throw new Error("The photo could not be made smaller.");
  return { photo, isCutout: !!outline };
}

/** Sends a photo to one of our own addresses that take them, and gives back where it is now. */
export async function upload(
  photo: Blob,
  to = "/vendor/products/photos",
): Promise<string> {
  const answer = await fetch(to, {
    method: "POST",
    headers: { "content-type": photo.type },
    body: photo,
  });
  if (!answer.ok) throw new Error(`The upload was refused: ${answer.status}`);
  return (await answer.json()).url;
}
