jest.mock('expo/fetch', () => ({ fetch: jest.fn() }));

import type { fetch } from 'expo/fetch';
import { createCloudinaryMediaProvider } from '../src/services/media';

const secureUrl = 'https://res.cloudinary.com/example/asset';
const request = jest.fn(async (_url: string, _options: unknown) => ({ ok: true, json: async () => ({ secure_url: secureUrl }) }));
const provider = createCloudinaryMediaProvider({ cloudName: 'example', eventUploadPreset: 'events' }, request as unknown as typeof fetch);

beforeEach(() => jest.clearAllMocks());

function file(type: string) {
  return new Blob([new Uint8Array([37, 80, 68, 70, 45])], { type });
}

it('uses the separate event preset for each supported Cloudinary resource type', async () => {
  expect(provider.configured).toBe(false);
  expect(provider.eventUploadsConfigured).toBe(true);
  await expect(provider.uploadEventMedia!(file('image/png'), 'poster.png', 'image')).resolves.toBe(secureUrl);
  await expect(provider.uploadEventMedia!(file('image/gif'), 'graphic.gif', 'gif')).resolves.toBe(secureUrl);
  await expect(provider.uploadEventMedia!(file('video/mp4'), 'clip.mp4', 'video')).resolves.toBe(secureUrl);
  await expect(provider.uploadEventMedia!(file('application/pdf'), 'programme.pdf', 'pdf')).resolves.toBe(secureUrl);
  expect(request.mock.calls.map(([url]) => url)).toEqual([
    'https://api.cloudinary.com/v1_1/example/image/upload',
    'https://api.cloudinary.com/v1_1/example/image/upload',
    'https://api.cloudinary.com/v1_1/example/video/upload',
    'https://api.cloudinary.com/v1_1/example/raw/upload',
  ]);
});

it('refuses an incompatible file or unconfigured event upload before sending a request', async () => {
  const absent = createCloudinaryMediaProvider({ cloudName: 'example', uploadPreset: 'papers' }, request as unknown as typeof fetch);
  await expect(absent.uploadEventMedia!(file('image/png'), 'poster.png', 'image')).rejects.toThrow('configuration');
  await expect(provider.uploadEventMedia!(file('image/png'), 'poster.png', 'video')).rejects.toThrow('media type');
  expect(request).not.toHaveBeenCalled();
});
