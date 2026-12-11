import type { SessionVideo as Video } from '@/lib/sessions/session-video-core';

/** The meeting video (YouTube, privacy-enhanced embed). `top`: shown above everything until verification closes. */
export default function SessionVideo({ video, meetingLabel, top }: { video: Video; meetingLabel: string; top: boolean }) {
  const title = video.title || `Meeting video, ${meetingLabel}`;
  return (
    <section id="video" aria-labelledby="video-heading" className={top ? 'mb-10 mt-6' : ''}>
      <h2 id="video-heading" className="border-b border-slate-700 pb-2 text-2xl font-bold text-white">
        {top ? 'Watch the meeting' : 'Meeting video'}
      </h2>
      <div className="mt-4 aspect-video w-full overflow-hidden rounded-xl border border-slate-700 bg-black">
        <iframe
          className="h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?rel=0`}
          title={title}
          loading="lazy"
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>
      <p className="mt-2 text-sm text-slate-400">
        {top ? 'Watch it, then check the record and the draft ballot below while community verification is open. ' : ''}
        <a href={`https://www.youtube.com/watch?v=${video.youtubeId}`} className="text-sky-300 underline" rel="noopener noreferrer">
          Open on YouTube
        </a>
      </p>
    </section>
  );
}
