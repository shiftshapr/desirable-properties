/**
 * The shared preview popup shows an inscription's text as it stands on-chain. On our own pages, email addresses in
 * that text are replaced before they are painted: with the submitter's Canopi link where we have one, or hidden.
 */
export type PreviewCanopiLink = { handle: string; url: string };

const ADDRESS = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
export const HIDDEN_ADDRESS = '[email hidden]';

/** Splits text around the addresses in it; a `null` part stands where an address was. */
export function splitAtAddresses(text: string): (string | null)[] {
  const parts: (string | null)[] = [];
  let last = 0;
  for (const match of text.matchAll(ADDRESS)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(null);
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export function maskAddresses(text: string): string {
  return splitAtAddresses(text).map((part) => part ?? HIDDEN_ADDRESS).join('');
}

const canopiByInscription = new Map<string, PreviewCanopiLink>();

export function registerPreviewCanopi(inscriptionId: string, link: PreviewCanopiLink): void {
  canopiByInscription.set(inscriptionId, link);
}

function replacement(link: PreviewCanopiLink | undefined): Node {
  if (!link) return document.createTextNode(HIDDEN_ADDRESS);
  const a = document.createElement('a');
  a.href = link.url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.style.color = '#79c0ff';
  a.textContent = `@${link.handle}`;
  return a;
}

function maskPreview(body: Element): void {
  const id = body.parentElement
    ?.querySelector('.ins-preview-provenance')
    ?.textContent?.match(/[0-9a-f]{64}i\d+/i)?.[0];
  const link = id ? canopiByInscription.get(id) : undefined;

  for (const el of body.querySelectorAll('a[href^="mailto:" i]')) {
    el.replaceWith(document.createTextNode(el.textContent ?? ''));
  }
  for (const frame of body.querySelectorAll('iframe[srcdoc]')) {
    const html = frame.getAttribute('srcdoc') ?? '';
    const masked = maskAddresses(html);
    if (masked !== html) frame.setAttribute('srcdoc', masked);
  }
  const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
  const found: Text[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (splitAtAddresses(node.data).includes(null)) found.push(node);
  }
  for (const node of found) {
    node.replaceWith(...splitAtAddresses(node.data).map((part) => part ?? replacement(link)));
  }
}

let watching = false;

/** Mutation callbacks run before the next paint, so an address in a preview never reaches the screen. */
export function maskInscriptionPreviews(): void {
  if (watching || typeof document === 'undefined') return;
  watching = true;
  new MutationObserver(() => {
    for (const body of document.querySelectorAll('.ins-preview-body')) maskPreview(body);
  }).observe(document.body, { childList: true, subtree: true });
}
