/**
 * The only module that talks to Firebase.
 *
 * One exported function per action, each returning plain data, so feature
 * components keep working without knowing whether the data comes from
 * Firestore or Firebase Auth. Admin reads and writes go straight to Firestore
 * (guarded by `firestore.rules`). PIC account management is Firestore-only:
 * new PICs sign up and start inactive, and an active PIC activates them in the
 * app. Reset-password uses Firebase Auth's built-in email link.
 */

import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

const AUTH_ERROR_CODES = new Set([
  'auth/user-disabled',
  'auth/user-not-found',
  'auth/invalid-credential',
  'auth/wrong-password',
  'auth/requires-recent-login',
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/argument-error'
]);

export class ApiError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }

  get isUnauthorized() {
    return this.code === 'unauthorized';
  }
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function toBool(value) {
  if (value === true) return true;
  if (value === false || value === null || value === undefined) return false;
  const text = String(value).trim().toLowerCase();
  return text === 'true' || text === '1' || text === 'yes';
}

function toError(err) {
  if (err instanceof ApiError) return err;

  const code = err && err.code ? String(err.code) : '';
  const message = (err && err.message) || 'Something went wrong.';

  if (AUTH_ERROR_CODES.has(code)) {
    const err2 = new ApiError('unauthorized', 'Your session has expired. Sign in again.');
    err2.original = err;
    return err2;
  }
  if (code === 'permission-denied' || code === 'unauthenticated') {
    const err2 = new ApiError('unauthorized', 'Your session has expired. Sign in again.');
    err2.original = err;
    return err2;
  }

  const mapped = new ApiError(code || 'server', message);
  mapped.original = err;
  return mapped;
}

/* Auth */

export async function login({ email, password }) {
  try {
    await signInWithEmailAndPassword(auth, email, password);
    const { pic } = await fetchMe();
    return { pic };
  } catch (err) {
    if (err && err.code === 'auth/invalid-credential') {
      throw new ApiError('bad_credentials', 'Email or password is not correct.');
    }
    if (err && err.code === 'auth/user-disabled') {
      throw new ApiError('account_disabled', 'This account is deactivated.');
    }
    throw toError(err);
  }
}

export async function signup({ email, name, password }) {
  try {
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    await setDoc(doc(db, 'pics', user.uid), {
      email: normalizeEmail(email),
      name: (name || '').trim(),
      active: false,
      createdAt: new Date().toISOString()
    });
    await signOut(auth);
    return { ok: true };
  } catch (err) {
    if (err && err.code === 'auth/email-already-in-use') {
      throw new ApiError('duplicate_email', 'A PIC account with this email already exists.');
    }
    if (err && err.code === 'auth/weak-password') {
      throw new ApiError('invalid_input', 'Use a password of at least 8 characters.');
    }
    throw toError(err);
  }
}

export async function logout() {
  try {
    await signOut(auth);
  } finally {
    /* Firebase Auth clears its own persisted state on signOut. */
  }
}

export async function fetchMe() {
  const user = auth.currentUser;
  if (!user) throw new ApiError('unauthorized', 'Sign in to continue.');
  const snapshot = await getDoc(doc(db, 'pics', user.uid));
  if (!snapshot.exists) {
    throw new ApiError('unauthorized', 'This account no longer exists.');
  }
  const pic = snapshot.data();
  const session = {
    id: snapshot.id,
    email: normalizeEmail(pic.email),
    name: pic.name || '',
    active: toBool(pic.active)
  };
  if (!session.active) {
    throw new ApiError('unauthorized', 'This account is deactivated.');
  }
  return { pic: session };
}

export function subscribeToAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

/* PIC accounts */

export async function listPics() {
  try {
    const snapshot = await getDocs(collection(db, 'pics'));
    return snapshot.docs
      .map((item) => {
        const data = item.data();
        return {
          id: item.id,
          email: normalizeEmail(data.email),
          name: data.name || '',
          active: toBool(data.active)
        };
      })
      .sort((a, b) => a.email.localeCompare(b.email));
  } catch (err) {
    throw toError(err);
  }
}

export async function updatePic({ id, name, active }) {
  try {
    const patch = {};
    if (name !== undefined) patch.name = name.trim();
    if (active !== undefined) patch.active = toBool(active);
    await updateDoc(doc(db, 'pics', id), patch);
    const snapshot = await getDoc(doc(db, 'pics', id));
    const data = snapshot.data();
    return {
      pic: {
        id,
        email: normalizeEmail(data.email),
        name: data.name || '',
        active: toBool(data.active)
      }
    };
  } catch (err) {
    throw toError(err);
  }
}

export async function resetPicPassword(email) {
  try {
    await sendPasswordResetEmail(auth, email);
    return { ok: true };
  } catch (err) {
    throw toError(err);
  }
}

/* Projects */

export async function listProjects() {
  try {
    const projectsSnapshot = await getDocs(collection(db, 'projects'));
    const tasksSnapshot = await getDocs(collection(db, 'tasks'));
    const registrationsSnapshot = await getDocs(collection(db, 'registrations'));

    const tasks = tasksSnapshot.docs.map((item) => ({ ...item.data(), id: item.id }));
    const registrations = registrationsSnapshot.docs.map((item) => ({
      ...item.data(),
      id: item.id
    }));

    return projectsSnapshot.docs.map((item) => {
      const row = item.data();
      const project = {
        id: item.id,
        title: row.title || '',
        venueName: row.venueName || '',
        venueAddress: row.venueAddress || '',
        eventDate: row.eventDate || '',
        status: row.status || 'Draft',
        notes: row.notes || '',
        imageDataUrl: row.imageDataUrl || '',
        whatsappGroupUrl: row.whatsappGroupUrl || '',
        materialsDriveUrl: row.materialsDriveUrl || '',
        paymentRequired: row.paymentRequired === true,
        paymentQrDataUrl: row.paymentQrDataUrl || '',
        paymentInstructions: row.paymentInstructions || '',
        createdAt: row.createdAt || '',
        updatedAt: row.updatedAt || ''
      };
      const id = project.id;
      project.taskCount = tasks.filter((t) => t.projectId === id).length;
      project.registrationCount = registrations.filter((r) => r.projectId === id).length;
      return project;
    });
  } catch (err) {
    throw toError(err);
  }
}

export async function saveProject(payload) {
  try {
    const title = (payload.title || '').trim();
    if (!title) throw new ApiError('invalid_input', 'Give the program a title.');

    const existing = payload.id ? await getDoc(doc(db, 'projects', payload.id)) : null;
    const id = existing && existing.exists ? payload.id : doc(collection(db, 'projects')).id;
    const stamp = new Date().toISOString();

    const row = {
      title,
      venueName: (payload.venueName || '').trim(),
      venueAddress: (payload.venueAddress || '').trim(),
      eventDate: (payload.eventDate || '').trim(),
      status: payload.status || 'Draft',
      notes: (payload.notes || '').trim(),
      whatsappGroupUrl: (payload.whatsappGroupUrl || '').trim(),
      materialsDriveUrl: (payload.materialsDriveUrl || '').trim(),
      createdAt: existing && existing.exists ? existing.data().createdAt : stamp,
      updatedAt: stamp
    };

    const imageDataUrl = (payload.imageDataUrl || '').trim();
    if (imageDataUrl) row.imageDataUrl = imageDataUrl;

    const paymentInstructions = (payload.paymentInstructions || '').trim();
    if (payload.paymentRequired === true) {
      const paymentQrDataUrl = (payload.paymentQrDataUrl || '').trim();
      if (!paymentQrDataUrl) {
        throw new ApiError('invalid_input', 'Upload the payment QR code when payment is required.');
      }
      row.paymentRequired = true;
      row.paymentQrDataUrl = paymentQrDataUrl;
      if (paymentInstructions) row.paymentInstructions = paymentInstructions;
    }

    await setDoc(doc(db, 'projects', id), row);
    return { program: { ...row, id } };
  } catch (err) {
    throw toError(err);
  }
}

export async function deleteProject(id) {
  try {
    await deleteDoc(doc(db, 'projects', id));

    const questions = await getDocs(
      query(collection(db, 'questions'), where('projectId', '==', id))
    );
    const tasks = await getDocs(query(collection(db, 'tasks'), where('projectId', '==', id)));
    const registrations = await getDocs(
      query(collection(db, 'registrations'), where('projectId', '==', id))
    );

    const batch = [];
    questions.forEach((item) => batch.push(deleteDoc(doc(db, 'questions', item.id))));
    tasks.forEach((item) => batch.push(deleteDoc(doc(db, 'tasks', item.id))));
    registrations.forEach((item) => batch.push(deleteDoc(doc(db, 'registrations', item.id))));
    await Promise.all(batch);

    await recomputeVolunteers();
    return { deleted: true };
  } catch (err) {
    throw toError(err);
  }
}

/* Form questions */

export async function listQuestions(projectId) {
  try {
    const snapshot = await getDocs(
      query(collection(db, 'questions'), where('projectId', '==', projectId), orderBy('order'))
    );
    return snapshot.docs.map((item) => {
      const data = item.data();
      return {
        id: item.id,
        projectId: data.projectId,
        label: data.label || '',
        type: data.type || 'text',
        required: Boolean(data.required),
        options: data.options || '',
        order: Number(data.order) || 0
      };
    });
  } catch (err) {
    throw toError(err);
  }
}

export async function saveQuestion(payload) {
  try {
    const projectId = (payload.projectId || '').trim();
    if (!projectId) throw new ApiError('invalid_input', 'A question needs a program.');
    const label = (payload.label || '').trim();
    if (!label) throw new ApiError('invalid_input', 'Enter the question label.');
    const type = payload.type || 'text';
    const options = (payload.options || '').trim();
    if (type === 'select' && !options) {
      throw new ApiError('invalid_input', 'A select question needs at least one option.');
    }

    const existing = payload.id ? await getDoc(doc(db, 'questions', payload.id)) : null;
    const id = existing && existing.exists ? payload.id : doc(collection(db, 'questions')).id;

    const order =
      payload.order !== undefined && payload.order !== null && String(payload.order).trim() !== ''
        ? Number(payload.order)
        : Date.now();

    const row = {
      projectId,
      label,
      type,
      required: Boolean(payload.required),
      options,
      order
    };
    await setDoc(doc(db, 'questions', id), row);
    return { question: { ...row, id } };
  } catch (err) {
    throw toError(err);
  }
}

export async function deleteQuestion(id) {
  try {
    await deleteDoc(doc(db, 'questions', id));
    return { deleted: true };
  } catch (err) {
    throw toError(err);
  }
}

/* Tasks */

export async function listTasks(projectId) {
  try {
    const snapshot = await getDocs(
      query(collection(db, 'tasks'), where('projectId', '==', projectId))
    );
    return snapshot.docs.map((item) => {
      const data = item.data();
      return {
        id: item.id,
        projectId: data.projectId,
        title: data.title || '',
        details: data.details || '',
        claimCount: Number(data.claimCount) || 0,
        createdAt: data.createdAt || '',
        updatedAt: data.updatedAt || ''
      };
    });
  } catch (err) {
    throw toError(err);
  }
}

export async function saveTask(payload) {
  try {
    const projectId = (payload.projectId || '').trim();
    if (!projectId) throw new ApiError('invalid_input', 'A task needs a program.');
    const title = (payload.title || '').trim();
    if (!title) throw new ApiError('invalid_input', 'Enter a task title.');

    const existing = payload.id ? await getDoc(doc(db, 'tasks', payload.id)) : null;
    const id = existing && existing.exists ? payload.id : doc(collection(db, 'tasks')).id;
    const stamp = new Date().toISOString();

    const row = {
      projectId,
      title,
      details: (payload.details || '').trim(),
      claimCount: existing && existing.exists ? Number(existing.data().claimCount) || 0 : 0,
      createdAt: existing && existing.exists ? existing.data().createdAt : stamp,
      updatedAt: stamp
    };
    await setDoc(doc(db, 'tasks', id), row);
    return { task: { ...row, id } };
  } catch (err) {
    throw toError(err);
  }
}

export async function deleteTask(id) {
  try {
    await deleteDoc(doc(db, 'tasks', id));
    return { deleted: true };
  } catch (err) {
    throw toError(err);
  }
}

/* Registrations and volunteers */

export async function listRegistrations(projectId) {
  try {
    const questions = await listQuestions(projectId);
    const snapshot = await getDocs(
      query(collection(db, 'registrations'), where('projectId', '==', projectId))
    );
    return snapshot.docs.map((item) => {
      const data = item.data();
      const answers = {};
      for (const question of questions) {
        const value = (data.answers && data.answers[question.id]) || undefined;
        if (value === undefined) continue;
        answers[question.label] = value;
      }
      return {
        id: item.id,
        projectId: data.projectId,
        volunteerEmail: data.volunteerEmail || '',
        volunteerName: data.volunteerName || '',
        phone: data.phone || '',
        icNumber: data.icNumber || '',
        guardianName: data.guardianName || '',
        guardianPhone: data.guardianPhone || '',
        answers,
        registeredAt: data.registeredAt || ''
      };
    });
  } catch (err) {
    throw toError(err);
  }
}

export async function listVolunteers(projectId) {
  try {
    const registrationsSnapshot = await getDocs(collection(db, 'registrations'));
    const projectsSnapshot = await getDocs(collection(db, 'projects'));

    const projectTitles = {};
    projectsSnapshot.docs.forEach((item) => {
      projectTitles[item.id] = item.data().title || '';
    });

    const byEmail = new Map();
    const order = [];
    for (const docItem of registrationsSnapshot.docs) {
      const r = docItem.data();
      const email = normalizeEmail(r.volunteerEmail);
      if (!email) continue;
      if (!byEmail.has(email)) {
        byEmail.set(email, {
          email,
          name: r.volunteerName || '',
          phone: r.phone || '',
          icNumber: r.icNumber || '',
          guardianName: r.guardianName || '',
          guardianPhone: r.guardianPhone || '',
          projectIds: [],
          projects: []
        });
        order.push(email);
      }
      const entry = byEmail.get(email);
      if (!entry.name) entry.name = r.volunteerName || '';
      if (!entry.phone) entry.phone = r.phone || '';
      if (!entry.icNumber) entry.icNumber = r.icNumber || '';
      if (!entry.guardianName) entry.guardianName = r.guardianName || '';
      if (!entry.guardianPhone) entry.guardianPhone = r.guardianPhone || '';
      const pid = r.projectId;
      if (entry.projectIds.indexOf(pid) < 0) {
        entry.projectIds.push(pid);
        entry.projects.push({ id: pid, title: projectTitles[pid] || 'Unknown program' });
      }
    }

    const volunteers = [];
    for (const email of order) {
      const entry = byEmail.get(email);
      const projectCount = entry.projectIds.length;
      delete entry.projectIds;
      if (projectId) {
        const keeps = entry.projects.some((p) => p.id === projectId);
        if (!keeps) continue;
      }
      volunteers.push({ ...entry, projectCount });
    }
    return volunteers;
  } catch (err) {
    throw toError(err);
  }
}

export async function exportRegistrationsCsv(projectId) {
  try {
    const projectSnap = await getDoc(doc(db, 'projects', projectId));
    if (!projectSnap.exists) {
      throw new ApiError('not_found', 'That program no longer exists.');
    }
    const project = projectSnap.data();

    const questions = await listQuestions(projectId);
    const registrations = await listRegistrations(projectId);

    const headers = ['Name', 'Email', 'Phone', 'IC number', 'Guardian name', 'Guardian phone', 'Registered at'].concat(
      questions.map((q) => q.label)
    );
    const lines = [headers.map(csvCell).join(',')];
    for (const registration of registrations) {
      const row = [
        registration.volunteerName,
        registration.volunteerEmail,
        registration.phone,
        registration.icNumber,
        registration.guardianName,
        registration.guardianPhone,
        registration.registeredAt
      ];
      for (const question of questions) {
        const value = registration.answers[question.label];
        row.push(value === undefined || value === null ? '' : value);
      }
      lines.push(row.map(csvCell).join(','));
    }
    const slug = (project.title || '')
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase();
    const date = new Date().toISOString().slice(0, 10);
    return {
      filename: (slug || 'program') + '-registrations-' + date + '.csv',
      csv: lines.join('\r\n')
    };
  } catch (err) {
    throw toError(err);
  }
}

function csvCell(value) {
  const text = value === undefined || value === null ? '' : String(value);
  if (/[",\r\n]/.test(text)) {
    return '"' + text.replace(/"/g, '""') + '"';
  }
  return text;
}

export function getToken() {
  const user = auth.currentUser;
  return user ? user.uid : '';
}

export { isConfigured } from '../lib/firebase';

async function recomputeVolunteers() {
  const registrationsSnapshot = await getDocs(collection(db, 'registrations'));
  const byEmail = new Map();
  const order = [];
  for (const docItem of registrationsSnapshot.docs) {
    const row = docItem.data();
    const email = normalizeEmail(row.volunteerEmail);
    if (!email) continue;
    if (!byEmail.has(email)) {
      byEmail.set(email, {
        email,
        name: row.volunteerName || '',
        phone: row.phone || '',
        icNumber: row.icNumber || '',
        guardianName: row.guardianName || '',
        guardianPhone: row.guardianPhone || '',
        firstRegisteredAt: row.registeredAt || '',
        lastRegisteredAt: row.registeredAt || '',
        projectIds: {}
      });
      order.push(email);
    }
    const entry = byEmail.get(email);
    if (!entry.name) entry.name = row.volunteerName || '';
    if (!entry.phone) entry.phone = row.phone || '';
    if (!entry.icNumber) entry.icNumber = row.icNumber || '';
    if (!entry.guardianName) entry.guardianName = row.guardianName || '';
    if (!entry.guardianPhone) entry.guardianPhone = row.guardianPhone || '';
    entry.projectIds[row.projectId] = true;
    const registeredAt = row.registeredAt || '';
    if (registeredAt && registeredAt < entry.firstRegisteredAt) entry.firstRegisteredAt = registeredAt;
    if (registeredAt && registeredAt > entry.lastRegisteredAt) entry.lastRegisteredAt = registeredAt;
  }
  for (const email of order) {
    const entry = byEmail.get(email);
    await setDoc(doc(db, 'volunteers', email), {
      email,
      name: entry.name,
      phone: entry.phone,
      icNumber: entry.icNumber,
      guardianName: entry.guardianName,
      guardianPhone: entry.guardianPhone,
      firstRegisteredAt: entry.firstRegisteredAt,
      lastRegisteredAt: entry.lastRegisteredAt,
      projectIds: Object.keys(entry.projectIds)
    });
  }
}
