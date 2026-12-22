// EDIT: the projects shown as "Now showing" posters after the premiere.
// Schema: { name, tagline, about, stack: [..], image: '/assets/projects/<slug>.jpg', live?: url, repo: url }
// Ordered best first.
export const PROJECTS = [
  {
    name: 'TokenScope',
    tagline: 'See how a machine reads a sentence',
    about: 'Follows one sentence from words to vocabulary IDs, subword tokens and feature vectors, then projects them onto a zoomable 2D graph with PCA-style power iteration.',
    stack: ['React', 'Vite', 'JavaScript'],
    image: '/assets/projects/tokenscope.jpg',
    live: 'https://tokenscope-indol.vercel.app/',
    repo: 'https://github.com/ayusdoge/TokenScope'
  },
  {
    name: 'PyVoice Tutor',
    tagline: 'Speak your logic, get running Python',
    about: 'Turns spoken English or Hinglish into Python, explains it line by line, and runs it in the browser through Pyodide, with a Duolingo-style quest path.',
    stack: ['React', 'TypeScript', 'Pyodide', 'Tailwind CSS'],
    image: '/assets/projects/pyvoice-tutor.jpg',
    live: 'https://pyvoice-tutor.vercel.app',
    repo: 'https://github.com/ayusdoge/pyvoice-tutor'
  },
  {
    name: 'MiniGoogle',
    tagline: 'Why PageRank beats keyword counting',
    about: 'A tiny six-page web searched two ways, keyword count versus PageRank, side by side. You can step through the PageRank iterations one at a time.',
    stack: ['HTML', 'CSS', 'JavaScript'],
    image: '/assets/projects/minigoogle.jpg',
    repo: 'https://github.com/ayusdoge/minigoogle-pageRankAlgorithm'
  },
  {
    name: 'Morrow',
    tagline: 'A music player for your own library',
    about: 'A Spotify-style player that stores your own audio files in IndexedDB, with a queue, playlists and liked songs, plus a CC0 starter library from archive.org.',
    stack: ['JavaScript', 'IndexedDB', 'HTML', 'CSS'],
    image: '/assets/projects/morrow.jpg',
    live: 'https://morrow-lilac.vercel.app',
    repo: 'https://github.com/ayusdoge/Morrow'
  }
];
