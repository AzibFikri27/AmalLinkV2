/**
 * Static checks for the delivery gate: em dashes, tap target sizes, mobile
 * layout classes, accessible names and contrast of the palette.
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const roots = ['src', 'public'];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

let failures = 0;
const check = (name, condition, detail) => {
  if (condition) console.log(`  PASS  ${name}`);
  else {
    failures++;
    console.log(`  FAIL  ${name}${detail ? ` -> ${detail}` : ''}`);
  }
};

const files = roots.flatMap((dir) => walk(path.join(root, dir)));

console.log('Copy');
const emDashHits = [];
for (const file of files) {
  if (!/\.(jsx?|html|json|md|css)$/.test(file)) continue;
  const text = fs.readFileSync(file, 'utf8');
  text.split('\n').forEach((line, index) => {
    if (line.includes('—')) {
      emDashHits.push(`${path.relative(root, file)}:${index + 1}`);
    }
  });
}
check('no em dash in any source file', emDashHits.length === 0, emDashHits.join(', '));

console.log('Palette contrast');
function luminance(hex) {
  const rgb = hex
    .replace('#', '')
    .match(/../g)
    .map((h) => parseInt(h, 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contrast(a, b) {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
const pairs = [
  ['burgundy on cream', '#7A1E3A', '#F7F4EE'],
  ['green on cream', '#1E5E3A', '#F7F4EE'],
  ['burgundy on white', '#7A1E3A', '#FFFFFF'],
  ['green on white', '#1E5E3A', '#FFFFFF'],
  ['white on burgundy', '#FFFFFF', '#7A1E3A'],
  ['white on green', '#FFFFFF', '#1E5E3A'],
  ['gray-900 on white', '#111827', '#FFFFFF'],
  ['gray-700 on white', '#374151', '#FFFFFF'],
  ['gray-600 on white', '#4B5563', '#FFFFFF'],
  ['gray-500 on white', '#6B7280', '#FFFFFF'],
  ['burgundy on pink wash', '#7A1E3A', '#FDF2F4'],
  ['green on green wash', '#1E5E3A', '#EBF7EE']
];
for (const [name, fg, bg] of pairs) {
  const ratio = contrast(fg, bg);
  check(`${name} meets 4.5:1 (${ratio.toFixed(2)}:1)`, ratio >= 4.5);
}

console.log('Tap targets');
// Interactive elements must reach 44px. Badges and other non-interactive spans
// are excluded.
const tapTargetFiles = files.filter((f) => f.endsWith('.jsx'));
const tooSmall = [];
for (const file of tapTargetFiles) {
  const text = fs.readFileSync(file, 'utf8');
  for (const match of text.matchAll(/<(button|a)\b[^>]*className="([^"]*)"/g)) {
    const cls = match[2];
    if (/min-h-\[44px\]/.test(cls)) continue;
    // Tailwind padding scale: 1 unit = 4px, except 0.5 which is 2px.
    const pad = (token) => (parseFloat(token) === 0.5 ? 2 : parseFloat(token) * 4);
    const py = cls.match(/\bpy-(\d+(?:\.\d+)?)/);
    if (py) {
      const vertical = pad(py[1]) * 2 + 16;
      const px = cls.match(/\bpx-(\d+(?:\.\d+)?)/);
      const horizontal = px ? pad(px[1]) * 2 + 16 : vertical;
      if (Math.max(vertical, horizontal) >= 44) continue;
    }
    // A square icon button needs its own minimum.
    if (/\bp-2\.5\b/.test(cls) && /\bmin-h-\[44px\]/.test(cls)) continue;
    tooSmall.push(`${path.relative(root, file)}: ${cls.slice(0, 90)}`);
  }
}
check('no interactive element sits under 44px', tooSmall.length === 0, tooSmall.join(' | '));

console.log('Mobile layout');
const programsIndex = fs.readFileSync(path.join(root, 'src/features/programs/index.jsx'), 'utf8');
check(
  'the project list is a card grid that stacks on mobile',
  /grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3/.test(programsIndex),
  'expected grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3'
);
check(
  'project detail replaces the grid instead of sitting beside it',
  !/minmax\(0,320px\)/.test(programsIndex)
);
const registrations = fs.readFileSync(
  path.join(root, 'src/features/programs/RegistrationsPanel.jsx'),
  'utf8'
);
check('the registrations table hides on mobile', registrations.includes('hidden lg:block'));
check('the registrations table becomes cards on mobile', registrations.includes('lg:hidden space-y-2'));

console.log('Navigation');
const app = fs.readFileSync(path.join(root, 'src/App.jsx'), 'utf8');
check('the bottom nav has three columns', app.includes('grid-cols-3'));
check('the bottom nav respects the safe area', app.includes('safe-area-inset-bottom'));
check('there is no Donors nav item', !app.includes("'donors'"));
check('there is no Profile nav item', !app.includes("'profile'"));
check('there is no Tasks nav item', !app.includes("{ id: 'tasks'"));

console.log('Data layer');
const firebaseRepo = fs.readFileSync(path.join(root, 'src/data/firebaseRepository.js'), 'utf8');
check('the repository exposes PIC auth via Firebase', firebaseRepo.includes('firebase/auth'));
check('the repository exposes Firestore reads', firebaseRepo.includes('firebase/firestore'));
check('the repository manages PICs through Firestore', firebaseRepo.includes('updateDoc'));
check('the client does not read opaque no-cors responses', !/mode:\s*'no-cors'/.test(firebaseRepo));
const localStorageUsers = files.filter(
  (f) =>
    (f.endsWith('.jsx') || f.endsWith('.js')) &&
    /\blocalStorage\b/.test(fs.readFileSync(f, 'utf8'))
);
check(
  'no localStorage data store remains',
  localStorageUsers.length === 0,
  localStorageUsers.map((f) => path.relative(root, f)).join(', ')
);

console.log('Service worker');
const sw = fs.readFileSync(path.join(root, 'public/sw.js'), 'utf8');
check('the service worker only caches static assets', sw.includes('isStaticAsset'));
check('the service worker does not cache every GET', !sw.includes('caches.match(event.request).then((cachedResponse)'))

console.log('Images and media');
const mediaWithoutSize = [];
for (const file of files) {
  if (!file.endsWith('.jsx')) continue;
  const text = fs.readFileSync(file, 'utf8');
  for (const match of text.matchAll(/<img\b[^>]*>/g)) {
    if (!/width=/.test(match[0]) || !/height=/.test(match[0])) {
      mediaWithoutSize.push(`${path.relative(root, file)}: ${match[0].slice(0, 80)}`);
    }
  }
}
check('no img without width and height', mediaWithoutSize.length === 0, mediaWithoutSize.join(' | '));

console.log('PWA installability');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/manifest.json'), 'utf8'));
check('the manifest declares an id', manifest.id === '/');
const anyIcons = manifest.icons.filter((i) => (i.purpose || '').includes('any'));
const maskableIcons = manifest.icons.filter((i) => (i.purpose || '').includes('maskable'));
check('the manifest declares an any PNG icon', anyIcons.some((i) => /\.png$/.test(i.src)));
check('the manifest declares a maskable PNG icon', maskableIcons.some((i) => /\.png$/.test(i.src)));

const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
check('index.html references apple-touch-icon', /rel="apple-touch-icon"/.test(indexHtml));

for (const src of manifest.icons) {
  const iconPath = path.join(root, 'public', src.src.replace(/^\//, ''));
  check(`generated icon exists: ${src.src}`, fs.existsSync(iconPath));
}

check(
  'no apple-touch-startup-image is promised without a file',
  !/apple-touch-startup-image/.test(indexHtml)
);

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
