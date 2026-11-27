import { useEffect, useRef } from 'react';
import type {
  VehicleMaterialShader,
  VehicleStageProfile,
} from '../data/vehicles';
import { prefersReducedMotion } from '../motion/controller';

interface CarMaterialDissolveProps {
  fromSrc: string;
  toSrc: string;
  fromProfile: VehicleStageProfile;
  toProfile: VehicleStageProfile;
  fromShader?: VehicleMaterialShader;
  toShader?: VehicleMaterialShader;
  durationMs?: number;
  onProgress?: (outVisibility: number, inVisibility: number) => void;
  onComplete: () => void;
}

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  v_uv.y = 1.0 - v_uv.y;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

/**
 * Multi-octave organic FBM noise material dissolve shader.
 * Dissolves the outgoing vehicle smoothly into transparency across its body contours
 * with soft organic edges (zero detached particles, zero glowing edges, zero bounce),
 * then materializes the incoming vehicle in reverse once the outgoing is nearly invisible.
 */
const FRAG_SRC = `
precision highp float;

varying vec2 v_uv;

uniform sampler2D u_fromTex;
uniform sampler2D u_toTex;

// Per-vehicle normalized transform: xy = offset (in UV), z = scale (bottom-center anchored)
uniform vec3 u_fromXform;
uniform vec3 u_toXform;

// Per-vehicle studio clearcoat material shader uniforms
// MatA: (rSlope, gSlope, bSlope, clearcoatSpec) | MatB: (intercept, saturation, 0, 0)
uniform vec4 u_fromMatA;
uniform vec2 u_fromMatB;
uniform vec4 u_toMatA;
uniform vec2 u_toMatB;

// Phase progress values: 0 = fully solid, 1 = fully dissolved
uniform float u_outDissolve;
uniform float u_inDissolve;
uniform float u_seed;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21) + u_seed);
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);

  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));

  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += amp * valueNoise(p);
    p = rot * p * 2.04 + vec2(17.1, 31.7);
    amp *= 0.5;
  }
  return v;
}

vec2 applyProfileUV(vec2 uv, vec3 xf) {
  // Anchor scale at bottom-center (0.5, 0.963) so tire-to-pedestal contact never drifts
  vec2 anchor = vec2(0.5, 0.963);
  vec2 shifted = uv - xf.xy;
  return (shifted - anchor) / xf.z + anchor;
}

vec4 sampleClamped(sampler2D tex, vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    return vec4(0.0);
  }
  return texture2D(tex, uv);
}

vec3 applyMaterialShader(vec3 rgb, vec4 matA, vec2 matB) {
  vec3 curved = pow(max(rgb, vec3(0.0)), vec3(matA.w)) * matA.xyz + vec3(matB.x);
  curved = clamp(curved, 0.0, 1.0);
  float luma = dot(curved, vec3(0.2126, 0.7152, 0.0722));
  return clamp(mix(vec3(luma), curved, matB.y), 0.0, 1.0);
}

void main() {
  vec2 uvFrom = applyProfileUV(v_uv, u_fromXform);
  vec2 uvTo = applyProfileUV(v_uv, u_toXform);

  vec4 cFrom = sampleClamped(u_fromTex, uvFrom);
  vec4 cTo = sampleClamped(u_toTex, uvTo);
  cFrom.rgb = applyMaterialShader(cFrom.rgb, u_fromMatA, u_fromMatB);
  cTo.rgb = applyMaterialShader(cTo.rgb, u_toMatA, u_toMatB);

  // Fine organic flow field traveling cleanly across the vehicle body (front-right to rear-left)
  vec2 flowUV = v_uv * vec2(8.5, 4.8);
  float nBroad = fbm(flowUV);
  float nFine = valueNoise(v_uv * vec2(26.0, 15.0));
  float organicNoise = nBroad * 0.78 + nFine * 0.22;

  // Outgoing dissolution field: sweeps smoothly from front (right) to rear (left)
  float outField = (1.0 - v_uv.x) * 0.54 + organicNoise * 0.46;
  // Soft wide feather so edges dissolve organically into pure transparency without harsh steps
  float feather = 0.20;
  float outCutoff = mix(-feather, 1.0 + feather, u_outDissolve);
  float outMask = smoothstep(outCutoff - feather, outCutoff + feather, outField);
  // Global gentle tail fade guarantees complete 0.0 alpha at phase end
  outMask *= (1.0 - smoothstep(0.82, 1.0, u_outDissolve));

  // Incoming reverse-dissolve field: materializes cleanly from front-to-rear in reverse
  float inField = v_uv.x * 0.52 + (1.0 - organicNoise) * 0.48;
  float inCutoff = mix(-feather, 1.0 + feather, u_inDissolve);
  float inMask = smoothstep(inCutoff - feather, inCutoff + feather, inField);
  inMask *= (1.0 - smoothstep(0.84, 1.0, u_inDissolve));

  // Premultiplied-safe Porter-Duff over composite (incoming over outgoing)
  float aOut = cFrom.a * outMask;
  float aIn = cTo.a * inMask;

  vec3 rgbOut = cFrom.rgb * aOut;
  vec3 rgbIn = cTo.rgb * aIn;

  vec3 finalRgb = rgbIn + rgbOut * (1.0 - aIn);
  float finalA = aIn + aOut * (1.0 - aIn);

  if (finalA <= 0.001) {
    gl_FragColor = vec4(0.0);
  } else {
    gl_FragColor = vec4(finalRgb / finalA, finalA);
  }
}
`;

function loadBitmap(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
    if (img.complete && img.naturalWidth > 0) {
      resolve(img);
    }
  });
}

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function uploadTexture(
  gl: WebGLRenderingContext,
  unit: number,
  img: HTMLImageElement,
): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  return tex;
}

/**
 * Cinema-grade procedural noise material-dissolve renderer.
 * Primary path: hardware-accelerated WebGL GLSL multi-octave FBM alpha-mask shader.
 * Automatic fallback: lightweight Canvas 2D soft-mask dissolve for non-WebGL contexts.
 */
function packMaterialUniforms(shader?: VehicleMaterialShader): {
  a: [number, number, number, number];
  b: [number, number];
} {
  if (!shader) {
    return { a: [1, 1, 1, 1], b: [0, 1] };
  }
  const baseSlope = shader.brightness * shader.contrast;
  const intercept = shader.shadowLift - 0.5 * (shader.contrast - 1);
  return {
    a: [
      baseSlope * (1 + shader.warmth),
      baseSlope * (1 + shader.warmth * 0.25),
      baseSlope * (1 - shader.warmth * 0.85),
      shader.clearcoatSpec,
    ],
    b: [intercept, shader.saturation],
  };
}

export function CarMaterialDissolve({
  fromSrc,
  toSrc,
  fromProfile,
  toProfile,
  fromShader,
  toShader,
  durationMs = 1060,
  onProgress,
  onComplete,
}: CarMaterialDissolveProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onProgressRef = useRef(onProgress);
  const onCompleteRef = useRef(onComplete);
  onProgressRef.current = onProgress;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (prefersReducedMotion()) {
      onProgressRef.current?.(0, 1);
      onCompleteRef.current();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      onCompleteRef.current();
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let cleanupWebGL: (() => void) | null = null;

    const run = async () => {
      let fromImg: HTMLImageElement;
      let toImg: HTMLImageElement;
      try {
        [fromImg, toImg] = await Promise.all([loadBitmap(fromSrc), loadBitmap(toSrc)]);
      } catch {
        if (!cancelled) {
          onProgressRef.current?.(0, 1);
          onCompleteRef.current();
        }
        return;
      }

      if (cancelled) return;

      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(240, rect.width || 620);
      const cssH = Math.max(127, rect.height || Math.round(cssW * (720 / 1360)));
      const maxDpr = window.innerWidth <= 767 ? 1.5 : 2;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);

      // Phase timing inside total duration (~1060ms):
      // Outgoing dissolves cleanly from 0%..56%; incoming materializes in reverse from 42%..100%.
      const outEnd = 0.56;
      const inStart = 0.42;

      const gl =
        (canvas.getContext('webgl', {
          alpha: true,
          antialias: true,
          premultipliedAlpha: false,
          preserveDrawingBuffer: false,
          powerPreference: 'high-performance',
        }) as WebGLRenderingContext | null) ??
        (canvas.getContext('experimental-webgl', {
          alpha: true,
          antialias: true,
          premultipliedAlpha: false,
        }) as WebGLRenderingContext | null);

      if (gl) {
        const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
        const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);

        if (vs && fs) {
          const prog = gl.createProgram();
          if (prog) {
            gl.attachShader(prog, vs);
            gl.attachShader(prog, fs);
            gl.linkProgram(prog);

            if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
              const buf = gl.createBuffer();
              gl.bindBuffer(gl.ARRAY_BUFFER, buf);
              gl.bufferData(
                gl.ARRAY_BUFFER,
                new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
                gl.STATIC_DRAW,
              );

              const texFrom = uploadTexture(gl, 0, fromImg);
              const texTo = uploadTexture(gl, 1, toImg);

              gl.useProgram(prog);
              const posLoc = gl.getAttribLocation(prog, 'a_pos');
              gl.enableVertexAttribArray(posLoc);
              gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

              gl.uniform1i(gl.getUniformLocation(prog, 'u_fromTex'), 0);
              gl.uniform1i(gl.getUniformLocation(prog, 'u_toTex'), 1);
              gl.uniform3f(
                gl.getUniformLocation(prog, 'u_fromXform'),
                fromProfile.offsetX / 100,
                fromProfile.offsetY / 100,
                fromProfile.scale,
              );
              gl.uniform3f(
                gl.getUniformLocation(prog, 'u_toXform'),
                toProfile.offsetX / 100,
                toProfile.offsetY / 100,
                toProfile.scale,
              );
              const fromMat = packMaterialUniforms(fromShader);
              const toMat = packMaterialUniforms(toShader);
              gl.uniform4fv(gl.getUniformLocation(prog, 'u_fromMatA'), fromMat.a);
              gl.uniform2fv(gl.getUniformLocation(prog, 'u_fromMatB'), fromMat.b);
              gl.uniform4fv(gl.getUniformLocation(prog, 'u_toMatA'), toMat.a);
              gl.uniform2fv(gl.getUniformLocation(prog, 'u_toMatB'), toMat.b);
              gl.uniform1f(
                gl.getUniformLocation(prog, 'u_seed'),
                (fromSrc.length * 0.13 + toSrc.length * 0.29) % 10.0,
              );

              const uOutLoc = gl.getUniformLocation(prog, 'u_outDissolve');
              const uInLoc = gl.getUniformLocation(prog, 'u_inDissolve');

              gl.viewport(0, 0, canvas.width, canvas.height);
              gl.clearColor(0, 0, 0, 0);
              gl.disable(gl.DEPTH_TEST);

              cleanupWebGL = () => {
                if (texFrom) gl.deleteTexture(texFrom);
                if (texTo) gl.deleteTexture(texTo);
                if (buf) gl.deleteBuffer(buf);
                gl.deleteProgram(prog);
                gl.deleteShader(vs);
                gl.deleteShader(fs);
              };

              const startTime = performance.now();
              const tickGL = (now: number) => {
                if (cancelled) return;
                const linear = Math.min(1, (now - startTime) / durationMs);

                const outT = easeInOutCubic(linear / outEnd);
                const inProgress = easeInOutCubic((linear - inStart) / (1 - inStart));
                const inDissolve = 1 - inProgress;

                gl.clear(gl.COLOR_BUFFER_BIT);
                gl.uniform1f(uOutLoc, outT);
                gl.uniform1f(uInLoc, inDissolve);
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

                onProgressRef.current?.(1 - outT, inProgress);

                if (linear < 1) {
                  rafId = requestAnimationFrame(tickGL);
                } else {
                  onProgressRef.current?.(0, 1);
                  onCompleteRef.current();
                }
              };

              // Render frame 0 immediately so there is zero blank flash on mount
              gl.clear(gl.COLOR_BUFFER_BIT);
              gl.uniform1f(uOutLoc, 0);
              gl.uniform1f(uInLoc, 1);
              gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
              onProgressRef.current?.(1, 0);

              rafId = requestAnimationFrame(tickGL);
              return;
            }
            gl.deleteProgram(prog);
          }
        }
        if (vs) gl.deleteShader(vs);
        if (fs) gl.deleteShader(fs);
      }

      // Lightweight Canvas 2D fallback (smooth masked sequential dissolve if WebGL unavailable)
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        onProgressRef.current?.(0, 1);
        onCompleteRef.current();
        return;
      }

      const drawProfiled = (img: HTMLImageElement, profile: VehicleStageProfile, alpha: number) => {
        if (alpha <= 0.002) return;
        const w = canvas.width;
        const h = canvas.height;
        const anchorX = w * 0.5;
        const anchorY = h * 0.963;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(anchorX + (profile.offsetX / 100) * w, anchorY + (profile.offsetY / 100) * h);
        ctx.scale(profile.scale, profile.scale);
        ctx.drawImage(img, -anchorX, -anchorY, w, h);
        ctx.restore();
      };

      const startTime = performance.now();
      const tick2D = (now: number) => {
        if (cancelled) return;
        const linear = Math.min(1, (now - startTime) / durationMs);
        const outVis = 1 - easeInOutCubic(linear / outEnd);
        const inVis = easeInOutCubic((linear - inStart) / (1 - inStart));

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawProfiled(fromImg, fromProfile, outVis);
        drawProfiled(toImg, toProfile, inVis);

        onProgressRef.current?.(outVis, inVis);

        if (linear < 1) {
          rafId = requestAnimationFrame(tick2D);
        } else {
          onProgressRef.current?.(0, 1);
          onCompleteRef.current();
        }
      };

      rafId = requestAnimationFrame(tick2D);
    };

    void run();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      cleanupWebGL?.();
    };
  }, [fromSrc, toSrc, fromProfile, toProfile, fromShader, toShader, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="hero__dissolve-canvas"
      aria-hidden="true"
    />
  );
}
