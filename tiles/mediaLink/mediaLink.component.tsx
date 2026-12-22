import type { ReactElement } from 'react';
import { defineComponentSide, Link, useExtensionContext, useIsPreviewMode, useRoute } from '@mosetta/react';

interface ISidebarContext {
  readonly base: string;
  readonly scopeId?: string;
  readonly compact: boolean;
  readonly signedIn: boolean;
  readonly pages: readonly { readonly pattern: string }[];
}

function MediaSidebarLink(): ReactElement | null {
  const sidebar = useExtensionContext<ISidebarContext>();
  const route = useRoute();
  if (useIsPreviewMode()) return <span>Media</span>;
  if (!sidebar?.signedIn) return null;
  const href = `${sidebar.base}/media`;
  if (!sidebar.pages.some(({ pattern }) => pattern === href)) return null;
  const scopedHref = sidebar.scopeId && sidebar.scopeId !== 'common'
    ? `${href}?scope=${encodeURIComponent(sidebar.scopeId)}`
    : href;
  const active = route?.path === href || Boolean(route?.path?.startsWith(`${href}/`));
  return (
    <Link href={scopedHref}
          data-test-id="workbench-nav-media"
          className={`workbench__nav-item${active ? ' workbench__nav-item--active' : ''}`}
          data-tooltip={sidebar.compact ? 'Media' : undefined}
          aria-label="Media"
          aria-current={active ? 'page' : undefined}>
      <span className="workbench__nav-icon">
        <svg viewBox="0 0 16 16"
             aria-hidden="true">
          <rect x="2"
                y="3"
                width="12"
                height="10"
                rx="1.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4" />
          <circle cx="5.75"
                  cy="6.5"
                  r="1.1"
                  fill="currentColor" />
          <path d="M3 11.2 6.2 8.1l2.4 2.3 1.7-1.7 2.7 2.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.35"
                strokeLinecap="round"
                strokeLinejoin="round" />
        </svg>
      </span>
      <span className="workbench__nav-label">Media</span>
    </Link>
  );
}

export default defineComponentSide({
  extendsSlot: { target: 'workbench.sidebar.links' },
  defaultSettings() {
    return {};
  },
  Component: MediaSidebarLink,
});
