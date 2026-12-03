import DOMPurify from 'dompurify';

/**
 * Blog HTML made safe to render with dangerouslySetInnerHTML. The API already strips scripts when
 * a post is saved (BlogHtml in nexorarent-api); this also covers posts stored before that and the
 * admin preview of an unsaved draft. Blog HTML runs on the storefront's origin, where a script
 * could renew the viewer's session, so nothing that executes may get through.
 *
 * DOMPurify needs a DOM: during server rendering nothing is returned, and the browser fills it in.
 */
export function safeBlogHtml(html: string | null | undefined): string {
  if (!html || typeof window === 'undefined') return '';
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'iframe', 'object', 'embed'],
    FORBID_ATTR: ['style'],
  });
}
