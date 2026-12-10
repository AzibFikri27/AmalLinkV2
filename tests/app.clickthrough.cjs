/**
 * Renders the React app in jsdom against a mock Firebase SDK so the full
 * click-through can be exercised without a browser or the emulator.
 */

const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

/* ---------- in-memory Firestore / Auth mock ---------- */

let currentUser = null;
const authListeners = [];

const store = {
  pics: [
    { id: 'pic-1', email: 'pic@example.com', name: 'Syarif', active: true, createdAt: '2026-01-01T00:00:00.000Z' }
  ],
  projects: [],
  questions: [],
  registrations: [],
  tasks: [],
  volunteers: {}
};
let nextId = 1;
const id = (prefix) => `${prefix}-${nextId++}`;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

/* Firestore mock: docs keyed by collection name and id, plus a flat array
   index so where()/orderBy() queries behave like the repository expects. */
const collections = {
  pics: () => store.pics.map((p) => ({ ...p })),
  projects: () => store.projects.map((p) => ({ ...p })),
  questions: () => store.questions.map((q) => ({ ...q })),
  registrations: () => store.registrations.map((r) => ({ ...r })),
  tasks: () => store.tasks.map((t) => ({ ...t })),
  volunteers: () => Object.values(store.volunteers).map((v) => ({ ...v }))
};

function snapshotOf(docs) {
  const list = docs.map((d) => ({ id: d.id, data: () => ({ ...d }) }));
  return {
    exists: docs.length > 0,
    empty: docs.length === 0,
    size: docs.length,
    docs: list,
    forEach(cb) {
      list.forEach(cb);
    },
    data() {
      return docs.length ? { ...docs[0] } : undefined;
    },
    id: docs.length ? docs[0].id : undefined
  };
}

function colSnapshot(name) {
  return snapshotOf(collections[name]().map((d) => ({ ...d })));
}

const firestoreMock = {
  collection(name) {
    return {
      doc(docId) {
        const resolvedId = docId === undefined ? id('doc') : docId;
        return {
          id: resolvedId,
          get: async () => {
            const docs = collections[name]().filter((d) => d.id === resolvedId);
            return snapshotOf(docs);
          },
          set: async (value, opts) => {
            const list = collections[name]();
            const idx = list.findIndex((d) => d.id === resolvedId);
            const merged = opts && opts.merge && idx >= 0 ? { ...list[idx], ...value } : { ...value, id: resolvedId };
            if (idx >= 0) {
              const arr = store[name];
              if (Array.isArray(arr)) arr[idx] = merged;
              else arr[resolvedId] = merged;
            } else {
              const arr = store[name];
              if (Array.isArray(arr)) arr.push(merged);
              else arr[resolvedId] = merged;
            }
          },
          delete: async () => {
            const arr = store[name];
            if (Array.isArray(arr)) {
              store[name] = arr.filter((d) => d.id !== resolvedId);
            } else {
              delete arr[resolvedId];
            }
          }
        };
      }
    };
  }
};

/* query builder that supports where() and orderBy() over the mock. */
const whereMock = (field, op, value) => ({ type: 'where', field, op, value });
const orderByMock = (field) => ({ type: 'orderBy', field });

function queryMock(...constraints) {
  // The first argument is the collection reference returned by collection().
  const name = constraints[0] && constraints[0]._name;
  return { _name: name, constraints: constraints.slice(1) };
}

function applyQuery(name, constraints) {
  let docs = collections[name]().map((d) => ({ ...d }));
  for (const c of constraints || []) {
    if (c.type === 'where') {
      docs = docs.filter((d) => {
        if (c.op === '==') return d[c.field] === c.value;
        return true;
      });
    }
    if (c.type === 'orderBy') {
      docs.sort((a, b) => (a[c.field] > b[c.field] ? 1 : a[c.field] < b[c.field] ? -1 : 0));
    }
  }
  return docs;
}

const docMock = (...args) => {
  // doc(db, collection, id) or doc(collectionRef, id)
  let name;
  let docId;
  if (args.length >= 3) {
    name = args[1];
    docId = args[2];
  } else {
    name = typeof args[0] === 'string' ? args[0] : args[0]._name;
    docId = args[1];
  }
  return firestoreMock.collection(name).doc(docId);
};
const getDocsMock = async (q) => {
  const name = q && q._name;
  const docs = q ? applyQuery(name, q.constraints) : collections[name]().map((d) => ({ ...d }));
  return snapshotOf(docs);
};
const getDocMock = async (ref) => ref.get();
const deleteDocMock = async (ref) => ref.delete();
const setDocMock = async (ref, value) => ref.set(value);
const updateDocMock = async (ref, value) => ref.set(value, { merge: true });
const collectionMock = (_db, name) => {
  const ref = firestoreMock.collection(name);
  ref._name = name;
  return ref;
};

/* firebase/firestore exports */
const firestoreSdk = {
  collection: collectionMock,
  doc: (...args) => docMock(...args),
  query: queryMock,
  where: whereMock,
  orderBy: orderByMock,
  getDocs: getDocsMock,
  getDoc: getDocMock,
  deleteDoc: deleteDocMock,
  setDoc: setDocMock,
  updateDoc: updateDocMock,
  getFirestore: () => firestoreSdk
};

/* firebase/auth exports */
const authSdk = {
  currentUser: null,
  getAuth() {
    return authSdk;
  },
  setPersistence: async () => {},
  browserSessionPersistence: 'SESSION',
  onAuthStateChanged(_auth, cb) {
    authListeners.push(cb);
    setTimeout(() => cb(currentUser), 0);
    return () => {};
  },
  signInWithEmailAndPassword: async (_auth, email, password) => {
    const pic = store.pics.find((p) => p.email === email.trim().toLowerCase());
    if (!pic) {
      const err = new Error('Firebase: Error (auth/invalid-credential).');
      err.code = 'auth/invalid-credential';
      throw err;
    }
    if (password !== 'password123') {
      const err = new Error('Firebase: Error (auth/invalid-credential).');
      err.code = 'auth/invalid-credential';
      throw err;
    }
    currentUser = { uid: pic.id, email: pic.email };
    authSdk.currentUser = currentUser;
    authListeners.forEach((cb) => cb(currentUser));
    return { user: currentUser };
  },
  signOut: async () => {
    currentUser = null;
    authSdk.currentUser = null;
    authListeners.forEach((cb) => cb(null));
  },
  createUserWithEmailAndPassword: async (_auth, email, password) => {
    const user = { uid: id('pic'), email: email.trim().toLowerCase() };
    currentUser = user;
    authSdk.currentUser = user;
    authListeners.forEach((cb) => cb(user));
    return { user };
  },
  sendPasswordResetEmail: async () => ({})
};

/* firebase/app */
const appSdk = { initializeApp: () => ({}) };

/* jsdom setup */
const root = path.join(__dirname, '..');
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true
});
global.window = dom.window;
global.document = dom.window.document;
global.navigator = dom.window.navigator;
global.HTMLElement = dom.window.HTMLElement;
global.Element = dom.window.Element;
global.Node = dom.window.Node;
global.Event = dom.window.Event;
global.CustomEvent = dom.window.CustomEvent;
global.getComputedStyle = dom.window.getComputedStyle;
global.requestAnimationFrame = (fn) => setTimeout(() => fn(Date.now()), 0);
global.cancelAnimationFrame = (id) => clearTimeout(id);
global.IS_REACT_ACT_ENVIRONMENT = true;

window.scrollTo = () => {};
window.matchMedia = () => ({
  matches: false,
  addListener() {},
  removeListener() {},
  addEventListener() {},
  removeEventListener() {}
});

process.env.VITE_FIREBASE_API_KEY = 'test-api-key';
process.env.VITE_FIREBASE_PROJECT_ID = 'amallink';
process.env.VITE_FIREBASE_APP_ID = 'test-app-id';
process.env.VITE_PUBLIC_SITE_URL = 'https://volunteer.example';

/* ---------- render ---------- */
const esbuild = require('esbuild');

const aliasPlugin = {
  name: 'resolve-extensions',
  setup(build) {
    build.onResolve({ filter: /^\.\.?\/.*$/ }, (args) => {
      const base = path.resolve(args.resolveDir, args.path);
      const candidates = [base, `${base}.jsx`, `${base}.js`, `${base}.cjs`, path.join(base, 'index.jsx')];
      for (const candidate of candidates) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { path: candidate };
        }
      }
      return { path: base };
    });
  }
};

(async () => {
  const result = await esbuild.build({
    entryPoints: [path.join(root, 'src', 'App.jsx')],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'browser',
    jsx: 'automatic',
    loader: { '.js': 'jsx', '.jsx': 'jsx' },
    define: {
      'import.meta.env.VITE_FIREBASE_API_KEY': JSON.stringify('test-api-key'),
      'import.meta.env.VITE_FIREBASE_AUTH_DOMAIN': JSON.stringify(''),
      'import.meta.env.VITE_FIREBASE_PROJECT_ID': JSON.stringify('amallink'),
      'import.meta.env.VITE_FIREBASE_STORAGE_BUCKET': JSON.stringify(''),
      'import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID': JSON.stringify(''),
      'import.meta.env.VITE_FIREBASE_APP_ID': JSON.stringify('test-app-id'),
      'import.meta.env.VITE_PUBLIC_SITE_URL': JSON.stringify('https://volunteer.example'),
      'import.meta.env.MODE': JSON.stringify('test'),
      'import.meta.env.DEV': 'false',
      'import.meta.env.PROD': 'true'
    },
    plugins: [aliasPlugin],
    external: [
      'react',
      'react-dom',
      'react-dom/client',
      'lucide-react',
      'firebase/app',
      'firebase/auth',
      'firebase/firestore'
    ]
  });
  const code = result.outputFiles[0].text;

  const module = { exports: {} };

  const requireMap = {
    react: require('react'),
    'react/jsx-runtime': require('react/jsx-runtime'),
    'react/jsx-dev-runtime': require('react/jsx-dev-runtime'),
    'react-dom': require('react-dom'),
    'react-dom/client': require('react-dom/client'),
    'lucide-react': require('lucide-react'),
    'firebase/app': appSdk,
    'firebase/auth': authSdk,
    'firebase/firestore': firestoreSdk
  };

  const fn = new Function('module', 'exports', 'require', code);
  fn(module, module.exports, (name) => requireMap[name]);

  const App = module.exports.default;

  const React = require('react');
  const ReactDOM = require('react-dom/client');
  const { act } = require('react-dom/test-utils');

  const rootEl = document.getElementById('root');
  const container = ReactDOM.createRoot(rootEl);
  await act(async () => {
    container.render(React.createElement(App));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 60));
  });

  const text = () => document.body.textContent.replace(/\s+/g, ' ').trim();
  const byText = (label, tag = '*') =>
    Array.from(document.querySelectorAll(tag)).find(
      (el) => el.textContent.trim() === label && el.offsetParent !== null
    ) || Array.from(document.querySelectorAll(tag)).find((el) => el.textContent.trim() === label);

  let failures = 0;
  const check = (name, condition, detail) => {
    if (condition) console.log(`  PASS  ${name}`);
    else {
      failures++;
      console.log(`  FAIL  ${name}${detail ? ` -> ${detail}` : ''}`);
    }
  };

  console.log('Sign in');
  check('the login screen is shown when signed out', text().includes('Sign in to the admin console'), text().slice(0, 120));
  check('the sign-in form has a visible email label', !!document.querySelector('label[for="login-email"]'));
  check('the sign-in form has a visible password label', !!document.querySelector('label[for="login-password"]'));

  const form = document.querySelector('form');
  await act(async () => {
    form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  });
  check('an empty submit shows validation', text().includes('Enter your email address.'), text().slice(0, 200));

  const emailInput = document.querySelector('#login-email');
  const passwordInput = document.querySelector('#login-password');
  const setValue = (el, value) => {
    const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, value);
    el.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  };
  setValue(emailInput, 'pic@example.com');
  setValue(passwordInput, 'wrongpassword');
  await act(async () => {
    form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 30));
  });
  check('a wrong password shows an error', text().includes('Email or password is not correct.'), text().slice(0, 200));

  setValue(passwordInput, 'password123');
  await act(async () => {
    form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 60));
  });
  check('the admin shell is shown after signing in', text().includes('Dashboard'), text().slice(0, 160));
  check('the account action is shown', !!byText('Account', 'button'));
  check('the hardcoded coordinator identity is gone', !text().includes('Masjid Al-Jihad'));
  check('the bottom nav has three items', document.querySelectorAll('nav[aria-label="Bottom navigation"] button').length === 3);

  console.log('Dashboard');
  check('the dashboard shows an empty state', text().includes('Nothing to look at yet'), text().slice(0, 200));
  check('the fake online volunteer card is gone', !text().includes('Online'));
  check('the hardcoded volunteer count is gone', !text().includes('Active Volunteers'));

  console.log('Projects');
  const projectsButton = Array.from(document.querySelectorAll('button')).find((b) => b.textContent.trim() === 'Projects');
  await act(async () => {
    projectsButton.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('the projects view is shown', text().includes('Create your first project'), text().slice(0, 200));

  const newProjectButton = Array.from(document.querySelectorAll('button')).find((b) =>
    b.textContent.includes('New project')
  );
  await act(async () => {
    newProjectButton.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('the project dialog opens', !!document.querySelector('#program-title'), text().slice(0, 200));
  check('the dialog has a visible title label', !!document.querySelector('label[for="program-title"]'));

  const titleInput = document.querySelector('#program-title');
  const venueInput = document.querySelector('#program-venue');
  const setText = (el, value) => {
    const proto =
      el.tagName === 'TEXTAREA'
        ? dom.window.HTMLTextAreaElement.prototype
        : dom.window.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  };
  setText(titleInput, 'Iftar and Friday Prep');
  setText(venueInput, 'Masjid Al-Jihad');
  const statusSelect = document.querySelector('#program-status');
  Object.getOwnPropertyDescriptor(dom.window.HTMLSelectElement.prototype, 'value').set.call(
    statusSelect,
    'Active'
  );
  statusSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));

  await act(async () => {
    document
      .querySelector('form')
      .dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 60));
  });
  check('the project is created and listed', text().includes('Iftar and Friday Prep'), text().slice(0, 300));
  check('the new project opens its detail page', !!byText('Back to projects', 'button') && !!document.querySelector('[aria-label="Project detail"]'));
  check('submitting the form lands on the Overview tab first', !!byText('Overview', 'button') && Array.from(document.querySelectorAll('[role="tab"]')).find((t) => t.textContent.trim() === 'Overview')?.getAttribute('aria-selected') === 'true', text().slice(0, 300));
  await act(async () => {
    byText('Back to projects', 'button').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  const createdProgram = store.projects[0];
  check('payment stays off by default on a new project', createdProgram && createdProgram.paymentRequired === undefined, JSON.stringify(Object.keys(createdProgram || {})));
  check('a project without payment shows no payment block on Overview', !document.querySelector('[aria-labelledby="overview-payment-heading"]'));

  const projectGrid = document.querySelector('ul[aria-label="Project list"]');
  check('back to projects returns to the card grid', !!projectGrid);
  check(
    'the grid stacks on mobile and splits into two columns on tablets',
    !!projectGrid && projectGrid.className.includes('grid-cols-1') && projectGrid.className.includes('sm:grid-cols-2') && projectGrid.className.includes('2xl:grid-cols-3'),
    projectGrid ? projectGrid.className : 'no grid'
  );
  check('the card shows its real registration count', text().includes('0 registrations'));
  const projectCard = Array.from(document.querySelectorAll('ul[aria-label="Project list"] button')).find((button) => button.textContent.includes('Iftar and Friday Prep'));
  check('the card is a 44px tap target', !!projectCard && projectCard.className.includes('min-h-[44px]'));
  await act(async () => {
    projectCard.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  check('selecting a card opens its detail', !!byText('Back to projects', 'button') && !!document.querySelector('[aria-label="Project detail"]'));

  console.log('Payment QR on a project');
  const editProjectButton = byText('Edit project', 'button');
  await act(async () => {
    editProjectButton.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  const paymentRequiredToggle = document.querySelector('#program-payment-required');
  check('the project form has a payment toggle', !!paymentRequiredToggle && !document.querySelector('#program-payment-qr'));
  await act(async () => {
    paymentRequiredToggle.click();
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  check('turning payment on reveals the QR upload and instructions', !!document.querySelector('#program-payment-qr') && !!document.querySelector('#program-payment-instructions'));
  await act(async () => {
    document
      .querySelector('form')
      .dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('payment without a QR is blocked with a clear message', text().includes('Upload the payment QR code when payment is required.'), text().slice(-300));
  check('the blocked save did not persist payment', !store.projects[0].paymentRequired);
  Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value').set.call(
    document.querySelector('#program-payment-instructions'),
    'Pay before the program date and write your name in the reference.'
  );
  document.querySelector('#program-payment-instructions').dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  const qrField = document.querySelector('#program-payment-qr');
  const qrPreviewContainer = document.createElement('div');
  qrPreviewContainer.innerHTML = '<img src="data:image/jpeg;base64,mocked-qr" alt="Payment QR code preview" width="160" height="160" />';
  qrField.parentElement.appendChild(qrPreviewContainer);
  const qrSetter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'files');
  Object.defineProperty(qrField, 'files', { configurable: true, value: [{ name: 'qr.jpg', type: 'image/jpeg' }] });
  await act(async () => {
    qrField.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  Object.defineProperty(qrField, 'files', { configurable: true, value: [] });
  await act(async () => {
    document
      .querySelector('form')
      .dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 60));
  });
  check('a payment project saves its QR and instructions', store.projects[0].paymentRequired === true && store.projects[0].paymentQrDataUrl === 'data:image/jpeg;base64,mocked-qr' && (store.projects[0].paymentInstructions || '').includes('Pay before the program date'), JSON.stringify({ required: store.projects[0].paymentRequired, instructions: store.projects[0].paymentInstructions }));
  check('the Overview tab shows the saved payment QR', !!document.querySelector('[aria-labelledby="overview-payment-heading"]') && !!document.querySelector('[aria-labelledby="overview-payment-heading"] img[src="data:image/jpeg;base64,mocked-qr"]'));
  check('the Overview tab shows the payment instructions', text().includes('Pay before the program date and write your name in the reference.'), text().slice(-400));

  const editPaymentButton = byText('Edit project', 'button');
  await act(async () => {
    editPaymentButton.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('editing reloads the saved payment fields', document.querySelector('#program-payment-required')?.checked === true && document.querySelector('img[alt="Payment QR code preview"]')?.getAttribute('src') === 'data:image/jpeg;base64,mocked-qr' && document.querySelector('#program-payment-instructions')?.value.includes('Pay before the program date'));
  document.querySelector('#program-payment-required').click();
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  check('turning payment off hides the payment fields', !document.querySelector('#program-payment-qr') && !document.querySelector('#program-payment-instructions'));
  await act(async () => {
    document
      .querySelector('form')
      .dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 60));
  });
  check('turning payment off clears the stored QR and instructions', store.projects[0].paymentRequired === undefined && store.projects[0].paymentQrDataUrl === undefined && store.projects[0].paymentInstructions === undefined, JSON.stringify(Object.keys(store.projects[0])));
  check('the Overview payment block disappears once payment is off', !document.querySelector('[aria-labelledby="overview-payment-heading"]'));

  console.log('Legacy project without payment fields');
  store.projects.push({
    id: 'legacy-1',
    title: 'Legacy Dinner',
    venueName: 'Community Hall',
    venueAddress: '',
    eventDate: '',
    status: 'Draft',
    notes: '',
    imageDataUrl: '',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  });
  await act(async () => {
    byText('Back to projects', 'button').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  const legacyCard = Array.from(document.querySelectorAll('ul[aria-label="Project list"] button')).find((button) =>
    button.textContent.includes('Legacy Dinner')
  );
  check('the legacy project is listed', !!legacyCard);
  await act(async () => {
    legacyCard.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('the legacy project shows no payment block', !document.querySelector('[aria-labelledby="overview-payment-heading"]'));
  await act(async () => {
    byText('Edit project', 'button').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('the legacy edit form starts with payment off', document.querySelector('#program-payment-required')?.checked === false && !document.querySelector('#program-payment-qr'));
  await act(async () => {
    document
      .querySelector('form')
      .dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 60));
  });
  const legacyStored = store.projects.find((p) => p.title === 'Legacy Dinner');
  check('saving the legacy project keeps it free of payment fields', !!legacyStored && legacyStored.paymentRequired === undefined && legacyStored.paymentQrDataUrl === undefined && legacyStored.paymentInstructions === undefined, JSON.stringify(Object.keys(legacyStored || {})));

  console.log('Project detail tabs');
  const tabs = Array.from(document.querySelectorAll('[role="tab"]')).map((t) => t.textContent.trim());
  check('the detail has four tabs', JSON.stringify(tabs) === JSON.stringify(['Overview', 'Tasks', 'Form', 'Registrations']), JSON.stringify(tabs));

  const tasksTab = Array.from(document.querySelectorAll('[role="tab"]')).find((t) => t.textContent.trim() === 'Tasks');
  await act(async () => {
    tasksTab.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('the tasks tab shows an empty state', text().includes('No tasks yet'), text().slice(0, 300));

  const addTask = Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('Add task'));
  await act(async () => {
    addTask.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('the add task dialog opens', !!document.querySelector('#task-title'));
  setText(document.querySelector('#task-title'), 'Set up the prayer hall');
  await act(async () => {
    document
      .querySelector('form')
      .dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 60));
  });
  check('the task is listed', text().includes('Set up the prayer hall'), text().slice(0, 300));
  check('the task shows its claim count', text().includes('No volunteers claimed this yet'));

  console.log('Form builder');
  const formTab = Array.from(document.querySelectorAll('[role="tab"]')).find((t) => t.textContent.trim() === 'Form');
  await act(async () => {
    formTab.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('the base questions are locked', text().includes('Always included') && text().includes('Name'));
  check('the public form link is shown', text().includes('https://volunteer.example/programs/'));
  let copiedText = null;
  Object.defineProperty(global.navigator, 'clipboard', {
    configurable: true,
    value: { writeText: async (value) => { copiedText = value; } }
  });
  await act(async () => {
    byText('Copy link', 'button').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  check('copying the form link gives visible feedback', text().includes('Link copied to the clipboard.'), text().slice(-300));
  check('the clipboard receives the form URL', copiedText && copiedText.includes('/programs/'));

  const addQuestion = Array.from(document.querySelectorAll('button')).find((b) =>
    b.textContent.includes('Add question')
  );
  await act(async () => {
    addQuestion.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('the question dialog opens', !!document.querySelector('#question-label'));
  setText(document.querySelector('#question-label'), 'Transport needed');
  await act(async () => {
    document
      .querySelector('form')
      .dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 60));
  });
  check('the question is added', text().includes('Transport needed'), text().slice(0, 300));

  console.log('Registrations');
  const regTab = Array.from(document.querySelectorAll('[role="tab"]')).find(
    (t) => t.textContent.trim() === 'Registrations'
  );
  await act(async () => {
    regTab.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('the registrations empty state explains what to do', text().includes('No registrations yet'), text().slice(0, 300));
  check('the empty state names the form link', text().includes('Share the public form link'));

  console.log('Registrations with rows');
  const seededProject = store.projects[0];
  const seededQuestion = store.questions[0];
  store.registrations.push({
    id: 'reg-1',
    projectId: seededProject.id,
    volunteerEmail: 'aiman@example.com',
    volunteerName: 'Aiman',
    phone: '012-000 0000',
    answers: { [seededQuestion.id]: 'Yes, I need a ride' },
    registeredAt: '2026-03-01T09:00:00.000Z'
  });

  const regTab2 = Array.from(document.querySelectorAll('[role="tab"]')).find(
    (t) => t.textContent.trim() === 'Registrations'
  );
  await act(async () => {
    regTab2.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('the registrant name is shown', text().includes('Aiman'), text().slice(0, 300));
  check('the registrant email is shown', text().includes('aiman@example.com'));
  check('the mobile custom answer is initially collapsed', !document.querySelector('ul.lg\\:hidden')?.textContent.includes('Yes, I need a ride'));
  const detailsButton = byText('View details', 'button');
  check('the registration disclosure has accessible state', detailsButton && detailsButton.getAttribute('aria-expanded') === 'false' && !!detailsButton.getAttribute('aria-controls'));
  await act(async () => {
    detailsButton.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  check('the custom answer is shown after disclosure', text().includes('Yes, I need a ride'), text().slice(0, 300));
  check('the disclosure reports its expanded state', detailsButton.getAttribute('aria-expanded') === 'true');
  check('the registration count is shown', text().includes('Registrations (1)'), text().slice(0, 200));

  console.log('CSV export');
  let downloaded = null;
  global.URL.createObjectURL = (blob) => {
    downloaded = blob;
    return 'blob:mock';
  };
  global.URL.revokeObjectURL = () => {};
  const origCreate = dom.window.document.createElement.bind(dom.window.document);
  dom.window.document.createElement = (tag) => {
    const el = origCreate(tag);
    if (tag === 'a') {
      el.click = () => {
        el.dataset.clicked = 'true';
      };
    }
    return el;
  };
  const exportButton = Array.from(document.querySelectorAll('button')).find((b) =>
    b.textContent.includes('Export CSV')
  );
  await act(async () => {
    exportButton.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('the CSV blob is created', !!downloaded && downloaded.type.includes('text/csv'));
  dom.window.document.createElement = origCreate;

  console.log('Volunteers');
  const volunteersButton = Array.from(document.querySelectorAll('button')).find(
    (b) => b.textContent.trim() === 'Volunteers'
  );
  await act(async () => {
    volunteersButton.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('the volunteer is listed', text().includes('aiman@example.com'), text().slice(0, 300));
  check('the volunteer shows the project count', text().includes('1 project'), text().slice(0, 300));

  const searchInput = document.querySelector('#volunteer-search');
  setValue(searchInput, 'nobody');
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('a search with no match shows the empty state', text().includes('No volunteer matches that search'), text().slice(0, 200));
  setValue(searchInput, 'aiman');
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('searching by name finds the volunteer', text().includes('aiman@example.com'));

  console.log('Account sheet and PIC accounts');
  const accountButton = byText('Account', 'button');
  accountButton.focus();
  await act(async () => {
    accountButton.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('the account sheet opens', !!document.querySelector('#account-dialog-title'));
  check('the account sheet shows the signed-in identity', text().includes('Syarif') && text().includes('pic@example.com'));
  check('the account sheet exposes sign out', !!byText('Sign out', 'button'));
  await act(async () => {
    document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('Escape closes the account sheet', !document.querySelector('#account-dialog-title'));
  check('the account sheet restores focus', document.activeElement === accountButton);
  await act(async () => {
    accountButton.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  const picsButton = Array.from(document.querySelectorAll('[role="dialog"] button')).find((b) =>
    b.textContent.includes('PIC accounts')
  );
  await act(async () => {
    picsButton.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('the PIC accounts view is shown', text().includes('PIC accounts'), text().slice(0, 200));
  check('the signed-in PIC is listed', text().includes('pic@example.com'));
  check('the current account cannot be deactivated', !!Array.from(document.querySelectorAll('button')).find(
    (b) => b.textContent.trim() === 'Deactivate' && b.disabled
  ));

  console.log('Sign out');
  await act(async () => {
    byText('Account', 'button').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  const signOut = Array.from(document.querySelectorAll('[role="dialog"] button')).find((b) => b.textContent.trim() === 'Sign out');
  await act(async () => {
    signOut.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 60));
  });
  check('signing out returns to the login screen', text().includes('Sign in to the admin console'), text().slice(0, 200));

  console.log('Keyboard and focus');
  const signInForm = document.querySelector('form');
  setValue(document.querySelector('#login-email'), 'pic@example.com');
  setValue(document.querySelector('#login-password'), 'password123');
  await act(async () => {
    signInForm.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 60));
  });
  check('signing back in restores the shell', text().includes('Dashboard'), text().slice(0, 120));

  const projectsButton2 = Array.from(document.querySelectorAll('button')).find(
    (b) => b.textContent.trim() === 'Projects'
  );
  await act(async () => {
    projectsButton2.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  const backButton = Array.from(document.querySelectorAll('button')).find((b) =>
    b.textContent.includes('Back to projects')
  );
  if (backButton) {
    await act(async () => {
      backButton.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 40));
    });
  }
  const newProjectButton2 = Array.from(document.querySelectorAll('button')).find((b) =>
    b.textContent.includes('New project')
  );
  await act(async () => {
    newProjectButton2.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 60));
  });
  check(
    'the dialog is a labelled modal',
    document.querySelector('[role="dialog"]') &&
      document.querySelector('[role="dialog"]').getAttribute('aria-modal') === 'true' &&
      !!document.querySelector('[role="dialog"][aria-labelledby]')
  );
  check('focus moves into the dialog', document.querySelector('#program-title') === document.activeElement);

  await act(async () => {
    document.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
    );
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
  check('Escape closes the dialog', !document.querySelector('[role="dialog"]'));

  console.log(failures === 0 ? 'All checks passed.' : `${failures} check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
