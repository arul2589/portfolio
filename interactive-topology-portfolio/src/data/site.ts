/** Home-page text that the admin panel can edit. Defaults are used when no saved content exists. */
export interface Expertise { label: string; note: string }
export interface Milestone { year: string; text: string }

export const site = {
  tagline: 'Infrastructure Automation Engineer · GenAI & Agentic AI',
  intro:
    '16+ years in enterprise infrastructure, 10+ in Infoblox DDI. I now build AI agents, RAG apps and automation on top of that real operations experience.',
  /** Two short lines typed out in the opening animation. */
  introLines: ['16+ years in enterprise infrastructure,', '10+ in Infoblox DDI. Now building AI agents.'] as string[],
  featured: ['graph-rag', 'ai-customer-support', 'juju-helpdesk', 'juju-kids-academy'] as string[],
  expertise: [
    { label: 'GenAI & Agentic AI', note: 'Agents, RAG, GraphRAG' },
    { label: 'Infoblox DDI', note: '10+ years, DNS · DHCP · IPAM' },
    { label: 'Automation', note: 'Terraform · Ansible · Jenkins' },
    { label: 'Cloud & Networking', note: 'AWS · Routing · Firewalls' },
  ] as Expertise[],
  milestones: [
    { year: '2010', text: 'Started in network support on the AT&T / IBM project (Kaizen).' },
    { year: '2011', text: 'Joined AT&T: data center switching, routing, firewalls, WAN and DMZ.' },
    { year: '2016', text: 'Moved to Infoblox DDI: Grid upgrades, DNS/DHCP migrations, CDAT certified.' },
    { year: '2024', text: 'HCLTech: cloud-integrated DDI with AWS, Terraform, Ansible and Jenkins.' },
    { year: '2026', text: 'Building AI agents, RAG apps and live automation projects.' },
  ] as Milestone[],
  connectText: 'Open to GenAI, Agentic AI and infrastructure automation roles, and to AI and automation projects.',
};
