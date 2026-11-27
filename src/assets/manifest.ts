import type { ModelId } from '../data/vehicles';

import lumaHero from './vehicles/luma-hero.webp';
import lumaThumb from './vehicles/luma-thumb.webp';
import lumaNose from './vehicles/luma-nose.webp';
import lumaFrontDark from './vehicles/luma-front-dark.webp';
import lumaFrontLit from './vehicles/luma-front-lit.webp';
import lumaCabin from './vehicles/luma-cabin.webp';

import veloHero from './vehicles/velo-hero.webp';
import veloThumb from './vehicles/velo-thumb.webp';
import veloNose from './vehicles/velo-nose.webp';
import veloFrontDark from './vehicles/velo-front-dark.webp';
import veloFrontLit from './vehicles/velo-front-lit.webp';
import veloCabin from './vehicles/velo-cabin.webp';

import teraHero from './vehicles/tera-hero.webp';
import teraThumb from './vehicles/tera-thumb.webp';
import teraNose from './vehicles/tera-nose.webp';
import teraFrontDark from './vehicles/tera-front-dark.webp';
import teraFrontLit from './vehicles/tera-front-lit.webp';
import teraCabin from './vehicles/tera-cabin.webp';

import novaHero from './vehicles/nova-hero.webp';
import novaThumb from './vehicles/nova-thumb.webp';
import novaNose from './vehicles/nova-nose.webp';
import novaFrontDark from './vehicles/nova-front-dark.webp';
import novaFrontLit from './vehicles/nova-front-lit.webp';
import novaCabin from './vehicles/nova-cabin.webp';

import aeroHero from './vehicles/aero-hero.webp';
import aeroThumb from './vehicles/aero-thumb.webp';
import aeroNose from './vehicles/aero-nose.webp';
import aeroFrontDark from './vehicles/aero-front-dark.webp';
import aeroFrontLit from './vehicles/aero-front-lit.webp';
import aeroCabin from './vehicles/aero-cabin.webp';
import launchShowroomBg from './showroom/launch-turntable.webp';

import lumaEnv from './environments/luma-env.webp';
import veloEnv from './environments/velo-env.webp';
import teraEnv from './environments/tera-env.webp';
import novaEnv from './environments/nova-env.webp';
import aeroEnv from './environments/aero-env.webp';

export const LAUNCH_SHOWROOM_BG = launchShowroomBg;

export interface VehicleAssets {
  hero: string;
  env: string;
  thumb: string;
  nose: string;
  frontDark: string;
  frontLit: string;
  cabin: string;
}

export const VEHICLE_ASSETS: Record<ModelId, VehicleAssets> = {
  luma: {
    hero: lumaHero,
    env: lumaEnv,
    thumb: lumaThumb,
    nose: lumaNose,
    frontDark: lumaFrontDark,
    frontLit: lumaFrontLit,
    cabin: lumaCabin,
  },
  velo: {
    hero: veloHero,
    env: veloEnv,
    thumb: veloThumb,
    nose: veloNose,
    frontDark: veloFrontDark,
    frontLit: veloFrontLit,
    cabin: veloCabin,
  },
  tera: {
    hero: teraHero,
    env: teraEnv,
    thumb: teraThumb,
    nose: teraNose,
    frontDark: teraFrontDark,
    frontLit: teraFrontLit,
    cabin: teraCabin,
  },
  nova: {
    hero: novaHero,
    env: novaEnv,
    thumb: novaThumb,
    nose: novaNose,
    frontDark: novaFrontDark,
    frontLit: novaFrontLit,
    cabin: novaCabin,
  },
  aero: {
    hero: aeroHero,
    env: aeroEnv,
    thumb: aeroThumb,
    nose: aeroNose,
    frontDark: aeroFrontDark,
    frontLit: aeroFrontLit,
    cabin: aeroCabin,
  },
};

const decodedCache = new Set<string>();

export function isImageDecoded(url: string): boolean {
  return decodedCache.has(url);
}

export function markImageDecoded(url: string): void {
  decodedCache.add(url);
}

/**
 * Preload and decode an image URL safely with timeout & abort support.
 * Rejects cleanly on broken URLs so stale or missing swaps never silently commit.
 */
export function preloadImage(url: string, signal?: AbortSignal, timeoutMs = 8000): Promise<void> {
  if (decodedCache.has(url)) return Promise.resolve();

  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    const img = new Image();
    img.decoding = 'async';

    let settled = false;
    const cleanup = () => {
      window.clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      img.onload = null;
      img.onerror = null;
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      decodedCache.add(url);
      cleanup();
      resolve();
    };

    const fail = (reason: unknown) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(reason);
    };

    const onAbort = () => fail(new DOMException('Aborted', 'AbortError'));
    signal?.addEventListener('abort', onAbort, { once: true });

    const timer = window.setTimeout(() => {
      fail(new Error(`Timed out loading asset: ${url}`));
    }, timeoutMs);

    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(finish).catch(finish);
      } else {
        finish();
      }
    };

    img.onerror = () => {
      fail(new Error(`Failed to load asset: ${url}`));
    };

    img.src = url;
    if (img.complete && img.naturalWidth > 0) {
      if (typeof img.decode === 'function') {
        img.decode().then(finish).catch(finish);
      } else {
        finish();
      }
    }
  });
}

export async function preloadModelCriticalAssets(modelId: ModelId, signal?: AbortSignal): Promise<void> {
  const assets = VEHICLE_ASSETS[modelId];
  await Promise.all([
    preloadImage(assets.hero, signal),
    preloadImage(assets.env, signal),
    preloadImage(assets.thumb, signal),
  ]);
}
