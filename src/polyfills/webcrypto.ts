/**
 * Web Crypto fallback for insecure contexts.
 *
 * Browsers only expose `crypto.subtle` on HTTPS pages or on localhost. The
 * WebUI is usually opened over plain HTTP on a LAN address
 * (e.g. http://192.168.1.10:9091/transmission/web/), where `crypto.subtle`
 * is missing and parse-torrent fails with "no web crypto support" when a
 * .torrent file is added.
 *
 * Torrent parsing only needs SHA-1 / SHA-256 digests, so provide those with a
 * pure-JS implementation when the native API is unavailable.
 *
 * This module must be imported before anything that loads parse-torrent.
 */
import { sha1 } from '@noble/hashes/sha1';
import { sha256 } from '@noble/hashes/sha256';

type Digest = (data: Uint8Array) => Uint8Array;

const algorithms: Record<string, Digest> = {
  'SHA-1': sha1,
  'SHA-256': sha256,
};

function toBytes(data: BufferSource): Uint8Array {
  if (data instanceof Uint8Array) return data;
  if (ArrayBuffer.isView(data)) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }
  return new Uint8Array(data as ArrayBuffer);
}

const scope: any = typeof window !== 'undefined' ? window : self;

if (scope.crypto && !scope.crypto.subtle) {
  const fallbackSubtle = {
    async digest(algorithm: AlgorithmIdentifier, data: BufferSource): Promise<ArrayBuffer> {
      const name = (typeof algorithm === 'string' ? algorithm : algorithm.name).toUpperCase();
      const fn = algorithms[name];
      if (!fn) throw new Error(`Unsupported digest algorithm: ${name}`);
      const out = fn(toBytes(data));
      return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer;
    },
  };

  try {
    Object.defineProperty(scope.crypto, 'subtle', {
      value: fallbackSubtle,
      configurable: true,
    });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn('Could not install Web Crypto fallback', e);
  }
}

export {};
