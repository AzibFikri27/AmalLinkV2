import React from 'react';
import { Flag, AlertCircle, ArrowRight } from 'lucide-react';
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
  const volunteerList = Array.isArray(volunteers) ? volunteers : [];
  const isLoading = projectsLoading || volunteersLoading;
  const error = projectsError || volunteersError;

  if (isLoading) {
    return (
      <div className="px-5 space-y-4 lg:px-8 lg:py-8">
        <LoadingBlock label="Loading the dashboard" rows={4} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="px-5 space-y-4 lg:px-8 lg:py-8">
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

  const attentionProjects = list.filter(
    (project) => project.status === 'Active' && project.registrationCount === 0
  );

  return (
    <div className="px-5 space-y-7 lg:px-8 lg:py-8 lg:space-y-8">
      <section aria-labelledby="attention-heading">
        <SectionHeading id="attention-heading">What needs you today</SectionHeading>
        {attentionProjects.length === 0 ? (
          <p className="text-sm text-gray-700">Nothing is waiting on you.</p>
        ) : (
          <ul className="space-y-2">
            {attentionProjects.map((project) => (
              <li key={project.id}>
                <button
                  type="button"
                  onClick={() => onOpenProjects(project.id)}
                  className="w-full min-h-[44px] text-left bg-white border border-gray-200 rounded-2xl p-4 flex items-center gap-3 hover:border-amal-burgundy/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amal-burgundy transition-colors"
                >
                  <AlertCircle className="w-5 h-5 text-amal-burgundy shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-base font-semibold text-amal-burgundy break-words">{project.title}</span>
                    <span className="block text-xs text-gray-700 mt-0.5 break-words">
                      {project.venueName} · Active but no registrations yet
                    </span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-amal-burgundy shrink-0" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="projects-heading">
        <SectionHeading id="projects-heading">Your projects</SectionHeading>
        <ul className="divide-y divide-gray-200 border-y border-gray-200">
          {list.map((project) => (
            <li key={project.id}>
              <button
                type="button"
                onClick={() => onOpenProjects(project.id)}
                className="w-full min-h-[44px] py-3 text-left flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amal-burgundy transition-colors"
              >
                <span className="min-w-0">
                  <span className="block font-semibold text-gray-900 break-words">{project.title}</span>
                  <span className="block text-xs text-gray-700 mt-1">
                    {project.registrationCount} registration{project.registrationCount === 1 ? '' : 's'} · {project.taskCount} task{project.taskCount === 1 ? '' : 's'}
                    {project.eventDate ? ` · ${formatDay(project.eventDate)}` : ''}
                  </span>
                </span>
                <StatusBadge meta={statusMeta(project.status)} />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="volunteers-heading">
        <SectionHeading id="volunteers-heading">Volunteers</SectionHeading>
        {volunteerList.length === 0 ? (
          <p className="text-xs text-gray-700 bg-white border border-gray-200 rounded-2xl p-4">
            No one has registered yet. Share a project's form link to start collecting names.
          </p>
        ) : (
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <div className="flex items-baseline justify-between gap-3 pb-3 border-b border-gray-200">
              <span className="text-sm font-semibold text-gray-900">Unique volunteers</span>
              <span className="font-display text-xl font-semibold text-gray-900">{volunteerList.length}</span>
            </div>
            <ul className="divide-y divide-gray-100">
              {volunteerList.slice(0, 5).map((volunteer) => (
                <li key={volunteer.email} className="py-3 flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-gray-900 break-words">
                      {volunteer.name || volunteer.email}
                    </span>
                    <span className="block text-xs text-gray-700 break-all">{volunteer.email}</span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-gray-700">
                    {volunteer.projectCount} project{volunteer.projectCount === 1 ? '' : 's'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}

function SectionHeading({ id, children }) {
  return (
    <h2 id={id} className="font-display text-lg font-semibold text-gray-900 border-t-2 border-amal-green pt-3 mb-3">
      {children}
    </h2>
  );
}
