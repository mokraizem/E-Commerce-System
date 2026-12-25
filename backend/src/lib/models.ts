import type { MedusaContainer } from "@medusajs/framework/types";
import { MedusaError } from "@medusajs/framework/utils";
import { uploadFilesWorkflow } from "@medusajs/medusa/core-flows";

/** These need extra programs in the visitor's browser, which the site doesn't send. */
const PACKED = [
  "KHR_draco_mesh_compression",
  "EXT_meshopt_compression",
  "KHR_meshopt_compression",
  "KHR_texture_basisu",
];

const refuse = (message: string) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message);

export const tooLarge = () =>
  refuse(
    "This 3D file is larger than 4 MB. Save a smaller one and add it again.",
  );

type Description = {
  meshes?: unknown[];
  extensionsUsed?: string[];
  buffers?: { uri?: string }[];
  images?: { uri?: string }[];
};

/** A .glb starts with its name, version and length. Then comes a description in JSON, and then everything else. */
function describe(file: Buffer): Description {
  const isWhole =
    file.length >= 20 &&
    file.toString("latin1", 0, 4) === "glTF" &&
    file.readUInt32LE(4) === 2 &&
    file.readUInt32LE(8) === file.length &&
    file.toString("latin1", 16, 20) === "JSON";
  if (!isWhole) throw refuse("Use a 3D file that ends in .glb.");
  try {
    return JSON.parse(file.toString("utf8", 20, 20 + file.readUInt32LE(12)));
  } catch {
    throw refuse("This 3D file is damaged. Save it again.");
  }
}

/** Refuses everything that a visitor's browser can't show, or that it would load from someone else's server. */
export function checkModel(file: Buffer) {
  const { meshes, extensionsUsed, buffers, images } = describe(file);
  if (!Array.isArray(meshes) || !meshes.length) {
    throw refuse("There is nothing to see in this 3D file.");
  }
  const linked = [buffers, images]
    .flatMap((list) => (Array.isArray(list) ? list : []))
    .some(({ uri }) => uri !== undefined && !String(uri).startsWith("data:"));
  if (linked) {
    throw refuse(
      "This file needs pictures that are not in it. Save it again with everything inside.",
    );
  }
  if (
    Array.isArray(extensionsUsed) &&
    extensionsUsed.some((name) => PACKED.includes(name))
  ) {
    throw refuse(
      "This 3D file is compressed, and browsers can't open it. Save it again without compression.",
    );
  }
}

/** Keeps a 3D file next to the photos and gives its address. */
export async function keepModel(scope: MedusaContainer, file: Buffer) {
  const { result } = await uploadFilesWorkflow(scope).run({
    input: {
      files: [
        {
          filename: "model.glb",
          mimeType: "model/gltf-binary",
          content: file.toString("base64"),
          access: "public",
        },
      ],
    },
  });
  return result[0]!.url;
}
