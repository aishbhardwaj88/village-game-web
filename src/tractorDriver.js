/**
 * The rider on the player's own drivable tractor (7 Dec, art director: "tractor shows no person sitting on it").
 * Root cause: mount() hides the player capsule and nothing ever replaced it on the tractor (the bicycle has its baked rider, the tractor had none).
 * Fix: the roaming traffic's baked seated tractor driver (src/vehicleDrivers.js, tractordriver_lo seated + hands on the wheel + feet on the deck, vehicle
 * frame, nose +z) is made once for the player's tractor and parented to its body pivot, turned PI because the drivable tractor's nose is -z. It sits in
 * the same frame as the streamed model (src/vehicleModels.js: same 3.2 m fit, box centred, tyre contact on y 0), so it pitches, rolls and moves with it.
 * Shown only while the player is on the tractor and the streamed model is on (the code-built stand-in has no seat of that shape).
 */
export function syncTractorDriver(tractor, mounted, roaming) {
  if (!tractor) return false;
  let d = tractor.userData && tractor.userData.driver;
  if (!d) {
    if (!mounted || !tractor.modelReady || !roaming || !roaming.makeDriver) return false;
    d = roaming.makeDriver('old_tractor'); if (!d) return false; // not baked yet: tried again next frame
    d.rotation.y = Math.PI; d.name = 'player_tractor_driver';
    tractor.bodyPivot.add(d); tractor.userData = tractor.userData || {}; tractor.userData.driver = d;
  }
  d.visible = !!mounted && !!tractor.modelReady;
  return d.visible;
}
