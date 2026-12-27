// @vitest-environment jsdom
import { DiContainer } from '@mosetta/di';
import { resetHostMediaCapabilityCache } from '@mosetta/media-picker';
import { MEDIA_UPLOAD_TOKEN, ProvideDi } from '@mosetta/react/internal';
import { PREVIEW_TYPE_TOKEN, ROUTER_TOKEN } from '@mosetta/runtime/client';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MediaLibraryRoute } from '../tiles/media/media.component';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

async function flush(): Promise<void> {
  await act(async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, 25));
  });
}

describe('@mosetta/media-library', () => {
  let host: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  const origFetch = globalThis.fetch;

  beforeEach(() => {
    resetHostMediaCapabilityCache();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
    globalThis.fetch = origFetch;
    vi.restoreAllMocks();
  });

  it('preview mode renders static placeholder and performs zero network fetches', () => {
    const fetchSpy = vi.fn<typeof fetch>(() => Promise.resolve(jsonResponse({})));
    globalThis.fetch = fetchSpy;

    const di = new DiContainer();
    di.registerValueOfToken(PREVIEW_TYPE_TOKEN, 'tile');

    act(() => {
      root.render(
        <ProvideDi di={di}>
          <MediaLibraryRoute />
        </ProvideDi>,
      );
    });

    expect(host.querySelector('[data-test-id="media-library"]')?.textContent).toContain('Project files appear here.');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('live mode loads project media via MediaBrowser and enables Upload button', async () => {
    const item = {
      resourceId: '11111111-1111-4111-8111-111111111111',
      incarnation: '22222222-2222-4222-8222-222222222222',
      reference: '/__mosetta__/media/resource/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222',
      type: 'image/png',
      size: 2048,
      published: true,
      publicUrl: 'https://cdn.example/hero.png',
      scopeId: 'common',
      title: 'Hero Image',
      description: 'Homepage hero',
      originalName: 'hero.png',
      createdAt: Date.UTC(2026, 11, 20),
      width: 1200,
      height: 800,
      usages: [{ kind: 'pages', key: 'home', scopeId: 'common', draft: false, published: true }],
      inUse: true,
      historical: false,
    };

    globalThis.fetch = vi.fn<typeof fetch>((url) => {
      const target = typeof url === 'string' ? url : url instanceof URL ? url.href : url.url;
      if (target === '/__mosetta__/project') {
        return Promise.resolve(jsonResponse({ capabilities: { media: '/__mosetta__/media/upload' } }));
      }
      if (target === '/__mosetta__/media/library') {
        return Promise.resolve(jsonResponse({ items: [item], totalCount: 1, nextCursor: null }));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const di = new DiContainer();
    di.registerValueOfToken(MEDIA_UPLOAD_TOKEN, {
      upload: vi.fn(() => Promise.resolve(item.reference)),
    });
    const routerSnapshot = { pending: false, href: '/workbench/media' };
    di.registerValueOfToken(ROUTER_TOKEN, {
      active: false,
      snapshot: () => routerSnapshot,
      subscribe: () => () => {},
      navigate: () => Promise.resolve(false),
      back: () => {},
      attach: () => () => {},
    });

    act(() => {
      root.render(
        <ProvideDi di={di}>
          <MediaLibraryRoute />
        </ProvideDi>,
      );
    });
    await flush();

    expect(host.querySelector('[data-test-id="media-library"]')?.classList.contains('wb-media-page')).toBe(true);
    expect(host.querySelector('[data-test-id="media-upload"]')).not.toBeNull();
    const tiles = host.querySelectorAll('[data-test-id="media-item"]');
    expect(tiles.length).toBe(1);
    expect(tiles[0]?.textContent).toContain('Hero Image');
    const previewImg = tiles[0]?.querySelector<HTMLImageElement>('img.wb-media__preview');
    expect(previewImg?.getAttribute('loading')).toBe('eager');

    // Open Upload media modal and verify NovaContour dialog structure in portal.
    const uploadButton = host.querySelector<HTMLButtonElement>('[data-test-id="media-upload"]');
    act(() => {
      uploadButton?.click();
    });
    const uploadBackdrop = document.body.querySelector('[data-test-id="media-upload-modal-backdrop"]');
    const uploadDialog = document.body.querySelector('[data-test-id="media-upload-modal"]');
    expect(uploadBackdrop?.classList.contains('nc-dialog-backdrop')).toBe(true);
    expect(uploadBackdrop?.classList.contains('wb-scope')).toBe(true);
    expect(uploadDialog?.classList.contains('nc-dialog')).toBe(true);
    expect(uploadDialog?.querySelector('.nc-dialog__close')).not.toBeNull();

    act(() => {
      uploadDialog?.querySelector<HTMLButtonElement>('.nc-dialog__close')?.click();
    });
    expect(document.body.querySelector('[data-test-id="media-upload-modal"]')).toBeNull();

    // Open file detail modal and verify dialog + Composer structure in portal.
    act(() => {
      (tiles[0] as HTMLButtonElement | undefined)?.click();
    });
    const detailBackdrop = document.body.querySelector('[data-test-id="media-detail-modal-backdrop"]');
    const detailDialog = document.body.querySelector('[data-test-id="media-detail-modal"]');
    expect(detailBackdrop?.classList.contains('nc-dialog-backdrop')).toBe(true);
    expect(detailBackdrop?.classList.contains('wb-scope')).toBe(true);
    expect(detailDialog?.classList.contains('nc-dialog')).toBe(true);
    expect(detailDialog?.querySelector('.nc-dialog__close')).not.toBeNull();
    expect(detailDialog?.querySelector('.dui-composer')).not.toBeNull();
    expect(detailDialog?.textContent).toContain('Where this file appears');
  });
});
