import { getCollection, type CollectionEntry } from 'astro:content';
import { appLandingPages, type StoreLink } from './appLanding';

export interface Product {
  slug: string;
  title: string;
  category: string;
  kind: 'games' | 'apps';
  summary: string;
  image: string;
  alt: string;
  stores?: StoreLink[];
  inDevelopment?: boolean;
}

const games: Product[] = [
  {
    slug: 'sarsa', inDevelopment: true, title: 'Sarsa', category: 'Street Food Vendor', kind: 'games',
    summary: 'Run a Filipino street food cart. Fry fishballs, mix your own sauce and count the sukli before the next bell.',
    image: '/assets/projects/sarsa/vendor',
    alt: 'A street vendor holds up a skewer of freshly sauced fishballs.'
  },
  {
    slug: 'chickubo', title: 'Chickubo', category: 'Cozy Chicken Farm', kind: 'games',
    summary: 'Raise hens, collect eggs and grow crops offline. Your farm keeps going while you’re away.',
    image: '/assets/studio/chickubo',
    alt: 'A white hen and a chick discover a golden egg beside their coop.'
  },
  {
    slug: 'blukee', inDevelopment: true, title: 'Blukee', category: 'Block Puzzle', kind: 'games',
    summary: 'Fit colorful blocks together, clear lines and hatch a tiny companion. Try the first three moves right here.',
    image: '/assets/projects/blukee/cover',
    alt: 'Blukee’s aqua block pet stands on a row of glossy puzzle pieces in a sunny woodland.'
  },
  {
    slug: 'pikolbol', inDevelopment: true, title: 'Pikolbol', category: 'Pickleball Club', kind: 'games',
    summary: 'Run a neighborhood pickleball club or team up for doubles. Read your rival’s next shot in a three-rally card demo.',
    image: '/assets/projects/pikolbol/cover',
    alt: 'Three pickleball stars pose on a movie billboard as a painter finishes the Pikolbol logo.'
  }
];

const illustrations: Record<string, Pick<Product, 'category' | 'summary' | 'alt' | 'stores'>> = {
  beanbop: {
    category: 'Caffeine tracker',
    summary: 'Log your drinks offline and see how much caffeine could still be in your system at bedtime.',
    alt: 'The BeanBop coffee bean cradles a little cup in a sunny café.',
    stores: appLandingPages.beanbop.storeLinks
  },
  flipfocus: {
    category: 'Study flashcards',
    summary: 'Scan your notes into flashcards, play study games and review offline with spaced repetition.',
    alt: 'Colorful study cards fan out above a book beside an hourglass.',
    stores: appLandingPages.flipfocus.storeLinks
  }
};

export async function getStudioProducts() {
  const projects: CollectionEntry<'projects'>[] = await getCollection('projects', (entry: CollectionEntry<'projects'>) => entry.data.type === 'app');
  const apps = projects.sort((a,b) => a.data.title.localeCompare(b.data.title)).map(({slug,data}): Product => ({
    slug, title: data.title, kind: 'apps',
    image: illustrations[slug] ? '/assets/studio/' + slug : '',
    ...(illustrations[slug] ?? { category: data.category || 'App', summary: data.summary, alt: '' })
  }));
  return { games, apps };
}

export const iconPath = (slug: string) => '/assets/projects/' + slug + (slug === 'sarsa' ? '/icon.webp' : '/tile.webp');
