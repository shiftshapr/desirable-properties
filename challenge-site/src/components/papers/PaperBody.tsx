import type { ReactNode } from 'react';
import { isValidElement } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function headingText(children: ReactNode): string {
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map(headingText).join('');
  if (isValidElement<{ children?: ReactNode }>(children)) {
    return headingText(children.props.children);
  }
  return '';
}

/**
 * Paper renderer: essay cadence like PerspectiveBody, plus GitHub-flavored
 * tables and code blocks, which papers use for schemas and mappings.
 */
export default function PaperBody({ markdown }: { markdown: string }) {
  return (
    <div className="paper-body mt-10 text-lg leading-relaxed text-slate-300">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="mb-5 last:mb-0">{children}</p>,
          strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>,
          em: ({ children }) => <em className="italic text-slate-200">{children}</em>,
          h2: ({ children }) => (
            <h2
              id={slugifyHeading(headingText(children))}
              className="mb-5 mt-14 scroll-mt-24 border-b border-slate-800 pb-2 text-2xl font-bold text-white first:mt-0"
            >
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3
              id={slugifyHeading(headingText(children))}
              className="mb-4 mt-10 scroll-mt-24 text-xl font-semibold text-white"
            >
              {children}
            </h3>
          ),
          ul: ({ children }) => <ul className="mb-5 list-disc space-y-2 pl-6">{children}</ul>,
          ol: ({ children }) => <ol className="mb-5 list-decimal space-y-2 pl-6">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          a: ({ href, children }) => {
            const internal = typeof href === 'string' && href.startsWith('/');
            return (
              <a
                href={href}
                {...(internal ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
                className="text-cyan-300 underline underline-offset-2 hover:text-cyan-200"
              >
                {children}
              </a>
            );
          },
          blockquote: ({ children }) => (
            <blockquote className="my-6 border-l-2 border-cyan-700/80 pl-4 text-slate-200">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-6 overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full border-collapse text-left text-base">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead className="bg-slate-900/80 text-white">{children}</thead>,
          th: ({ children }) => (
            <th className="border-b border-slate-800 px-4 py-3 align-top font-semibold">{children}</th>
          ),
          td: ({ children }) => (
            <td className="border-b border-slate-800/70 px-4 py-3 align-top">{children}</td>
          ),
          pre: ({ children }) => (
            <pre className="my-6 overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-4 text-sm leading-relaxed text-slate-200">
              {children}
            </pre>
          ),
          code: ({ className, children }) =>
            className ? (
              <code className={className}>{children}</code>
            ) : (
              <code className="rounded bg-slate-800/80 px-1.5 py-0.5 text-[0.9em] text-cyan-100">
                {children}
              </code>
            ),
        }}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
