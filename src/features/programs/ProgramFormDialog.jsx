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
import { resizeImageFile, resizeQrImageFile } from '../../data/imageResize';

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
  const [paymentQrError, setPaymentQrError] = useState(null);
  const [isProcessingQr, setIsProcessingQr] = useState(false);
  const titleInputRef = useRef(null);
  const qrFileRef = useRef(null);

  const isEdit = mode === 'edit';

  useEffect(() => {
    if (isOpen) {
      setDraft(program ? programToDraft(program) : emptyProgramDraft());
      qrFileRef.current = program && program.paymentQrDataUrl ? program.paymentQrDataUrl : '';
      setErrors({});
      setImageError(null);
      setIsProcessingImage(false);
      setPaymentQrError(null);
      setIsProcessingQr(false);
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
    if (field === 'paymentQrDataUrl') qrFileRef.current = value;
    setDraft((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  // The parent closes the dialog on success; only a thrown error keeps it open.
  async function handleSubmit(e) {
    e.preventDefault();
    if (isSaving || isProcessingQr || isProcessingImage) return;

    const found = validateProgram(draft);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      if (found.paymentQrDataUrl || found.paymentInstructions) {
        document.getElementById('program-payment-qr')?.focus();
      } else if (found.whatsappGroupUrl) {
        document.getElementById('program-whatsapp-group')?.focus();
      } else if (found.materialsDriveUrl) {
        document.getElementById('program-materials-drive')?.focus();
      }
      return;
    }

    setErrors({});
    setIsSaving(true);
    try {
      // The ref survives a stale form re-render while the input file is read.
      const payload = draftToProgramPayload({
        ...draft,
        paymentQrDataUrl: draft.paymentQrDataUrl || qrFileRef.current || ''
      });
      await onSubmit(payload);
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

  function togglePaymentRequired(e) {
    const required = e.target.checked;
    // Off clears the QR, so a saved project never shows one nobody is using.
    if (!required) qrFileRef.current = '';
    setDraft((prev) => ({
      ...prev,
      paymentRequired: required,
      paymentQrDataUrl: required ? prev.paymentQrDataUrl : '',
      paymentInstructions: required ? prev.paymentInstructions : ''
    }));
    setPaymentQrError(null);
    if (!required) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.paymentQrDataUrl;
        delete next.paymentInstructions;
        return next;
      });
    }
  }

  async function handleQrChange(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;

    setPaymentQrError(null);
    setIsProcessingQr(true);
    try {
      const dataUrl = await resizeQrImageFile(file);
      qrFileRef.current = dataUrl;
      update('paymentQrDataUrl', dataUrl);
    } catch (err) {
      qrFileRef.current = '';
      setPaymentQrError(err && err.message ? err.message : 'That QR image could not be used.');
    } finally {
      setIsProcessingQr(false);
    }
  }

  function handleClearQr() {
    qrFileRef.current = '';
    update('paymentQrDataUrl', '');
    setPaymentQrError(null);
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

        <div>
          <label htmlFor="program-whatsapp-group" className="block text-xs font-semibold text-gray-800 mb-1">
            WhatsApp group invite <span className="font-normal text-gray-500">(optional)</span>
          </label>
          <input
            id="program-whatsapp-group"
            name="whatsappGroupUrl"
            type="url"
            inputMode="url"
            value={draft.whatsappGroupUrl}
            onChange={(e) => update('whatsappGroupUrl', e.target.value)}
            maxLength={200}
            aria-invalid={errors.whatsappGroupUrl ? 'true' : 'false'}
            aria-describedby={[
              'program-whatsapp-group-hint',
              errors.whatsappGroupUrl ? 'program-whatsappGroupUrl-error' : null
            ]
              .filter(Boolean)
              .join(' ')}
            className={inputClass('whatsappGroupUrl')}
            placeholder="https://chat.whatsapp.com/..."
          />
          <p id="program-whatsapp-group-hint" className="text-[11px] text-gray-600 mt-1">
            Volunteers see this link on the volunteer site after they register. Leave it empty if the group is not ready.
          </p>
          {fieldError('whatsappGroupUrl')}
        </div>

        <div>
          <label htmlFor="program-materials-drive" className="block text-xs font-semibold text-gray-800 mb-1">
            Google Drive link <span className="font-normal text-gray-500">(optional)</span>
          </label>
          <input
            id="program-materials-drive"
            name="materialsDriveUrl"
            type="url"
            inputMode="url"
            value={draft.materialsDriveUrl}
            onChange={(e) => update('materialsDriveUrl', e.target.value)}
            maxLength={200}
            aria-invalid={errors.materialsDriveUrl ? 'true' : 'false'}
            aria-describedby={[
              'program-materials-drive-hint',
              errors.materialsDriveUrl ? 'program-materialsDriveUrl-error' : null
            ]
              .filter(Boolean)
              .join(' ')}
            className={inputClass('materialsDriveUrl')}
            placeholder="https://drive.google.com/drive/folders/..."
          />
          <p id="program-materials-drive-hint" className="text-[11px] text-gray-600 mt-1">
            One Drive folder for media, e-cert or anything volunteers need after the program. They see it once the project is Completed.
          </p>
          {fieldError('materialsDriveUrl')}
        </div>

        <div id="program-payment" className="space-y-3 pt-3 border-t border-gray-200/90">
          <label
            htmlFor="program-payment-required"
            className="flex items-start gap-3 min-h-[44px] py-2 cursor-pointer"
          >
            <input
              id="program-payment-required"
              type="checkbox"
              checked={draft.paymentRequired}
              onChange={togglePaymentRequired}
              aria-describedby="program-payment-required-hint"
              className="mt-0.5 h-5 w-5 shrink-0 rounded border-gray-300 accent-amal-burgundy cursor-pointer"
            />
            <span>
              <span className="block text-xs font-semibold text-gray-800">Payment is required to register</span>
              <span id="program-payment-required-hint" className="block text-[11px] font-normal text-gray-600 mt-0.5">
                Volunteers see this QR code and these instructions on the public form. The form does not collect or confirm payments.
              </span>
            </span>
          </label>

          {draft.paymentRequired ? (
            <div className="space-y-3">
              <div>
                <label htmlFor="program-payment-qr" className="block text-xs font-semibold text-gray-800 mb-1">
                  Payment QR code
                </label>
                <input
                  id="program-payment-qr"
                  name="paymentQr"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleQrChange}
                  aria-invalid={errors.paymentQrDataUrl ? 'true' : 'false'}
                  aria-describedby={[
                    'program-payment-qr-hint',
                    errors.paymentQrDataUrl ? 'program-paymentQrDataUrl-error' : null
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  className={`${errors.paymentQrDataUrl ? 'border-[#DC2626]' : 'border-gray-300'} ${FIELD_CLASS} file:mr-3 file:rounded-lg file:border-0 file:bg-amal-burgundyLight file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-amal-burgundy file:cursor-pointer`}
                />
                <p id="program-payment-qr-hint" className="text-[11px] text-gray-600 mt-1">
                  Saved as a square JPEG at 800px and 200KB or smaller so it stays scannable.
                </p>
                {isProcessingQr ? (
                  <p role="status" className="mt-1 text-xs text-gray-600">Checking and resizing the QR image...</p>
                ) : null}
                {draft.paymentQrDataUrl ? (
                  <div className="mt-2 flex items-start gap-3">
                    <img
                      src={draft.paymentQrDataUrl}
                      alt="Payment QR code preview"
                      width={160}
                      height={160}
                      className="h-40 w-40 rounded-lg object-contain border border-gray-200 bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleClearQr}
                      className="min-h-[44px] px-3 py-2 rounded-lg border border-gray-300 bg-white text-sm font-medium text-gray-800 hover:bg-gray-100 transition-colors"
                    >
                      Remove QR
                    </button>
                  </div>
                ) : null}
                {paymentQrError ? (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#9F1239]">
                    {paymentQrError}
                  </p>
                ) : null}
                {fieldError('paymentQrDataUrl')}
              </div>

              <div>
                <label htmlFor="program-payment-instructions" className="block text-xs font-semibold text-gray-800 mb-1">
                  Payment instructions <span className="font-normal text-gray-500">(optional)</span>
                </label>
                <textarea
                  id="program-payment-instructions"
                  name="paymentInstructions"
                  rows={3}
                  maxLength={300}
                  value={draft.paymentInstructions}
                  onChange={(e) => update('paymentInstructions', e.target.value)}
                  aria-invalid={errors.paymentInstructions ? 'true' : 'false'}
                  aria-describedby={describedBy('paymentInstructions')}
                  className={`${inputClass('paymentInstructions')} resize-y`}
                  placeholder="Where the payment goes and what to write in the reference"
                />
                {fieldError('paymentInstructions')}
              </div>
            </div>
          ) : null}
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
            disabled={isSaving || isProcessingQr || isProcessingImage}
            className="w-full sm:w-auto px-4 py-2.5 rounded-lg bg-amal-burgundy hover:bg-amal-burgundyDark active:bg-amal-burgundyDark disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors"
          >
            {isSaving ? 'Saving...' : isEdit ? 'Save changes' : 'Create project'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
