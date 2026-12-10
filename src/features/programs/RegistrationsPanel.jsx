import React, { useEffect, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import { listRegistrations, listQuestions } from '../../data/firebaseRepository';
import useResource from '../../data/useResource';
import { formatDay } from '../../data/programModel';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '../../components/ui';

export default function RegistrationsPanel({ project, onExportCsv, isExporting }) {
  const { data: registrations, error, isLoading, reload } = useResource(
    () => listRegistrations(project.id),
    [project.id]
  );
  const { data: questions } = useResource(() => listQuestions(project.id), [project.id]);
  const [expandedRows, setExpandedRows] = useState({});

  useEffect(() => {
    setExpandedRows({});
  }, [project.id]);

  const rows = Array.isArray(registrations) ? registrations : [];
  const customQuestions = (Array.isArray(questions) ? questions : []).map((question) => question.label);
  const formUrl = (import.meta.env.VITE_PUBLIC_SITE_URL || '').trim().replace(/\/$/, '');

  if (isLoading) {
    return <LoadingBlock label="Loading registrations" rows={3} />;
  }

  if (error) {
    return <ErrorBlock title="Registrations could not be loaded" message={error} onRetry={reload} />;
  }

  if (rows.length === 0) {
    return (
      <div className="space-y-3">
        <EmptyBlock
          title="No registrations yet"
          message={
            formUrl
              ? 'Share the public form link so volunteers can register. Every submission lands here.'
              : 'No one has registered yet. Once the volunteer site is live, share its form link so volunteers can register.'
          }
          icon={<Share2 className="w-6 h-6" aria-hidden="true" />}
        />
        {formUrl ? (
          <p className="text-[11px] text-gray-600 break-all">Public form link: {formUrl}/programs/{project.id}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-base font-semibold text-gray-900">
          Registrations <span className="font-semibold text-gray-600">({rows.length})</span>
        </h3>
        <button
          type="button"
          onClick={onExportCsv}
          disabled={isExporting}
          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg border border-amal-green/30 text-amal-green text-xs font-semibold hover:bg-amal-greenLight disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>{isExporting ? 'Preparing...' : 'Export CSV'}</span>
        </button>
      </div>

      {/* Desktop table */}
      <div className="hidden lg:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <caption className="sr-only">Registrations for {project.title}</caption>
          <thead>
            <tr className="border-b border-gray-300">
              <th scope="col" className="py-2 pr-3 text-[11px] font-bold text-gray-700">Name</th>
              <th scope="col" className="py-2 pr-3 text-[11px] font-bold text-gray-700">Email</th>
              <th scope="col" className="py-2 pr-3 text-[11px] font-bold text-gray-700">Phone</th>
              <th scope="col" className="py-2 pr-3 text-[11px] font-bold text-gray-700">IC number</th>
              <th scope="col" className="py-2 pr-3 text-[11px] font-bold text-gray-700">Guardian</th>
              <th scope="col" className="py-2 pr-3 text-[11px] font-bold text-gray-700">Guardian phone</th>
              <th scope="col" className="py-2 pr-3 text-[11px] font-bold text-gray-700">Registered</th>
              {customQuestions.map((label) => (
                <th key={label} scope="col" className="py-2 pr-3 text-[11px] font-bold text-gray-700">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-gray-100 align-top">
                <td className="py-2.5 pr-3 text-xs font-semibold text-gray-900">{row.volunteerName}</td>
                <td className="py-2.5 pr-3 text-xs text-gray-700 break-all">{row.volunteerEmail}</td>
                <td className="py-2.5 pr-3 text-xs text-gray-700">{row.phone || 'Not given'}</td>
                <td className="py-2.5 pr-3 text-xs text-gray-700 whitespace-nowrap">{row.icNumber || 'Not given'}</td>
                <td className="py-2.5 pr-3 text-xs text-gray-700">{row.guardianName || 'Not given'}</td>
                <td className="py-2.5 pr-3 text-xs text-gray-700 whitespace-nowrap">{row.guardianPhone || 'Not given'}</td>
                <td className="py-2.5 pr-3 text-xs text-gray-700 whitespace-nowrap">
                  {formatDay(row.registeredAt) || 'Unknown'}
                </td>
                {customQuestions.map((label) => (
                  <td key={label} className="py-2.5 pr-3 text-xs text-gray-700 max-w-[200px] break-words">
                    {row.answers[label] || 'Not given'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="lg:hidden space-y-2">
        {rows.map((row) => (
          <li key={row.id} className="border border-gray-200 rounded-lg p-3.5">
            <p className="text-sm font-bold text-gray-900 break-words">{row.volunteerName}</p>
            <p className="text-xs text-gray-700 break-all mt-0.5">{row.volunteerEmail}</p>
            <p className="text-xs text-gray-600 mt-0.5">{row.phone || 'No phone given'}</p>
            <p className="text-xs text-gray-700 mt-0.5">
              <span className="font-semibold text-gray-600">IC number:</span> {row.icNumber || 'Not given'}
            </p>
            <p className="text-xs text-gray-700 mt-0.5 break-words">
              <span className="font-semibold text-gray-600">Guardian:</span> {row.guardianName || 'Not given'}
            </p>
            <p className="text-xs text-gray-700 mt-0.5">
              <span className="font-semibold text-gray-600">Guardian phone:</span> {row.guardianPhone || 'Not given'}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">
              Registered {formatDay(row.registeredAt) || 'on an unknown date'}
            </p>
            {customQuestions.length > 0 ? (
              <>
                <button
                  type="button"
                  aria-expanded={Boolean(expandedRows[row.id])}
                  aria-controls={`registration-details-${row.id}`}
                  onClick={() =>
                    setExpandedRows((current) => ({ ...current, [row.id]: !current[row.id] }))
                  }
                  className="w-full min-h-[44px] mt-2 px-3 py-2.5 rounded-lg border border-gray-300 text-gray-800 text-xs font-semibold hover:bg-gray-100 active:bg-gray-200 transition-colors"
                >
                  {expandedRows[row.id] ? 'Hide details' : 'View details'}
                </button>
                {expandedRows[row.id] ? (
                  <dl id={`registration-details-${row.id}`} className="mt-2.5 pt-2.5 border-t border-gray-200/90 space-y-2">
                    {customQuestions.map((label) => (
                      <div key={label}>
                        <dt className="text-xs font-semibold text-gray-600 break-words">{label}</dt>
                        <dd className="text-sm text-gray-900 break-words mt-0.5">
                          {row.answers[label] || 'Not given'}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
