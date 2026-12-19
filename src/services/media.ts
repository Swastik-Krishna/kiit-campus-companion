import { fetch } from 'expo/fetch';
import type { EventMedia } from '../models/CampusRecords';
import { maxPdfBytes, normalizePaperLink, validatePdf } from '../utils/pyqs';

// Hosted file storage can be swapped out without changing the paper submission queue.
export interface MediaProvider {
  configured: boolean;
  uploadPdf(file: Blob, submissionId: string): Promise<string>;
  eventUploadsConfigured?: boolean;
  uploadEventMedia?(file: Blob, name: string, type: EventMedia['type']): Promise<string>;
}

type CloudinaryConfig = { cloudName?: string; uploadPreset?: string; eventUploadPreset?: string };

export function createCloudinaryMediaProvider(config: CloudinaryConfig, request: typeof fetch = fetch): MediaProvider {
  const cloud = config.cloudName?.trim() ?? '';
  const preset = config.uploadPreset?.trim() ?? '';
  const validCloud = /^[a-zA-Z0-9_-]+$/.test(cloud);
  const configured = validCloud && !!preset;
  const eventPreset = config.eventUploadPreset?.trim() ?? '';
  const eventUploadsConfigured = validCloud && !!eventPreset;

  return {
    configured, eventUploadsConfigured,
    async uploadEventMedia(file, name, type) {
      if (!eventUploadsConfigured) throw new Error('Event uploads need Cloudinary configuration.');
      if (!file.size) throw new Error('Choose a non-empty file.');
      if (type === 'pdf') await validatePdf(file, name);
      else if (type === 'gif' ? file.type !== 'image/gif' : type === 'image' ? !file.type.startsWith('image/') : !file.type.startsWith('video/')) {
        throw new Error('Choose a file that matches the media type.');
      }
      const resource = type === 'video' ? 'video' : type === 'pdf' ? 'raw' : 'image';
      const form = new FormData();
      form.append('file', file, name);
      form.append('upload_preset', eventPreset);
      const result = await request(`https://api.cloudinary.com/v1_1/${cloud}/${resource}/upload`, { method: 'POST', body: form });
      const body: unknown = await result.json();
      const url = typeof body === 'object' && body !== null && 'secure_url' in body && typeof body.secure_url === 'string'
        ? normalizePaperLink(body.secure_url) : undefined;
      if (!result.ok || !url) throw new Error('Could not upload media. Check the upload preset, file and connection.');
      return url;
    },
    async uploadPdf(file, submissionId) {
      if (!configured) throw new Error('File uploads need Cloudinary configuration.');
      if (!file.size || file.size > maxPdfBytes || !/^[a-zA-Z0-9_-]+$/.test(submissionId)) throw new Error('Invalid PDF upload.');
      const form = new FormData();
      form.append('file', file, submissionId + '.pdf');
      form.append('upload_preset', preset);
      // A stable public ID means a retry reuses an existing unsigned upload.
      form.append('public_id', submissionId + '.pdf');
      const result = await request(`https://api.cloudinary.com/v1_1/${cloud}/raw/upload`, { method: 'POST', body: form });
      const body: unknown = await result.json();
      if (!result.ok || typeof body !== 'object' || body === null || !('secure_url' in body) || typeof body.secure_url !== 'string') throw new Error('Could not upload the PDF. Check the upload preset and connection.');
      const url = normalizePaperLink(body.secure_url);
      if (!url) throw new Error('The file provider did not return a secure PDF URL.');
      return url;
    },
  };
}

export const mediaProvider = createCloudinaryMediaProvider({
  cloudName: process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME,
  uploadPreset: process.env.EXPO_PUBLIC_CLOUDINARY_PYQ_UPLOAD_PRESET,
  eventUploadPreset: process.env.EXPO_PUBLIC_CLOUDINARY_EVENT_UPLOAD_PRESET,
});
