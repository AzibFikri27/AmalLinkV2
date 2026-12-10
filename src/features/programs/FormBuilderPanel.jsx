import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Pencil, Link2, Lock, ChevronUp, ChevronDown } from 'lucide-react';
import { listQuestions, saveQuestion, deleteQuestion } from '../../data/firebaseRepository';
import useResource from '../../data/useResource';
import { QUESTION_TYPES, QUESTION_TYPE_LABELS } from '../../data/programModel';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '../../components/ui';
import Dialog from '../../components/Dialog';

const PUBLIC_SITE_URL = (import.meta.env.VITE_PUBLIC_SITE_URL || '').trim().replace(/\/$/, '');

const BASE_QUESTIONS = [
  { label: 'Name', type: 'text', required: true },
  { label: 'Email', type: 'text', required: true },
  { label: 'Phone', type: 'text', required: true },
  { label: 'IC number', type: 'text', required: true },
  { label: 'Guardian name (nama waris)', type: 'text', required: true },
  { label: 'Guardian phone (no. telefon waris)', type: 'text', required: true }
];

const FIELD_CLASS =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 transition-colors focus:outline-none focus-visible:outline-2 focus-visible:outline-amal-burgundy';

export default function FormBuilderPanel({ project }) {
  const { data: questions, error, isLoading, reload } = useResource(
    () => listQuestions(project.id),
    [project.id]
  );
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [copyStatus, setCopyStatus] = useState(null);

  const list = Array.isArray(questions) ? questions : [];

  async function handleDelete() {
    if (!deleting) return;
    setActionError(null);
    try {
      await deleteQuestion(deleting.id);
      setDeleting(null);
      reload();
    } catch (err) {
      setActionError(err && err.message ? err.message : 'The question could not be deleted.');
    }
  }

  async function handleMove(question, direction) {
    setActionError(null);
    try {
      await saveQuestion({
        id: question.id,
        projectId: question.projectId,
        label: question.label,
        type: question.type,
        required: question.required,
        options: question.options,
        order: question.order + direction
      });
      reload();
    } catch (err) {
      setActionError(err && err.message ? err.message : 'The question order could not be changed.');
    }
  }

  const formUrl = PUBLIC_SITE_URL ? `${PUBLIC_SITE_URL}/programs/${project.id}` : '';

  useEffect(() => {
    setCopyStatus(null);
  }, [formUrl]);

  async function handleCopyLink() {
    setCopyStatus(null);
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) {
        throw new Error('Clipboard access is unavailable. Select and copy the link above.');
      }
      await navigator.clipboard.writeText(formUrl);
      setCopyStatus({ type: 'success', message: 'Link copied to the clipboard.' });
    } catch (err) {
      setCopyStatus({
        type: 'error',
        message: err && err.message ? err.message : 'The link could not be copied. Select and copy it above.'
      });
    }
  }


  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-base font-semibold text-gray-900">Registration form</h3>
        <button
          type="button"
          onClick={() => {
            setActionError(null);
            setEditing({ mode: 'create' });
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-lg bg-amal-burgundy hover:bg-amal-burgundyDark active:bg-amal-burgundyDark text-white text-xs font-semibold transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add question</span>
        </button>
      </div>

      {actionError ? (
        <p role="alert" className="rounded-xl border border-amal-burgundy/25 bg-amal-burgundyLight px-3 py-2 text-xs font-medium text-amal-burgundy">
          {actionError}
        </p>
      ) : null}

      {/* Base questions are fixed by the schema */}
      <section aria-label="Base questions" className="bg-white border border-gray-200 rounded-lg p-4">
        <p className="text-[11px] font-semibold text-gray-500 mb-2">Always included</p>
        <ul className="space-y-2">
          {BASE_QUESTIONS.map((question) => (
            <li key={question.label} className="flex items-center justify-between gap-3 text-xs">
              <span className="text-gray-900 font-semibold">{question.label}</span>
              <span className="inline-flex items-center gap-1 text-gray-600">
                <Lock className="w-3 h-3" aria-hidden="true" />
                Required
              </span>
            </li>
          ))}
        </ul>
      </section>

      {isLoading ? <LoadingBlock label="Loading questions" rows={2} /> : null}

      {!isLoading && error ? (
        <ErrorBlock title="Questions could not be loaded" message={error} onRetry={reload} />
      ) : null}

      {!isLoading && !error && list.length === 0 ? (
        <EmptyBlock
          title="No extra questions yet"
          message="Name, email, phone, IC number and guardian contacts are collected already. Add questions for what this project needs to know, such as dietary needs or transport."
          icon={<Plus className="w-6 h-6" aria-hidden="true" />}
          action={
            <button
              type="button"
              onClick={() => setEditing({ mode: 'create' })}
              className="px-4 py-2.5 min-h-[44px] rounded-lg bg-amal-burgundy hover:bg-amal-burgundyDark text-white text-xs font-semibold transition-colors"
            >
              Add the first question
            </button>
          }
        />
      ) : null}

      {!isLoading && !error && list.length > 0 ? (
        <ul className="space-y-2">
          {list.map((question, index) => (
            <li key={question.id} className="bg-white border border-gray-200 rounded-lg p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900 break-words">{question.label}</p>
                  <p className="text-xs text-gray-600 mt-1 break-words">
                    {QUESTION_TYPE_LABELS[question.type] || question.type}
                    {question.required ? ' - required' : ' - optional'}
                    {question.options ? ` - ${question.options}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={() => handleMove(question, -1)}
                  disabled={index === 0}
                  aria-label={`Move ${question.label} up`}
                  className="p-2.5 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(question, 1)}
                  disabled={index === list.length - 1}
                  aria-label={`Move ${question.label} down`}
                  className="p-2.5 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditing({ mode: 'edit', question })}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[44px] py-2 rounded-lg border border-gray-300 text-gray-800 text-xs font-semibold hover:bg-gray-100 transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(question)}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[44px] py-2 rounded-lg border border-amal-burgundy/30 text-amal-burgundy text-xs font-semibold hover:bg-amal-burgundyLight transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {/* Share the form */}
      <section aria-label="Public form link" className="bg-white border border-gray-200 rounded-lg p-3.5">
        <p className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
          <Link2 className="w-3.5 h-3.5 text-amal-green" aria-hidden="true" />
          Public form link
        </p>
        {formUrl ? (
          <>
            <p className="text-[11px] text-gray-600 mt-1 break-all">{formUrl}</p>
            <button
              type="button"
              onClick={handleCopyLink}
              className="mt-3 w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-lg border border-gray-300 text-gray-800 text-sm font-semibold hover:bg-gray-100 active:bg-gray-200 transition-colors"
            >
              Copy link
            </button>
            {copyStatus ? (
              <p
                role={copyStatus.type === 'error' ? 'alert' : 'status'}
                className={`mt-2 text-xs font-medium ${copyStatus.type === 'error' ? 'text-[#9F1239]' : 'text-amal-green'}`}
              >
                {copyStatus.message}
              </p>
            ) : null}
          </>
        ) : (
          <p className="text-[11px] text-gray-600 mt-1">
            The public volunteer site address is not configured yet. Set VITE_PUBLIC_SITE_URL in the
            environment file once the volunteer site is live.
          </p>
        )}
      </section>

      <QuestionDialog
        key={editing ? `${editing.mode}-${editing.question?.id || 'new'}` : 'closed'}
        state={editing}
        projectId={project.id}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          reload();
        }}
      />

      <Dialog
        isOpen={!!deleting}
        title="Delete this question?"
        onClose={() => setDeleting(null)}
        labelledBy="delete-question-title"
      >
        <p className="text-xs text-gray-700">
          <span className="font-semibold text-gray-900">{deleting ? deleting.label : ''}</span> will
          be removed from the form. Answers already collected stay in the registration records, but
          the question no longer appears in the form or the CSV.
        </p>
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 mt-5">
          <button
            type="button"
            onClick={() => setDeleting(null)}
            className="w-full sm:w-auto px-4 py-2.5 rounded-lg border border-gray-300 bg-white text-gray-800 text-sm font-medium hover:bg-gray-100 transition-colors"
          >
            Keep it
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-lg bg-amal-burgundy hover:bg-amal-burgundyDark active:bg-amal-burgundyDark text-white text-sm font-semibold transition-colors"
          >
            Delete question
          </button>
        </div>
      </Dialog>
    </div>
  );
}

function QuestionDialog({ state, projectId, onClose, onSaved }) {
  const [label, setLabel] = useState('');
  const [type, setType] = useState('text');
  const [required, setRequired] = useState(false);
  const [options, setOptions] = useState('');
  const [error, setError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const isEdit = state && state.mode === 'edit';

  useEffect(() => {
    if (!state) return;
    const question = state.question;
    setLabel(question ? question.label : '');
    setType(question ? question.type : 'text');
    setRequired(question ? Boolean(question.required) : false);
    setOptions(question ? question.options || '' : '');
    setError(null);
  }, [state]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!label.trim()) {
      setError('Enter the question label.');
      return;
    }
    if (type === 'select' && !options.trim()) {
      setError('A choice question needs at least one option, separated by commas.');
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      await saveQuestion({
        id: isEdit ? state.question.id : undefined,
        projectId,
        label: label.trim(),
        type,
        required,
        options: type === 'select' ? options.trim() : ''
      });
      onSaved();
    } catch (err) {
      setError(err && err.message ? err.message : 'The question could not be saved.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog
      isOpen={!!state}
      title={isEdit ? 'Edit question' : 'Add question'}
      description="The label is what volunteers read on the form."
      onClose={onClose}
      labelledBy="question-dialog-title"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        <div>
          <label htmlFor="question-label" className="block text-xs font-semibold text-gray-800 mb-1">
            Question label
          </label>
          <input
            id="question-label"
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={120}
            aria-invalid={error ? 'true' : 'false'}
            className={`${FIELD_CLASS} ${error ? 'border-[#DC2626]' : ''}`}
            placeholder="Do you need transport?"
          />
        </div>

        <div>
          <label htmlFor="question-type" className="block text-xs font-semibold text-gray-800 mb-1">
            Answer type
          </label>
          <select
            id="question-type"
            value={type}
            onChange={(e) => setType(e.target.value)}
            className={FIELD_CLASS}
          >
            {QUESTION_TYPES.map((value) => (
              <option key={value} value={value}>
                {QUESTION_TYPE_LABELS[value]}
              </option>
            ))}
          </select>
        </div>

        {type === 'select' ? (
          <div>
            <label htmlFor="question-options" className="block text-xs font-semibold text-gray-800 mb-1">
              Options
            </label>
            <input
              id="question-options"
              type="text"
              value={options}
              onChange={(e) => setOptions(e.target.value)}
              className={FIELD_CLASS}
              placeholder="Yes, No, Not sure"
            />
          </div>
        ) : null}

        <div className="flex items-center gap-2">
          <input
            id="question-required"
            type="checkbox"
            checked={required}
            onChange={(e) => setRequired(e.target.checked)}
            className="w-4 h-4 rounded border-gray-300 accent-amal-burgundy"
          />
          <label htmlFor="question-required" className="text-xs font-semibold text-gray-800">
            Required
          </label>
        </div>

        {error ? (
          <p role="alert" className="text-xs font-medium text-[#9F1239]">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2.5 rounded-lg border border-gray-300 bg-white text-gray-800 text-sm font-medium hover:bg-gray-100 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="w-full sm:w-auto px-4 py-2.5 rounded-lg bg-amal-burgundy hover:bg-amal-burgundyDark active:bg-amal-burgundyDark disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors"
          >
            {isSaving ? 'Saving...' : isEdit ? 'Save changes' : 'Add question'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

