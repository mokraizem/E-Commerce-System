/** Visitors who save data, and devices that are very small or can't draw 3D, keep the still pictures. */
export function canUse3D() {
  const { connection, deviceMemory = 8 } = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  if (connection?.saveData || deviceMemory <= 1) return false;
  const trial = document.createElement("canvas").getContext("webgl2");
  trial?.getExtension("WEBGL_lose_context")?.loseContext();
  return !!trial;
}
