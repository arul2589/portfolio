import { profile } from '../data/profile';
import { projects } from '../data/projects';
import { site } from '../data/site';
import { usePageMeta } from '../hooks/usePageMeta';
import { DownloadLink, ExtLink, LinkButton } from '../components/ui';
import { useState } from 'react';
import { Reveal } from '../components/Reveal';
import { IntroBuild, shouldPlayIntro } from '../features/home/IntroBuild';
import { HomeGraph } from '../features/home/HomeGraph';
import { ProjectCard } from '../features/projects/ProjectCard';

const BOX = [
  { box: 'border-ai/40 bg-ai/10', text: 'text-ai' },
  { box: 'border-infra/40 bg-infra/10', text: 'text-infra' },
  { box: 'border-net/40 bg-net/10', text: 'text-net' },
  { box: 'border-exp/40 bg-exp/10', text: 'text-exp' },
];
const DOTS = ['bg-exp', 'bg-net', 'bg-infra', 'bg-ai', 'bg-ok'];

export function Home() {
  const [intro, setIntro] = useState(() => shouldPlayIntro());
  usePageMeta(
    profile.name,
    'Infrastructure automation engineer with 16+ years in enterprise infrastructure and 10+ years in Infoblox DDI, building AI agents, RAG applications and automation.',
    '/',
  );
  const shown = site.featured.map((id) => projects.find((p) => p.id === id)!).filter(Boolean);

  return (
    <>
      {intro && <IntroBuild onDone={() => setIntro(false)} />}
      <section className="mx-auto w-full max-w-5xl px-4 pb-6 pt-10 sm:px-6 sm:pt-16" aria-labelledby="hero-h">
        <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:items-center sm:gap-10 sm:text-left">
          <div className="hero-in photo-ring shrink-0 rounded-full bg-gradient-to-br from-ai via-infra to-net p-[3px]">
            {profile.photo ? (
              <img src={profile.photo} alt="Arul Murugan" width={160} height={160} className="h-32 w-32 rounded-full object-cover object-top sm:h-40 sm:w-40" />
            ) : (
              <div className="flex h-32 w-32 items-center justify-center rounded-full bg-surface text-4xl font-bold sm:h-40 sm:w-40 sm:text-5xl" aria-hidden="true">
                <span className="bg-gradient-to-br from-ai via-infra to-net bg-clip-text text-transparent">AM</span>
              </div>
            )}
          </div>
          <div className="hero-seq">
            <p className="mb-2 font-mono text-xs uppercase tracking-[0.14em] text-infra">{profile.location}</p>
            <h1 id="hero-h" className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
              <span className="name-gradient bg-gradient-to-r from-ai via-infra to-net bg-clip-text text-transparent">{profile.name}</span>
            </h1>
            <p className="mt-2 text-lg text-fg">{site.tagline}</p>
            <p className="mt-3 max-w-xl text-muted">{site.intro}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3 sm:justify-start">
              <DownloadLink href={profile.resumeHref} variant="primary">Resume (PDF)</DownloadLink>
              <ExtLink href={profile.linkedin} variant="secondary">LinkedIn</ExtLink>
              <ExtLink href={profile.github}>GitHub</ExtLink>
            </div>
          </div>
        </div>
      </section>

      <Reveal>
      <section className="mx-auto mt-12 w-full max-w-5xl px-4 sm:px-6" aria-labelledby="exp-h">
        <h2 id="exp-h" className="h-accent mb-5 text-2xl font-bold">What I do</h2>
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {site.expertise.map((e, i) => (
            <Reveal key={e.label} delay={i * 130} as="li" className={`lift rounded-2xl border p-4 ${BOX[i % 4].box}`}>
              <p className={`font-semibold ${BOX[i % 4].text}`}>{e.label}</p>
              <p className="mt-1 text-sm text-muted">{e.note}</p>
            </Reveal>
          ))}
        </ul>
      </section>
      </Reveal>

      <HomeGraph active={!intro} />

      <Reveal>
      <section className="mx-auto mt-12 w-full max-w-5xl px-4 sm:px-6" aria-labelledby="journey-h">
        <h2 id="journey-h" className="h-accent mb-5 text-2xl font-bold">My journey</h2>
        <ol className="space-y-3 border-l border-line pl-5">
          {site.milestones.map((m, i) => (
            <li key={`${m.year}-${i}`} className="relative">
              <span className={`absolute -left-[26px] top-1.5 h-3 w-3 rounded-full ${DOTS[i % 5]}`} aria-hidden="true" />
              <span className="font-mono text-sm font-semibold text-fg">{m.year}</span>
              <span className="ml-3 text-muted">{m.text}</span>
            </li>
          ))}
        </ol>
        <div className="mt-4"><LinkButton to="/experience">Full experience</LinkButton></div>
      </section>
      </Reveal>

      <Reveal>
      <section className="mx-auto mt-12 w-full max-w-5xl px-4 sm:px-6" aria-labelledby="proj-h">
        <h2 id="proj-h" className="h-accent mb-5 text-2xl font-bold">Selected projects</h2>
        <ul className="grid gap-5 md:grid-cols-2">
          {shown.map((p) => (
            <li key={p.id}><ProjectCard project={p} /></li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap gap-3">
          <LinkButton to="/projects" variant="primary">All projects</LinkButton>
          <LinkButton to="/topology" variant="secondary">Explore my network graph</LinkButton>
        </div>
      </section>
      </Reveal>

      <Reveal>
      <section className="mx-auto mt-14 w-full max-w-5xl px-4 pb-4 sm:px-6" aria-labelledby="contact-h">
        <div className="connect-card rounded-3xl border border-ai/40 bg-surface p-8 text-center">
          <h2 id="contact-h" className="text-2xl font-bold sm:text-3xl">Let’s connect</h2>
          <p className="mx-auto mt-3 max-w-xl text-muted">{site.connectText}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <LinkButton to="/contact" variant="primary">Contact</LinkButton>
            <DownloadLink href={profile.resumeHref} variant="secondary">Resume (PDF)</DownloadLink>
          </div>
        </div>
      </section>
      </Reveal>
    </>
  );
}
