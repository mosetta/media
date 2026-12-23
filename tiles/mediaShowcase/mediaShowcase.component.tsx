import { useState } from 'react';
import type { ReactElement } from 'react';
import { defineComponentSide, useAddToHead, useIsPreviewMode, useSettings, useStyler } from '@mosetta/react';
import { PlatformTheme, ThemeToggle, usePlatformTheme } from '@mosetta/ui';
import '@mosetta/ui/base.css';
import '@mosetta/ui/platform-theme.css';
import './mediaShowcase.styles.css';

export interface IMediaShowcaseSettings {
  readonly cabinetOrigin?: string;
  readonly docsOrigin?: string;
  readonly projectOrigin?: string;
}

const DEFAULT_SETTINGS: Required<IMediaShowcaseSettings> = {
  cabinetOrigin: 'https://platform.mosetta.link',
  docsOrigin: 'https://docs.mosetta.dev',
  projectOrigin: 'https://media.mosetta.link',
};

type TMediaKind = 'all' | 'image' | 'video' | 'vector';
type TAspectRatio = 'wide' | 'classic' | 'square';

interface ISampleAsset {
  readonly id: string;
  readonly filename: string;
  readonly kind: Exclude<TMediaKind, 'all'>;
  readonly mime: string;
  readonly dimensions: string;
  readonly size: string;
  readonly sha256: string;
  readonly usages: readonly string[];
}

const SAMPLE_ASSETS: readonly ISampleAsset[] = [
  {
    id: 'hero-banner',
    filename: 'hero-storefront.webp',
    kind: 'image',
    mime: 'image/webp',
    dimensions: '1920 × 1080',
    size: '148 KB',
    sha256: '8f4c12a9e3',
    usages: ['/home', '/pricing'],
  },
  {
    id: 'product-tour',
    filename: 'product-walkthrough.mp4',
    kind: 'video',
    mime: 'video/mp4',
    dimensions: '1280 × 720',
    size: '2.4 MB',
    sha256: '3b9d7e01f5',
    usages: ['/home'],
  },
  {
    id: 'team-portrait',
    filename: 'studio-editorial.avif',
    kind: 'image',
    mime: 'image/avif',
    dimensions: '1200 × 900',
    size: '92 KB',
    sha256: 'a17e64c8b2',
    usages: ['/about', 'prefab:authorCard'],
  },
  {
    id: 'brand-mark',
    filename: 'mosetta-monogram.svg',
    kind: 'vector',
    mime: 'image/svg+xml',
    dimensions: '512 × 512',
    size: '4.1 KB',
    sha256: 'd05f29be77',
    usages: ['/home', '/docs', 'prefab:siteHeader'],
  },
] as const;

const HIGHLIGHTS = [
  {
    title: 'Project Media Browser',
    body: 'Search with typo tolerance, filter by media kind, and browse thousands of project assets in a virtualized grid right inside /workbench/media.',
  },
  {
    title: 'Crop, Deduplicate & Optimize',
    body: 'Drag-and-drop or paste uploads with aspect-ratio crop presets, SHA-256 duplicate detection, and automatic WebP thumbnail generation.',
  },
  {
    title: 'Active Reference Protection',
    body: 'See every page, prefab, and Markdown link referencing an asset before deleting, preventing broken images across live revisions.',
  },
  {
    title: 'Portable Storage Adapters',
    body: 'Works transparently over the host media capability across local dev, self-hosted Garage/S3 VPS, and Cloudflare R2.',
  },
] as const;

function installHrefOf(cabinetOrigin: string, projectOrigin: string): string {
  const from = typeof window !== 'undefined' && /^https?:$/.test(window.location.protocol)
    ? window.location.origin
    : projectOrigin;
  const base = cabinetOrigin.replace(/\/+$/, '');
  return `${base}/install?${new URLSearchParams({ from, palette: '@mosetta/media-library' }).toString()}`;
}

function MediaGalleryPreview(): ReactElement {
  const [kind, setKind] = useState<TMediaKind>('all');
  const [ratio, setRatio] = useState<TAspectRatio>('wide');
  const [selectedId, setSelectedId] = useState<string>(SAMPLE_ASSETS[0].id);

  const visible = kind === 'all'
    ? SAMPLE_ASSETS
    : SAMPLE_ASSETS.filter((asset) => asset.kind === kind);
  const selected = visible.find((asset) => asset.id === selectedId) ?? visible[0];

  return (
    <section className="mdsc-studio"
             aria-label="Interactive Media Library preview"
             data-test-id="media-showcase-preview">
      <div className="mdsc-studio__bar">
        <span className="mdsc-badge">@mosetta/media-library · Local gallery preview</span>
        <div className="mdsc-studio__controls">
          <div className="mdsc-studio__tabs"
               role="group"
               aria-label="Filter media by kind">
            {([
              ['all', 'All'],
              ['image', 'Images'],
              ['video', 'Videos'],
              ['vector', 'SVG'],
            ] as const).map(([value, label]) => (
              <button key={value}
                      type="button"
                      className={`mdsc-tab${kind === value ? ' mdsc-tab--active' : ''}`}
                      data-test-id={`media-showcase-filter-${value}`}
                      onClick={() => setKind(value)}>
                {label}
              </button>
            ))}
          </div>
          <div className="mdsc-studio__tabs"
               role="group"
               aria-label="Preview aspect ratio">
            {([
              ['wide', '16:9'],
              ['classic', '4:3'],
              ['square', '1:1'],
            ] as const).map(([value, label]) => (
              <button key={value}
                      type="button"
                      className={`mdsc-tab${ratio === value ? ' mdsc-tab--active' : ''}`}
                      data-test-id={`media-showcase-ratio-${value}`}
                      onClick={() => setRatio(value)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mdsc-studio__grid">
        <div className="mdsc-gallery"
             data-ratio={ratio}>
          {visible.map((asset) => (
            <button key={asset.id}
                    type="button"
                    className={`mdsc-asset${selected?.id === asset.id ? ' mdsc-asset--selected' : ''}`}
                    data-test-id={`media-showcase-asset-${asset.id}`}
                    onClick={() => setSelectedId(asset.id)}>
              <div className={`mdsc-asset__frame mdsc-asset__frame--${ratio}`}>
                <span>{asset.kind.toUpperCase()} · {ratio === 'wide' ? '16:9' : ratio === 'classic' ? '4:3' : '1:1'}</span>
              </div>
              <span className="mdsc-asset__name">{asset.filename}</span>
              <span className="mdsc-asset__meta">{asset.dimensions} · {asset.size}</span>
            </button>
          ))}
        </div>

        {selected ? (
          <aside className="mdsc-inspector"
                 aria-label="Selected asset details"
                 data-test-id="media-showcase-inspector">
            <strong className="mdsc-card__title">{selected.filename}</strong>
            <span className="mdsc-status">Protected · {selected.usages.length} active references</span>
            <dl className="mdsc-meta-list">
              <div className="mdsc-meta-row">
                <dt>MIME</dt>
                <dd>{selected.mime}</dd>
              </div>
              <div className="mdsc-meta-row">
                <dt>Dimensions</dt>
                <dd>{selected.dimensions}</dd>
              </div>
              <div className="mdsc-meta-row">
                <dt>Size</dt>
                <dd>{selected.size}</dd>
              </div>
              <div className="mdsc-meta-row">
                <dt>SHA-256</dt>
                <dd>{selected.sha256}…</dd>
              </div>
            </dl>
            <div className="mdsc-badge">Used in: {selected.usages.join(', ')}</div>
          </aside>
        ) : null}
      </div>
    </section>
  );
}

export default defineComponentSide<IMediaShowcaseSettings>({
  private: true,
  Component() {
    const styler = useStyler();
    const settings = useSettings<IMediaShowcaseSettings>();
    const addToHead = useAddToHead();
    const isPreview = useIsPreviewMode();
    const { theme, toggleTheme } = usePlatformTheme({
      defaultTheme: 'dark',
      scope: 'site',
      storageKey: 'mosetta.site.media.theme',
      isolated: isPreview || undefined,
    });

    if (!isPreview) {
      addToHead('nc-theme-boot', 'script', {}, PlatformTheme.bootstrapScript({
        defaultTheme: 'dark',
        scope: 'site',
        storageKey: 'mosetta.site.media.theme',
      }));
    }

    const cabinetOrigin = settings.cabinetOrigin || DEFAULT_SETTINGS.cabinetOrigin;
    const docsOrigin = settings.docsOrigin || DEFAULT_SETTINGS.docsOrigin;
    const projectOrigin = settings.projectOrigin || DEFAULT_SETTINGS.projectOrigin;
    const installHref = installHrefOf(cabinetOrigin, projectOrigin);

    return (
      <div {...styler.part('root')}
           className="dui-root mdsc-page"
           data-theme={theme}
           data-test-id="media-showcase">
        <header className="mdsc-topbar">
          <div className="mdsc-topbar__inner">
            <a className="mdsc-brand"
               href="#top">
              <span className="mdsc-brand__mark"
                    aria-hidden="true">M</span>
              <span>Mosetta Media</span>
              <span className="mdsc-brand__tag">@mosetta/media-library</span>
            </a>
            <nav className="mdsc-nav"
                 aria-label="Media showcase navigation">
              <a className="mdsc-nav__link"
                 href={cabinetOrigin}
                 rel="noreferrer">Cabinet</a>
              <a className="mdsc-nav__link"
                 href={docsOrigin}
                 rel="noreferrer">Docs</a>
              <ThemeToggle theme={theme}
                           onToggle={toggleTheme}
                           testId="media-showcase-theme-toggle" />
            </nav>
          </div>
        </header>

        <main id="top"
              className="mdsc-main">
          <section className="mdsc-hero">
            <span className="mdsc-eyebrow">Official Mosetta Palette · Asset Management</span>
            <h1 className="mdsc-title">Browse, crop, and protect every image and video on your site.</h1>
            <p className="mdsc-lead">
              Add a dedicated project media library at /workbench/media with deduplicated uploads, aspect-ratio
              cropping, usage tracking, and safe deletion guards across pages and prefabs.
            </p>
            <div className="mdsc-actions">
              <a className="mdsc-btn mdsc-btn--primary"
                 data-test-id="palette-showcase-install"
                 href={installHref}>Connect to my site</a>
              <a className="mdsc-btn mdsc-btn--ghost"
                 href={docsOrigin}
                 rel="noreferrer">Read documentation</a>
            </div>
            <ul className="mdsc-pills"
                aria-label="Included Workbench routes">
              <li className="mdsc-pill">/workbench/media</li>
              <li className="mdsc-pill">SHA-256 deduplication</li>
              <li className="mdsc-pill">Reference protection</li>
              <li className="mdsc-pill">WebP thumbnails</li>
            </ul>
          </section>

          <MediaGalleryPreview />

          <section className="mdsc-grid"
                   aria-label="Key capabilities">
            {HIGHLIGHTS.map((item) => (
              <article key={item.title}
                       className="mdsc-card">
                <h2 className="mdsc-card__title">{item.title}</h2>
                <p className="mdsc-card__body">{item.body}</p>
              </article>
            ))}
          </section>

          <footer className="mdsc-footer">
            <span>@mosetta/media-library · Published from its own independent project catalog</span>
            <a className="mdsc-nav__link"
               href={installHref}>Connect via Install Deep-link</a>
          </footer>
        </main>
      </div>
    );
  },
  defaultSettings() {
    return DEFAULT_SETTINGS;
  },
});
