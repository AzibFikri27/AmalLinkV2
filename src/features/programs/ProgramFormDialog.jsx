import React, { useEffect, useRef, useState } from 'react';
import {
  PROGRAM_STATUSES,
  STATUS_META,
  draftToProgramPayload,
  emptyProgramDraft,
  programToDraft,
  validateProgram
} from '../../data/programModel';
import Dialog from '../../components/Dialog';
import { resizeImageFile } from '../../data/imageResize';

const FIELD_CLASS =
  'w-full rounded-lg border bg-white px-3 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 transition-colors focus:outline-none focus-visible:outline-2 focus-visible:outline-amal-burgundy';

export default function ProgramFormDialog({
  isOpen,
  mode = 'create',
  program = null,
  onClose,
  onSubmit
}) {
  const [draft, setDraft] = useState(emptyProgramDraft);
  const [errors, setErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [imageError, setImageError] = useState(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const titleInputRef = useRef(null);

  const isEdit = mode === 'edit';

  useEffect(() => {
    if (isOpen) {
      setDraft(program ? programToDraft(program) : emptyProgramDraft());
      setErrors({});
      setImageError(null);
      setIsProcessingImage(false);
      setIsSaving(false);
    }
  }, [isOpen, program]);

  useEffect(() => {
    if (isOpen) {
      const frame = window.requestAnimationFrame(() => titleInputRef.current?.focus());
      return () => window.cancelAnimationFrame(frame);
    }
    return undefined;
  }, [isOpen]);

  function update(field, value) {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const found = validateProgram(draft);
    setErrors(found);
    const keys = Object.keys(found);
    if (keys.length > 0) return;

    setIsSaving(true);
    try {
      await onSubmit(draftToProgramPayload(draft));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleImageChange(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;

    setImageError(null);
    setIsProcessingImage(true);
    try {
      const dataUrl = await resizeImageFile(file);
      update('imageDataUrl', dataUrl);
    } catch (err) {
      setImageError('That image could not be used. Choose a JPEG, PNG or WebP file.');
    } finally {
      setIsProcessingImage(false);
    }
  }

  function handleClearImage() {
    update('imageDataUrl', '');
    setImageError(null);
  }

  function fieldError(name) {
    if (!errors[name]) return null;
    return (
      <p id={`program-${name}-error`} role="alert" className="mt-1 text-xs font-medium text-[#9F1239]">
        {errors[name]}
      </p>
    );
  }

  function inputClass(name) {
    return errors[name]
      ? `${FIELD_CLASS} border-[#DC2626] focus-visible:outline-[#DC2626]`
      : `${FIELD_CLASS} border-gray-300`;
  }

  const describedBy = (name) => (errors[name] ? `program-${name}-error` : undefined);

  return (
    <Dialog
      isOpen={isOpen}
      title={isEdit ? 'Edit project' : 'New project'}
      description={
        isEdit
          ? 'Venue and status can be corrected at any time. The creation time stays as it is.'
          : 'Record the venue and status so the team works from one shared plan.'
      }
      onClose={onClose}
      labelledBy="program-dialog-title"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        <div>
          <label htmlFor="program-title" className="block text-xs font-semibold text-gray-800 mb-1">
            Project title
          </label>
          <input
            id="program-title"
            name="title"
            ref={titleInputRef}
            type="text"
            value={draft.title}
            onChange={(e) => update('title', e.target.value)}
            maxLength={80}
            aria-invalid={errors.title ? 'true' : 'false'}
            aria-describedby={describedBy('title')}
            className={inputClass('title')}
            placeholder="Iftar and Friday Prep"
          />
          {fieldError('title')}
        </div>

        <div>
          <label htmlFor="program-venue" className="block text-xs font-semibold text-gray-800 mb-1">
            Venue name
          </label>
          <input
            id="program-venue"
            name="venueName"
            type="text"
            value={draft.venueName}
            onChange={(e) => update('venueName', e.target.value)}
            maxLength={80}
            aria-invalid={errors.venueName ? 'true' : 'false'}
            aria-describedby={describedBy('venueName')}
            className={inputClass('venueName')}
            placeholder="Venue name"
          />
          {fieldError('venueName')}
        </div>

        <div>
          <label htmlFor="program-address" className="block text-xs font-semibold text-gray-800 mb-1">
            Venue address <span className="font-normal text-gray-500">(optional)</span>
          </label>
          <input
            id="program-address"
            name="venueAddress"
            type="text"
            value={draft.venueAddress}
            onChange={(e) => update('venueAddress', e.target.value)}
            maxLength={160}
            aria-invalid={errors.venueAddress ? 'true' : 'false'}
            aria-describedby={describedBy('venueAddress')}
            className={inputClass('venueAddress')}
            placeholder="Street, district"
          />
          {fieldError('venueAddress')}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="program-date" className="block text-xs font-semibold text-gray-800 mb-1">
              Event date <span className="font-normal text-gray-500">(optional)</span>
            </label>
            <input
              id="program-date"
              name="eventDate"
              type="date"
              value={draft.eventDate}
              onChange={(e) => update('eventDate', e.target.value)}
              aria-invalid={errors.eventDate ? 'true' : 'false'}
              aria-describedby={describedBy('eventDate')}
              className={inputClass('eventDate')}
            />
            {fieldError('eventDate')}
          </div>

          <div>
            <label htmlFor="program-status" className="block text-xs font-semibold text-gray-800 mb-1">
              Status
            </label>
            <select
              id="program-status"
              name="status"
              value={draft.status}
              onChange={(e) => update('status', e.target.value)}
              className={inputClass('status')}
            >
              {PROGRAM_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_META[status].label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-gray-500 mt-1">
              Only Active projects accept registrations.
            </p>
          </div>
        </div>

        <div>
          <label htmlFor="program-image" className="block text-xs font-semibold text-gray-800 mb-1">
            Cover image <span className="font-normal text-gray-500">(optional)</span>
          </label>
          <input
            id="program-image"
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleImageChange}
            className={`${FIELD_CLASS} border-gray-300 file:mr-3 file:rounded-lg file:border-0 file:bg-amal-burgundyLight file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-amal-burgundy file:cursor-pointer`}
          />
          <p className="text-[11px] text-gray-500 mt-1">
            Saved as a small JPEG under 1280px so the public page loads quickly.
          </p>
          {isProcessingImage ? (
            <p className="mt-1 text-xs text-gray-600">Resizing image...</p>
          ) : null}
          {draft.imageDataUrl ? (
            <div className="mt-2 flex items-start gap-3">
              <img
                src={draft.imageDataUrl}
                alt="Cover image preview"
                width={160}
                height={90}
                className="rounded-lg object-cover border border-gray-200"
              />
              <button
                type="button"
                onClick={handleClearImage}
                className="min-h-[44px] px-3 py-2 rounded-lg border border-gray-300 bg-white text-sm font-medium text-gray-800 hover:bg-gray-100 transition-colors"
              >
                Remove image
              </button>
            </div>
          ) : null}
          {imageError ? (
            <p role="alert" className="mt-1 text-xs font-medium text-[#9F1239]">
              {imageError}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="program-notes" className="block text-xs font-semibold text-gray-800 mb-1">
            Notes <span className="font-normal text-gray-500">(optional)</span>
          </label>
          <textarea
            id="program-notes"
            name="notes"
            rows={3}
            maxLength={500}
            value={draft.notes}
            onChange={(e) => update('notes', e.target.value)}
            aria-invalid={errors.notes ? 'true' : 'false'}
            aria-describedby={describedBy('notes')}
            className={`${inputClass('notes')} resize-y`}
            placeholder="What the team needs to know"
          />
          {fieldError('notes')}
        </div>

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
            {isSaving ? 'Saving...' : isEdit ? 'Save changes' : 'Create project'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
