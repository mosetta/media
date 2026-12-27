/**
 * @ui-surface workbench.media — Project media library
 * @ui-case workbench.media.search — Search with typos/wrong layout, filter and inspect a file reused on two pages in detail modal without losing scroll
 * @ui-case workbench.media.protection — Block deletion for active references (including publicUrl/Markdown links) and warn about historical revisions and public links
 * @ui-case workbench.media.upload — Upload via modal with drop/paste, crop presets, sha256 duplicate prompt, dimensions/WebP thumbnail, and optional AI describe
 * @ui-case workbench.media.scale — Windowed virtualized grid renders only visible window at 1,000+ files with cursor pagination and queued thumbnails
 * @ui-case workbench.media.theme-layout [browser] — Browse media in light and dark themes at 1440 and 900 pixels
 */
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import {
  MediaBrowser,
  MediaUploadClient,
  detectHostMediaCapability,
} from '@mosetta/media-picker';
import type { IMediaUsage } from '@mosetta/media-picker';
import '@mosetta/ui/composer.css';
import '@mosetta/ui/dialog.css';
import '@mosetta/ui/select.css';
import '@mosetta/media-picker/styles.css';
import './media.styles.css';
import { defineComponentSide, useIsPreviewMode } from '@mosetta/react';
import type { IMediaUpload } from '@mosetta/react/editor';

function buildUsageHref(usage: IMediaUsage): string {
  const scopeQuery = usage.scopeId && usage.scopeId !== 'common'
    ? `?scope=${encodeURIComponent(usage.scopeId)}`
    : '';
  return `/workbench/${usage.kind}/${encodeURIComponent(usage.key)}${scopeQuery}`;
}

function useMediaLibraryUploader(preview: boolean): IMediaUpload | null {
  const [hostUploader, setHostUploader] = useState<IMediaUpload | null>(null);

  useEffect(() => {
    if (preview || typeof window === 'undefined') return undefined;
    let cancelled = false;
    void detectHostMediaCapability().then((mediaPath) => {
      if (cancelled || !mediaPath) return;
      setHostUploader(new MediaUploadClient(mediaPath));
    });
    return () => {
      cancelled = true;
    };
  }, [preview]);

  return hostUploader;
}

function promoteWindowedThumbnails(root: HTMLElement): void {
  const images = root.querySelectorAll<HTMLImageElement>('img.wb-media__preview');
  for (const img of images) {
    // Virtual grid already limits rendered cards to the visible window + overscan; eager loading
    // avoids deadlocking the 5-slot decode queue on below-the-fold overscan rows.
    if (img.getAttribute('loading') === 'lazy') img.setAttribute('loading', 'eager');
    if (img.complete && img.naturalWidth > 0 && !img.classList.contains('wb-media__preview--ready')) {
      img.dispatchEvent(new Event('load'));
    }
  }
}

export function MediaLibraryRoute(): ReactElement {
  const preview = useIsPreviewMode();
  const isSsr = typeof window === 'undefined';
  const uploader = useMediaLibraryUploader(preview);
  const pageRef = useRef<HTMLElement>(null);
  const [tileScope, setTileScope] = useState('');
  const modalScope = tileScope ? `wb-scope ${tileScope}` : 'wb-scope';

  useEffect(() => {
    const root = pageRef.current;
    if (!root || preview) return undefined;
    const hostClass = root.parentElement?.className
      .split(/\s+/)
      .find((token) => token.startsWith('m-')) ?? '';
    if (hostClass) setTileScope(hostClass);
    if (typeof MutationObserver === 'undefined') return undefined;
    promoteWindowedThumbnails(root);
    const observer = new MutationObserver(() => promoteWindowedThumbnails(root));
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [preview]);

  return (
    <section ref={pageRef}
             className="wb-page mp-root wb-media-page"
             data-test-id="media-library">
      <header className="wb-page__header">
        <div>
          <h1 className="wb-page__heading">Media</h1>
          <p className="wb-page__intro">
            Reuse project images and videos. Click any file to inspect details, edit metadata, or see where it appears.
          </p>
        </div>
      </header>
      {preview || isSsr ? (
        <p className="wb-empty mp-empty">Project files appear here.</p>
      ) : (
        <MediaBrowser uploader={uploader}
                      usageHref={buildUsageHref}
                      scopeClassName={modalScope} />
      )}
    </section>
  );
}

export default defineComponentSide({
  Component: MediaLibraryRoute,
  defaultSettings() {
    return {};
  },
});
