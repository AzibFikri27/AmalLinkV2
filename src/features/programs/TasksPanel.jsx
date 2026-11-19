import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { listTasks, saveTask, deleteTask } from '../../data/firebaseRepository';
import useResource from '../../data/useResource';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '../../components/ui';
import Dialog from '../../components/Dialog';
import ConfirmDeleteDialog from './ConfirmDeleteDialog';

const FIELD_CLASS =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 transition-colors focus:outline-none focus-visible:outline-2 focus-visible:outline-amal-burgundy';

export default function TasksPanel({ project }) {
  const { data: tasks, error, isLoading, reload } = useResource(
    () => listTasks(project.id),
    [project.id]
  );
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [deletingTask, setDeletingTask] = useState(null);
  const [actionError, setActionError] = useState(null);

  const list = Array.isArray(tasks) ? tasks : [];

  async function handleDelete() {
    if (!deletingTask) return;
    setActionError(null);
    try {
      await deleteTask(deletingTask.id);
      setDeletingTask(null);
      reload();
    } catch (err) {
      setActionError(err && err.message ? err.message : 'The task could not be deleted.');
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-base font-semibold text-gray-900">Tasks</h3>
        <button
          type="button"
          onClick={() => {
            setActionError(null);
            setIsAddOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-lg bg-amal-burgundy hover:bg-amal-burgundyDark active:bg-amal-burgundyDark text-white text-xs font-semibold transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add task</span>
        </button>
      </div>

      {actionError ? (
        <p role="alert" className="rounded-xl border border-amal-burgundy/25 bg-amal-burgundyLight px-3 py-2 text-xs font-medium text-amal-burgundy">
          {actionError}
        </p>
      ) : null}

      {isLoading ? <LoadingBlock label="Loading tasks" rows={2} /> : null}

      {!isLoading && error ? (
        <ErrorBlock title="Tasks could not be loaded" message={error} onRetry={reload} />
      ) : null}

      {!isLoading && !error && list.length === 0 ? (
        <EmptyBlock
          title="No tasks yet"
          message="Post the work volunteers can claim. Volunteers pick these up on the public site; you only see how many claimed each one."
          icon={<Plus className="w-6 h-6" aria-hidden="true" />}
          action={
            <button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="px-4 py-2.5 min-h-[44px] rounded-lg bg-amal-burgundy hover:bg-amal-burgundyDark text-white text-xs font-semibold transition-colors"
            >
              Post the first task
            </button>
          }
        />
      ) : null}

      {!isLoading && !error && list.length > 0 ? (
        <ul className="space-y-2">
          {list.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onDelete={() => setDeletingTask(task)}
            />
          ))}
        </ul>
      ) : null}

      <AddTaskDialog
        isOpen={isAddOpen}
        project={project}
        onClose={() => setIsAddOpen(false)}
        onSaved={() => {
          setIsAddOpen(false);
          reload();
        }}
      />

      <ConfirmDeleteDialog
        isOpen={!!deletingTask}
        program={deletingTask ? { title: deletingTask.title } : null}
        subject="task"
        onClose={() => setDeletingTask(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}

function TaskCard({ task, onDelete }) {
  const [showDetails, setShowDetails] = useState(false);
  const detailsId = `task-details-${task.id}`;

  return (
    <li className="bg-white border border-gray-200 rounded-lg p-3.5">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-sm font-semibold text-gray-900 break-words">{task.title}</p>
      </div>
      {task.details ? (
        <>
          <button
            type="button"
            aria-expanded={showDetails}
            aria-controls={detailsId}
            onClick={() => setShowDetails((visible) => !visible)}
            className="w-full sm:w-auto min-h-[44px] mt-1 px-2 py-2 text-left text-xs font-semibold text-amal-burgundy hover:underline"
          >
            {showDetails ? 'Hide details' : 'View details'}
          </button>
          {showDetails ? (
            <p id={detailsId} className="text-xs text-gray-700 mt-0.5 whitespace-pre-line break-words">
              {task.details}
            </p>
          ) : null}
        </>
      ) : null}
      <p className="text-xs text-gray-600 mt-2">
        {task.claimCount === 0
          ? 'No volunteers claimed this yet'
          : `${task.claimCount} volunteer${task.claimCount === 1 ? '' : 's'} claimed this`}
      </p>
      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 mt-3 pt-3 border-t border-gray-100">
        <button
          type="button"
          onClick={onDelete}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 min-h-[44px] py-2 rounded-lg border border-amal-burgundy/30 text-amal-burgundy text-xs font-semibold hover:bg-amal-burgundyLight transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Delete</span>
        </button>
      </div>
    </li>
  );
}

function AddTaskDialog({ isOpen, project, onClose, onSaved }) {
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTitle('');
      setDetails('');
      setError(null);
    }
  }, [isOpen]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim()) {
      setError('Enter a task title.');
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      await saveTask({ projectId: project.id, title: title.trim(), details: details.trim() });
      onSaved();
    } catch (err) {
      setError(err && err.message ? err.message : 'The task could not be saved.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      title="Post a task"
      description="Volunteers claim tasks on the public site. You see how many claimed each one."
      onClose={onClose}
      labelledBy="add-task-title"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        <div>
          <label htmlFor="task-title" className="block text-xs font-semibold text-gray-800 mb-1">
            Task title
          </label>
          <input
            id="task-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            aria-invalid={error ? 'true' : 'false'}
            className={`${FIELD_CLASS} ${error ? 'border-[#DC2626]' : ''}`}
            placeholder="Set up the prayer hall"
          />
        </div>

        <div>
          <label htmlFor="task-details" className="block text-xs font-semibold text-gray-800 mb-1">
            Details <span className="font-normal text-gray-500">(optional)</span>
          </label>
          <textarea
            id="task-details"
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            maxLength={400}
            className={`${FIELD_CLASS} resize-y`}
            placeholder="What the volunteer should know"
          />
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
            {isSaving ? 'Posting...' : 'Post task'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

