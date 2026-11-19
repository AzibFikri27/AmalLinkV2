import React from 'react';
import { AlertTriangle } from 'lucide-react';
import Dialog from '../../components/Dialog';

export default function ConfirmDeleteDialog({
  isOpen,
  program = null,
  taskCount = 0,
  registrationCount = 0,
  subject = 'program',
  onClose,
  onConfirm
}) {
  if (!isOpen || !program) return null;

  const title = program.title;
  const isProgram = subject === 'program';

  let body;
  if (!isProgram) {
    body = (
      <>
        <span className="font-semibold text-gray-900">{title}</span> will be removed from this
        project. Volunteers who already claimed it keep their claim.
      </>
    );
  } else {
    const parts = [];
    if (taskCount > 0) {
      parts.push(`${taskCount} task${taskCount === 1 ? '' : 's'}`);
    }
    if (registrationCount > 0) {
      parts.push(`${registrationCount} registration${registrationCount === 1 ? '' : 's'}`);
    }
    const cascade = parts.length
      ? `Its ${parts.join(' and ')} will be removed as well.`
      : 'There is nothing else attached to it.';
    body = (
      <>
        <span className="font-semibold text-gray-900">{title}</span> will be removed from the
        workspace. {cascade}
      </>
    );
  }

  return (
    <Dialog
      isOpen={isOpen}
      title={isProgram ? 'Delete this project?' : 'Delete this task?'}
      onClose={onClose}
      labelledBy="confirm-delete-title"
    >
      <div className="w-10 h-10 rounded-xl bg-amal-burgundyLight text-amal-burgundy flex items-center justify-center mb-3">
        <AlertTriangle className="w-5 h-5" aria-hidden="true" />
      </div>

      <p id="confirm-delete-body" className="text-xs text-gray-700 mt-1.5">
        {body}
      </p>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 mt-5">
        <button
          type="button"
          onClick={onClose}
          className="w-full sm:w-auto px-4 py-2.5 rounded-lg border border-gray-300 bg-white text-gray-800 text-sm font-medium hover:bg-gray-100 transition-colors"
        >
          Keep it
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="w-full sm:w-auto px-4 py-2.5 rounded-lg bg-amal-burgundy hover:bg-amal-burgundyDark active:bg-amal-burgundyDark text-white text-sm font-semibold transition-colors"
        >
          {isProgram ? 'Delete project' : 'Delete task'}
        </button>
      </div>
    </Dialog>
  );
}
