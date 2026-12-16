import { describe, expect, it } from 'vitest';
import { applyContent } from '../lib/content';
import { profile } from '../data/profile';
import { site } from '../data/site';
import { allProjects, projects } from '../data/projects';
import { skills } from '../data/skills';

describe('applyContent', () => {
  it('ignores junk and keeps built-in content', () => {
    const before = projects.length;
    applyContent(null);
    applyContent('nope');
    applyContent({ projects: 'x', skills: [], profile: { name: 5 } });
    expect(projects.length).toBe(before);
    expect(profile.name).toBe('Arul Murugan');
  });

  it('replaces profile, site text, projects and skills in place', () => {
    const projectsRef = projects;
    const sk = { ...skills[0], id: 'zz-skill', label: 'ZZ' };
    const pj = { ...allProjects[0], id: 'zz-proj', title: 'ZZ project', verifiedForPublication: true };
    const hidden = { ...allProjects[1], id: 'zz-hidden', verifiedForPublication: false };
    applyContent({
      profile: { headline: 'New headline', photo: null, evil: 'x' },
      site: { tagline: 'New tagline', featured: ['zz-proj'], notAKey: 1, intro: 42 },
      skills: [sk],
      projects: [pj, hidden],
    });
    expect(profile.headline).toBe('New headline');
    expect(profile.photo).toBeNull();
    expect((profile as Record<string, unknown>).evil).toBeUndefined();
    expect(site.tagline).toBe('New tagline');
    expect(site.intro).not.toBe(42);
    expect(site.featured).toEqual(['zz-proj']);
    expect(skills.map((s) => s.id)).toEqual(['zz-skill']);
    expect(projects).toBe(projectsRef);
    expect(projects.map((p) => p.id)).toEqual(['zz-proj']);
    expect(allProjects.map((p) => p.id)).toEqual(['zz-proj', 'zz-hidden']);
  });
});
