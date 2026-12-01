/** A tile of monochrome film grain as a PNG data URL. */
export function grainDataUrl(size = 160) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL("image/png");
}

/** Run `fn` once, when `el` comes within `margin` of the viewport. */
export function whenNear(el, fn, margin = "600px 0px") {
  if (!el) return;
  const io = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      fn();
    },
    { rootMargin: margin }
  );
  io.observe(el);
}

/** True when this browser can give us a WebGL2 context. */
export function hasWebGL2() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    // hand the probe context straight back: browsers cap how many can be alive
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}
