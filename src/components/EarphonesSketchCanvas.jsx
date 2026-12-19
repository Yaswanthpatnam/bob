import { useEffect, useRef } from 'react';

/**
 * Paints Yaswanth's earphones-to-the-sky white brush-ink portrait
 * (earphones-sketch.png) live onto the blue canvas as progressRef advances 0 -> 1.
 */
export default function EarphonesSketchCanvas({ progressRef, active = true }) {
  const canvasRef = useRef(null);
  const imgRef = useRef(null);
  const maskCanvasRef = useRef(null);
  const loadedRef = useRef(false);

  useEffect(() => {
    const img = new Image();
    img.src = `${import.meta.env.BASE_URL}earphones-sketch.png`;
    img.onload = () => {
      imgRef.current = img;
      loadedRef.current = true;
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const W = 640;
    const H = 451;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let rafId = 0;
    let lastDrawn = -1;
    let wasLoaded = false;

    const render = () => {
      const p = Math.max(0, Math.min(1, progressRef.current));
      const isLoaded = loadedRef.current;
      if (Math.abs(p - lastDrawn) > 0.0005 || (isLoaded && !wasLoaded)) {
        lastDrawn = p;
        wasLoaded = isLoaded;
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, W, H);

        if (isLoaded && p > 0.005) {
          const eased = 1 - Math.pow(1 - p, 2.2);

          // Brush-stroke progressive top-to-bottom + soft diagonal painter's mask (sweeps fully past bottom-right)
          const sweepY = eased * (H + 260);
          if (!maskCanvasRef.current) {
            const c = document.createElement('canvas');
            c.width = W;
            c.height = H;
            maskCanvasRef.current = c;
          }
          const off = maskCanvasRef.current;
          const octx = off.getContext('2d');
          octx.globalCompositeOperation = 'source-over';
          octx.clearRect(0, 0, W, H);

          // Soft painterly brush mask gradient
          const grad = octx.createLinearGradient(0, sweepY - 120, 60, sweepY + 20);
          grad.addColorStop(0, 'rgba(255,255,255,1)');
          grad.addColorStop(0.7, 'rgba(255,255,255,0.85)');
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          octx.fillStyle = grad;
          octx.fillRect(0, 0, W, H);

          octx.globalCompositeOperation = 'source-in';
          octx.drawImage(imgRef.current, 0, 0, W, H);

          ctx.globalAlpha = Math.min(1, 0.25 + eased * 0.75);
          ctx.drawImage(off, 0, 0, W, H);
          ctx.globalAlpha = 1;
        }

        ctx.restore();
      }
      rafId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(rafId);
  }, [progressRef, active]);

  return (
    <canvas
      ref={canvasRef}
      className="vp4-sketch-canvas"
      aria-label="Hand-painted white brush portrait of Yaswanth wearing earphones looking up at the sky"
    />
  );
}
