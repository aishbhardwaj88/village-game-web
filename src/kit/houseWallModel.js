// Pure helper: the solid side/back wall extent of a built house, for the wall poster layout and tools/poster-audit.mjs.
// A house's side walls run from the back (-d/2) to its facade plane `info.zf` (in the cw x cd class frame; the instance is scaled by sz
// along z), NOT to the footprint front edge (the front strip carries the otla and steps, there is no wall there). Top = info.roofY.
export function houseWallModel(info, cd, sz = 1) {
  const zf = (info && info.zf != null ? info.zf : cd / 2) * sz;
  const roofY = info && info.roofY ? info.roofY : 3.1;
  return { zFront: zf, h: roofY };
}
