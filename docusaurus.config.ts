import { themes as prismThemes } from 'prism-react-renderer';
import type { Config } from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';

const config: Config = {
  title: 'Grexa Flutter Upgrade',
  tagline: 'Flutter 3.32 → 3.50: what changed, why, and what it means for the Grexa app',
  favicon: 'img/favicon.png',

  future: {
    v4: true,
  },

  themes: [
    [
      require.resolve('@easyops-cn/docusaurus-search-local'),
      {
        indexDocs: true,
        indexBlog: false,
        indexPages: false,
        docsRouteBasePath: ['/'],
        docsDir: ['docs'],
        hashed: 'filename',
        language: ['en'],
        highlightSearchTermsOnTargetPage: true,
        explicitSearchResultPath: true,
        searchBarShortcutKeymap: 'mod+k',
        removeDefaultStopWordFilter: true,
      },
    ],
  ],

  url: 'http://localhost',
  baseUrl: '/',

  onBrokenLinks: 'throw',

  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  presets: [
    [
      'classic',
      {
        docs: {
          path: 'docs',
          routeBasePath: '/',
          sidebarPath: './sidebars.ts',
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    colorMode: {
      respectPrefersColorScheme: false,
    },
    navbar: {
      title: 'Grexa Flutter Upgrade',
      logo: {
        alt: 'Grexa logo',
        src: 'img/logo.png',
      },
      items: [
        {
          type: 'docSidebar',
          sidebarId: 'upgradeSidebar',
          position: 'left',
          label: 'Docs',
        },
        {
          to: '/package-checker',
          label: 'Package checker',
          position: 'left',
        },
        {
          href: 'https://docs.flutter.dev/release/breaking-changes',
          label: 'Official breaking changes',
          position: 'right',
        },
      ],
    },
    footer: {
      style: 'dark',
      copyright: `Grexa internal docs · Flutter 3.32.8 → 3.50.0 upgrade · Built with Docusaurus`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ['dart', 'bash', 'json', 'diff', 'groovy', 'kotlin', 'swift', 'yaml'],
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
