import React from 'react';
import { Pencil, Trash2, Download, MessageCircle, FolderOpen } from 'lucide-react';
import { formatDate, formatDay } from '../../data/programModel';

const EXTERNAL_URL = /^https:\/\/[^\s]+\.[^\s]+$/i;

export default function OverviewPanel({
  project,
  onEdit,
  onDelete,
  onExportCsv,
  isExporting,
  exportError
}) {
  return (
    <div className="space-y-4">
      {project.imageDataUrl ? (
        <img
          src={project.imageDataUrl}
          alt={`Cover image for ${project.title}`}
          width={640}
          height={360}
          className="w-full rounded-xl object-cover border border-gray-200"
        />
      ) : null}

      <dl className="space-y-3 text-sm">
        <div>
          <dt className="text-xs font-semibold text-gray-600">Venue</dt>
          <dd className="text-gray-900 min-w-0 break-words mt-0.5">{project.venueName}</dd>
        </div>

        {project.venueAddress ? (
          <div>
            <dt className="text-xs font-semibold text-gray-600">Address</dt>
            <dd className="text-gray-900 min-w-0 break-words mt-0.5">{project.venueAddress}</dd>
          </div>
        ) : null}

        <div>
          <dt className="text-xs font-semibold text-gray-600">Event date</dt>
          <dd className="text-gray-900 mt-0.5">{formatDay(project.eventDate) || 'Not set'}</dd>
        </div>

        <div>
          <dt className="text-xs font-semibold text-gray-600">Created</dt>
          <dd className="text-gray-900 mt-0.5">{formatDate(project.createdAt) || 'Unknown'}</dd>
        </div>

        {project.notes ? (
          <div>
            <dt className="text-xs font-semibold text-gray-600">Notes</dt>
            <dd className="text-gray-900 whitespace-pre-line min-w-0 break-words mt-0.5">{project.notes}</dd>
          </div>
        ) : null}
      </dl>

      {project.whatsappGroupUrl ? (
        <section aria-labelledby="overview-whatsapp-heading" className="space-y-3 pt-4 border-t border-gray-200/90">
          <h2 id="overview-whatsapp-heading" className="text-sm font-semibold text-gray-900">WhatsApp group</h2>
          {EXTERNAL_URL.test(project.whatsappGroupUrl) ? (
            <a
              href={project.whatsappGroupUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-amal-green text-white text-sm font-semibold hover:bg-amal-greenDark active:bg-amal-greenDark transition-colors"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span>Open group invite</span>
            </a>
          ) : (
            <p className="text-sm text-gray-900 min-w-0 break-all">{project.whatsappGroupUrl}</p>
          )}
          <p className="text-xs text-gray-600">
            Shown to volunteers on the volunteer site once they register.
          </p>
        </section>
      ) : null}

      {project.materialsDriveUrl ? (
        <section aria-labelledby="overview-drive-heading" className="space-y-3 pt-4 border-t border-gray-200/90">
          <h2 id="overview-drive-heading" className="text-sm font-semibold text-gray-900">Google Drive</h2>
          {EXTERNAL_URL.test(project.materialsDriveUrl) ? (
            <a
              href={project.materialsDriveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-amal-green text-white text-sm font-semibold hover:bg-amal-greenDark active:bg-amal-greenDark transition-colors"
            >
              <FolderOpen className="w-4 h-4" aria-hidden="true" />
              <span>Open Drive folder</span>
            </a>
          ) : (
            <p className="text-sm text-gray-900 min-w-0 break-all">{project.materialsDriveUrl}</p>
          )}
          <p className="text-xs text-gray-600">
            {project.status === 'Completed'
              ? 'Volunteers see this folder on the volunteer site.'
              : 'Volunteers see this folder on the volunteer site once the project is Completed.'}
          </p>
        </section>
      ) : null}

      {project.paymentRequired ? (
        <section aria-labelledby="overview-payment-heading" className="space-y-3 pt-4 border-t border-gray-200/90">
          <h2 id="overview-payment-heading" className="text-sm font-semibold text-gray-900">Payment required to register</h2>
          {project.paymentQrDataUrl ? (
            <img
              src={project.paymentQrDataUrl}
              alt={`Payment QR code for ${project.title}`}
              width={192}
              height={192}
              className="w-48 h-48 rounded-lg object-contain border border-gray-200 bg-white"
            />
          ) : null}
          {project.paymentInstructions ? (
            <p className="text-sm text-gray-900 whitespace-pre-line min-w-0 break-words">
              {project.paymentInstructions}
            </p>
          ) : null}
          <p className="text-xs text-gray-600">
            This QR code and these instructions appear on the public registration form. No payment is collected or confirmed there.
          </p>
        </section>
      ) : null}

      <div className="space-y-2 pt-4 border-t border-gray-200/90">
        <button
          type="button"
          onClick={onEdit}
          className="w-full py-2.5 px-4 min-h-[44px] rounded-lg bg-amal-green hover:bg-amal-greenDark active:bg-amal-greenDark text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <Pencil className="w-4 h-4" aria-hidden="true" />
          <span>Edit project</span>
        </button>
        <button
          type="button"
          onClick={onExportCsv}
          disabled={isExporting}
          className="w-full py-2.5 px-4 min-h-[44px] rounded-lg border border-amal-green/30 bg-transparent hover:bg-amal-greenLight text-amal-green text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>{isExporting ? 'Preparing CSV...' : 'Export registrations as CSV'}</span>
        </button>
        {exportError ? (
          <p role="alert" className="mt-2 text-xs font-medium text-[#9F1239]">
            {exportError}
          </p>
        ) : null}
      </div>

      <div className="pt-4 border-t border-gray-200/90">
        <button
          type="button"
          onClick={onDelete}
          className="w-full py-2.5 px-4 min-h-[44px] rounded-lg border border-amal-burgundy/30 bg-transparent hover:bg-amal-burgundyLight active:bg-[#F6E2E7] text-amal-burgundy text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
          <span>Delete project</span>
        </button>
      </div>
    </div>
  );
}
