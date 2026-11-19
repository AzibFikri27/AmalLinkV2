import React from 'react';
import { Flag, ArrowRight, AlertCircle } from 'lucide-react';
import { listProjects, listVolunteers } from '../../data/firebaseRepository';
import useResource from '../../data/useResource';
import { formatDay, statusMeta } from '../../data/programModel';
import { EmptyBlock, ErrorBlock, LoadingBlock, StatusBadge } from '../../components/ui';

export default function DashboardView({ onOpenProjects }) {
  const {
    data: projects,
    error: projectsError,
    isLoading: projectsLoading,
    reload: reloadProjects
  } = useResource(listProjects, []);
  const {
    data: volunteers,
    error: volunteersError,
    isLoading: volunteersLoading,
    reload: reloadVolunteers
  } = useResource(() => listVolunteers(), []);

  const list = Array.isArray(projects) ? projects : [];
  const activeProjects = list.filter((project) => project.status === 'Active');
  const focus = activeProjects[0] || null;
  const volunteerList = Array.isArray(volunteers) ? volunteers : [];

  const isLoading = projectsLoading || volunteersLoading;
  const error = projectsError || volunteersError;

  if (isLoading) {
    return (
      <div className="px-5 space-y-4 lg:px-8 lg:py-8">
        <h2 className="font-display text-lg font-semibold text-gray-900 lg:hidden">Dashboard</h2>
        <LoadingBlock label="Loading the dashboard" rows={3} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="px-5 space-y-4 lg:px-8 lg:py-8">
        <h2 className="font-display text-lg font-semibold text-gray-900 lg:hidden">Dashboard</h2>
        <ErrorBlock
          title="The dashboard could not be loaded"
          message={error}
          onRetry={() => {
            reloadProjects();
            reloadVolunteers();
          }}
        />
      </div>
    );
  }

  if (list.length === 0) {
    return (
      <div className="px-5 space-y-4 lg:px-8 lg:py-8">
        <h2 className="font-display text-lg font-semibold text-gray-900 lg:hidden">Dashboard</h2>
        <EmptyBlock
          title="Nothing to look at yet"
          message="Create a project, build its registration form, and this dashboard will show you the work as it comes in."
          icon={<Flag className="w-6 h-6" aria-hidden="true" />}
          action={
            <button
              type="button"
              onClick={() => onOpenProjects(null)}
              className="px-4 py-2.5 min-h-[44px] rounded-lg bg-amal-burgundy hover:bg-amal-burgundyDark text-white text-xs font-semibold transition-colors"
            >
              Open projects
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div className="px-5 space-y-4 lg:px-8 lg:py-8 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)] lg:gap-6 lg:items-start lg:space-y-0">
      {/* The project that needs the PIC this week */}
      <section
        aria-label="Focus project"
        className="bg-white rounded-2xl border border-gray-200/90 p-4 sm:p-5 lg:col-span-2"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-gray-500 mb-1">
              Active project
            </p>
            {focus ? (
              <>
                <h2 className="font-display text-lg font-semibold text-gray-900 break-words">{focus.title}</h2>
                <p className="text-xs text-gray-600 mt-0.5 break-words">{focus.venueName}</p>
              </>
            ) : (
              <h2 className="font-display text-lg font-semibold text-gray-900">No active project</h2>
            )}
          </div>
          {focus ? <StatusBadge meta={statusMeta(focus.status)} /> : null}
        </div>

        {focus ? (
          <>
            <dl className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-x-4 gap-y-3 mt-4 text-xs text-gray-600">
              <div>
                <dt className="font-semibold text-gray-700">Registrations</dt>
                <dd className="text-gray-900 font-semibold">{focus.registrationCount}</dd>
              </div>
              {focus.eventDate ? (
                <div>
                  <dt className="font-semibold text-gray-700">Event date</dt>
                  <dd className="text-gray-900">{formatDay(focus.eventDate)}</dd>
                </div>
              ) : null}
              {activeProjects.length > 1 ? (
                <div>
                  <dt className="font-semibold text-gray-700">Active projects</dt>
                  <dd className="text-gray-900">{activeProjects.length}</dd>
                </div>
              ) : null}
            </dl>
          </>
        ) : (
          <p className="text-xs text-gray-600 mt-2">
            Mark a project Active to start collecting registrations for it.
          </p>
        )}

        <button
          type="button"
          onClick={() => onOpenProjects(focus ? focus.id : null)}
          className="mt-4 w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-lg bg-amal-burgundyLight hover:bg-[#F6E2E7] active:bg-[#F1D5DC] border border-amal-burgundy/20 text-amal-burgundy text-xs font-semibold transition-colors"
        >
          <span>{focus ? 'Open this project' : 'Open projects'}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </section>

      {/* Projects that need attention */}
      <section aria-labelledby="attention-heading" className="lg:col-start-1 lg:row-start-2 lg:row-span-2">
        <h3 id="attention-heading" className="font-display text-base font-semibold text-gray-900 mb-2.5">
          Needs attention
        </h3>
        <NeedsAttention projects={list} onOpenProjects={onOpenProjects} />
      </section>

      {/* Recent registrations */}
      <section aria-labelledby="recent-heading" className="lg:col-start-2 lg:row-start-2">
        <h3 id="recent-heading" className="font-display text-base font-semibold text-gray-900 mb-2">
          Volunteers who registered
        </h3>

        {volunteerList.length === 0 ? (
          <p className="text-xs text-gray-600 bg-white border border-gray-200 rounded-lg p-3.5">
            No one has registered yet. Share a project's form link to start collecting names.
          </p>
        ) : (
          <>
            <div className="bg-white border border-gray-200 rounded-lg p-3.5 flex justify-between items-center">
              <span className="text-sm font-semibold text-gray-900">Unique volunteers</span>
              <span className="text-sm font-bold text-gray-900">{volunteerList.length}</span>
            </div>
            <ul className="mt-2 space-y-1.5">
              {volunteerList.slice(0, 5).map((volunteer) => (
                <li
                  key={volunteer.email}
                  className="bg-white border border-gray-200 rounded-lg px-3.5 py-2.5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 break-words">
                      {volunteer.name || volunteer.email}
                    </p>
                    <p className="text-[11px] text-gray-600 break-all">{volunteer.email}</p>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-gray-700">
                    {volunteer.projectCount} project{volunteer.projectCount === 1 ? '' : 's'}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

function NeedsAttention({ projects, onOpenProjects }) {
  const items = [];

  for (const project of projects) {
    if (project.status === 'Cancelled' || project.status === 'Completed') continue;
    if (project.registrationCount === 0 && project.status === 'Active') {
      items.push({
        key: `${project.id}-registrations`,
        projectId: project.id,
        title: project.title,
        detail: 'Active but no registrations yet'
      });
    }
  }

  if (items.length === 0) {
    return (
      <p className="text-xs text-gray-600 bg-white border border-gray-200 rounded-lg p-3.5">
        Nothing is waiting on you.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.key}>
          <button
            type="button"
            onClick={() => onOpenProjects(item.projectId)}
            className="w-full text-left bg-white border border-gray-200 rounded-lg p-3.5 flex items-center gap-3 hover:border-gray-300 transition-colors"
          >
            <AlertCircle className="w-4 h-4 text-amal-burgundy shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-gray-900 break-words">{item.title}</span>
              <span className="block text-xs text-gray-600">{item.detail}</span>
            </span>
            <ArrowRight className="w-4 h-4 text-gray-400 shrink-0" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}
