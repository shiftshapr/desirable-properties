import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { inlineNoteSource } from '@/lib/note-markdown';

/** Chapter images use paths relative to the book site, where the files live (BRC333 book repo). */
const BOOK_ORIGIN = 'https://book.desirableproperties.org';
const bookAsset = (src: string) => (src.startsWith('/') && !src.startsWith('//') ? `${BOOK_ORIGIN}${src}` : src);

const MD: Components = {
  h1: ({ children }) => <h1 className="mb-4 mt-2 text-2xl font-semibold text-white">{children}</h1>,
  h2: ({ children }) => <h2 className="mb-3 mt-8 text-xl font-semibold text-white">{children}</h2>,
  h3: ({ children }) => <h3 className="mb-2 mt-6 text-lg font-semibold text-slate-100">{children}</h3>,
  h4: ({ children }) => <h4 className="mb-2 mt-5 font-semibold text-slate-100">{children}</h4>,
  p: ({ children }) => <p className="my-3 leading-7 text-slate-200">{children}</p>,
  ul: ({ children }) => <ul className="my-3 list-disc space-y-1 pl-6 text-slate-200">{children}</ul>,
  ol: ({ children }) => <ol className="my-3 list-decimal space-y-1 pl-6 text-slate-200">{children}</ol>,
  li: ({ children }) => <li className="leading-7">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  hr: () => <hr className="my-6 border-slate-700" />,
  blockquote: ({ children }) => <blockquote className="my-4 border-l-2 border-slate-600 pl-4 text-slate-300">{children}</blockquote>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer" className="text-cyan-300 underline hover:text-cyan-200">
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="my-4 overflow-x-auto">
      <table className="min-w-full border-collapse text-sm text-slate-200">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="border border-slate-700 px-2 py-1 text-left font-semibold">{children}</th>,
  td: ({ children }) => <td className="border border-slate-700 px-2 py-1 align-top">{children}</td>,
  code: ({ children }) => <code className="rounded bg-slate-800 px-1 text-sm">{children}</code>,
  img: ({ src, alt }) =>
    typeof src === 'string' ? <img src={bookAsset(src)} alt={alt || ''} className="my-4 max-w-full rounded" /> : null,
};

/** Chapter text, or part of it, formatted the way the book shows it. */
export function BookMarkdown({ children }: { children: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={MD}>
      {children.replace(/<!--[\s\S]*?-->/g, '')}
    </ReactMarkdown>
  );
}

/** A passage inside a card: book formatting at card size, with no gap at the top or bottom. */
export function PassageMarkdown({ children, className = '' }: { children: string; className?: string }) {
  return (
    <div
      className={`break-words text-sm [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 [&_h1]:text-lg [&_h2]:text-base [&_h3]:text-sm [&_h4]:text-sm ${className}`}
    >
      <BookMarkdown>{children}</BookMarkdown>
    </div>
  );
}

const INLINE = ['strong', 'em', 'del', 'code', 'a'];

/** One line of a note: bold, italics, code and links only, so it stays inside its sentence. */
export function InlineMarkdown({ children }: { children: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={MD} allowedElements={INLINE} unwrapDisallowed>
      {inlineNoteSource(children)}
    </ReactMarkdown>
  );
}
