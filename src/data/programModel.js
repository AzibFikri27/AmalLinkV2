export const PROGRAM_STATUSES = ['Draft', 'Active', 'Completed', 'Cancelled'];

export const STATUS_META = {
  Draft: {
    label: 'Draft',
    badgeClass: 'bg-gray-100 text-gray-700 border border-gray-300/70',
    dotClass: 'bg-gray-400'
  },
  Active: {
    label: 'Active',
    badgeClass: 'bg-amal-greenLight text-amal-green border border-amal-green/25',
    dotClass: 'bg-amal-green'
  },
  Completed: {
    label: 'Completed',
    badgeClass: 'bg-slate-100 text-slate-700 border border-slate-300/70',
    dotClass: 'bg-slate-500'
  },
  Cancelled: {
    label: 'Cancelled',
    badgeClass: 'bg-amal-burgundyLight text-amal-burgundy border border-amal-burgundy/25',
    dotClass: 'bg-amal-burgundy'
  }
};

export const QUESTION_TYPES = ['text', 'textarea', 'number', 'date', 'select', 'checkbox'];

export const QUESTION_TYPE_LABELS = {
  text: 'Short text',
  textarea: 'Long text',
  number: 'Number',
  date: 'Date',
  select: 'Choice',
  checkbox: 'Checkbox'
};

export function statusMeta(status) {
  return STATUS_META[status] || STATUS_META.Draft;
}

export function emptyProgramDraft() {
  return {
    title: '',
    venueName: '',
    venueAddress: '',
    eventDate: '',
    status: 'Draft',
    notes: '',
    imageDataUrl: '',
    whatsappGroupUrl: '',
    materialsDriveUrl: '',
    paymentRequired: false,
    paymentQrDataUrl: '',
    paymentInstructions: ''
  };
}

export function programToDraft(program) {
  return {
    title: program.title || '',
    venueName: program.venueName || '',
    venueAddress: program.venueAddress || '',
    eventDate: program.eventDate || '',
    status: program.status || 'Draft',
    notes: program.notes || '',
    imageDataUrl: program.imageDataUrl || '',
    whatsappGroupUrl: program.whatsappGroupUrl || '',
    materialsDriveUrl: program.materialsDriveUrl || '',
    paymentRequired: program.paymentRequired === true,
    paymentQrDataUrl: program.paymentQrDataUrl || '',
    paymentInstructions: program.paymentInstructions || ''
  };
}

export function validateProgram(draft) {
  const errors = {};
  const title = (draft.title || '').trim();
  const venueName = (draft.venueName || '').trim();
  const venueAddress = (draft.venueAddress || '').trim();
  const notes = (draft.notes || '').trim();
  const eventDate = (draft.eventDate || '').trim();

  if (!title) {
    errors.title = 'Give the program a title.';
  } else if (title.length > 80) {
    errors.title = 'Keep the title under 80 characters.';
  }

  if (!venueName) {
    errors.venueName = 'Enter the venue name.';
  } else if (venueName.length > 80) {
    errors.venueName = 'Keep the venue name under 80 characters.';
  }

  if (venueAddress.length > 160) {
    errors.venueAddress = 'Keep the address under 160 characters.';
  }

  if (eventDate && !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
    errors.eventDate = 'Use the date picker to set the event date.';
  }

  if (notes.length > 500) {
    errors.notes = 'Keep notes under 500 characters.';
  }

  const whatsappGroupUrl = (draft.whatsappGroupUrl || '').trim();
  if (whatsappGroupUrl) {
    if (whatsappGroupUrl.length > 200) {
      errors.whatsappGroupUrl = 'Keep the group link under 200 characters.';
    } else if (!/^https:\/\/[^\s]+\.[^\s]+$/i.test(whatsappGroupUrl)) {
      errors.whatsappGroupUrl = 'Enter the full group invite link, starting with https://.';
    }
  }

  const materialsDriveUrl = (draft.materialsDriveUrl || '').trim();
  if (materialsDriveUrl) {
    if (materialsDriveUrl.length > 200) {
      errors.materialsDriveUrl = 'Keep the Drive link under 200 characters.';
    } else if (!/^https:\/\/[^\s]+\.[^\s]+$/i.test(materialsDriveUrl)) {
      errors.materialsDriveUrl = 'Enter the full Drive link, starting with https://.';
    }
  }

  const paymentInstructions = (draft.paymentInstructions || '').trim();
  if (draft.paymentRequired) {
    if (!(draft.paymentQrDataUrl || '').trim()) {
      errors.paymentQrDataUrl = 'Upload the payment QR code when payment is required.';
    }
    if (paymentInstructions.length > 300) {
      errors.paymentInstructions = 'Keep payment instructions under 300 characters.';
    }
  }

  return errors;
}

export function draftToProgramPayload(draft) {
  const payload = {
    title: (draft.title || '').trim(),
    venueName: (draft.venueName || '').trim(),
    venueAddress: (draft.venueAddress || '').trim(),
    eventDate: (draft.eventDate || '').trim(),
    status: PROGRAM_STATUSES.includes(draft.status) ? draft.status : 'Draft',
    notes: (draft.notes || '').trim()
  };
  const imageDataUrl = (draft.imageDataUrl || '').trim();
  if (imageDataUrl) payload.imageDataUrl = imageDataUrl;

  const whatsappGroupUrl = (draft.whatsappGroupUrl || '').trim();
  if (whatsappGroupUrl) payload.whatsappGroupUrl = whatsappGroupUrl;

  const materialsDriveUrl = (draft.materialsDriveUrl || '').trim();
  if (materialsDriveUrl) payload.materialsDriveUrl = materialsDriveUrl;

  // Payment fields are omitted entirely when payment is off, so a saved or
  // edited draft never leaves a stale QR or instructions on a public project.
  if (draft.paymentRequired) {
    payload.paymentRequired = true;
    const paymentQrDataUrl = (draft.paymentQrDataUrl || '').trim();
    if (paymentQrDataUrl) payload.paymentQrDataUrl = paymentQrDataUrl;
    const paymentInstructions = (draft.paymentInstructions || '').trim();
    if (paymentInstructions) payload.paymentInstructions = paymentInstructions;
  }

  return payload;
}

export function formatDate(iso) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatDay(iso) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}
