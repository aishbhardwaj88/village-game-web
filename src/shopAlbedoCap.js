// 4 Dec (art director: the white used INSIDE shops is very bright and unnatural, off-white only). Shader-level albedo cap for shop interior and stock materials:
// no texel of the shop model atlas, the goods atlas or the small-shop goods atlas can read lighter than #d8d2c2 (sRGB 216,210,194 = linear luminance 0.645).
// Same idea as capClothAlbedo in src/characterLight.js (people, #dcd6c6) but with the shop cap, and it also caps the self-lit emissiveMap share
// (the stock atlases carry an emissive copy of their own texture, which would otherwise add uncapped white back on top).
export const SHOP_MAX_LUM = 0.645;
const done = new WeakSet();
export const BAZAAR_MAX_LUM = 0.75; // 7 Dec: bazaar baked row (hb_*) cream cap, #e8e0d0 (232,224,208) luminance; warm bias below keeps near-white texels cream not grey
export function capShopAlbedo(m, emissiveScale = 0, maxLum = SHOP_MAX_LUM, warm = false) {
  if (!m || done.has(m)) return m; done.add(m);
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => '';
  const cap = maxLum.toFixed(3), emCap = (maxLum * emissiveScale).toFixed(4);
  const warmGl = warm ? ' diffuseColor.rgb *= mix(vec3(1.0), vec3(1.0, 0.965, 0.90), smoothstep(0.45, 0.75, shopCapL));' : '';
  m.onBeforeCompile = (sh, rd) => {
    if (prev) prev(sh, rd);
    if (sh.fragmentShader.includes('shopCapL')) return;
    let f = sh.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>\n{ float shopCapL = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); diffuseColor.rgb *= min(1.0, ${cap} / max(shopCapL, 0.0001));${warmGl} }`);
    if (emissiveScale > 0) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ float shopEmL = dot(totalEmissiveRadiance, vec3(0.2126, 0.7152, 0.0722)); totalEmissiveRadiance *= min(1.0, ${emCap} / max(shopEmL, 0.0001)); }`);
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => prevKey() + 'shopcap1' + cap + (warm ? 'w' : '');
  m.needsUpdate = true;
  return m;
}
