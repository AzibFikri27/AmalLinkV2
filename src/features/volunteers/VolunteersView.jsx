import React, { useState } from 'react';
import { Search, Users, ArrowRight } from 'lucide-react';
import { listVolunteers, listProjects } from '../../data/firebaseRepository';
import useResource from '../../data/useResource';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '../../components/ui';

export default function VolunteersView({ onOpenProject }) {
  const [projectFilter, setProjectFilter] = useState('');
  const [search, setSearch] = useState('');

  const { data: volunteers, error, isLoading, reload } = useResource(
    () => listVolunteers(projectFilter || undefined),
    [projectFilter]
  );
  const { data: projects } = useResource(listProjects, []);

  const rows = Array.isArray(volunteers) ? volunteers : [];
  const projectList = Array.isArray(projects) ? projects : [];

  const query = search.trim().toLowerCase();
  const visible = query
    ? rows.filter(
        (volunteer) =>
          volunteer.name.toLowerCase().includes(query) ||
          volunteer.email.toLowerCase().includes(query)
      )
    : rows;

  return (
    <div className="px-5 space-y-4 lg:px-8 lg:py-8">
      <h2 className="font-display text-lg font-semibold text-gray-900 lg:hidden">Volunteers</h2>
      <p className="text-xs text-gray-600 -mt-2">
        One row per person. A volunteer who registers for two projects is still one row.
      </p>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1">
          <label htmlFor="volunteer-search" className="block text-sm font-semibold text-gray-800 mb-1.5">
            Search volunteers by name or email
          </label>
          <div className="relative">
            <Search
              className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="volunteer-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or email"
              className="w-full min-h-[44px] rounded-lg border border-gray-300 bg-white pl-9 pr-3 py-2.5 text-base text-gray-900 placeholder:text-gray-500 focus:outline-none focus-visible:outline-2 focus-visible:outline-amal-burgundy"
            />
          </div>
        </div>

        <div className="sm:w-64">
          <label htmlFor="volunteer-project-filter" className="block text-sm font-semibold text-gray-800 mb-1.5">
            Filter by project
          </label>
          <select
            id="volunteer-project-filter"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="w-full min-h-[44px] rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base text-gray-900 focus:outline-none focus-visible:outline-2 focus-visible:outline-amal-burgundy"
          >
            <option value="">All projects</option>
            {projectList.map((project) => (
              <option key={project.id} value={project.id}>
                {project.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? <LoadingBlock label="Loading volunteers" rows={3} /> : null}

      {!isLoading && error ? (
        <ErrorBlock title="Volunteers could not be loaded" message={error} onRetry={reload} />
      ) : null}

      {!isLoading && !error && visible.length === 0 ? (
        <EmptyBlock
          title={rows.length === 0 ? 'No volunteers yet' : 'No volunteer matches that search'}
          message={
            rows.length === 0
              ? 'Volunteers appear here once they submit the registration form for one of your projects.'
              : 'Try a different name or email, or clear the project filter.'
          }
          icon={<Users className="w-6 h-6" aria-hidden="true" />}
        />
      ) : null}

      {!isLoading && !error && visible.length > 0 ? (
        <ul className="space-y-2.5">
          {visible.map((volunteer) => (
            <li key={volunteer.email} className="bg-white rounded-2xl border border-gray-200 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-gray-900 break-words">{volunteer.name || 'No name given'}</p>
                  <p className="text-xs text-gray-600 break-all mt-0.5">{volunteer.email}</p>
                  {volunteer.phone ? (
                    <p className="text-xs text-gray-600 mt-0.5">{volunteer.phone}</p>
                  ) : null}
                  <p className="text-xs text-gray-700 mt-0.5 break-words">
                    <span className="font-semibold text-gray-600">IC number:</span> {volunteer.icNumber || 'Not given'}
                  </p>
                  <p className="text-xs text-gray-700 mt-0.5 break-words">
                    <span className="font-semibold text-gray-600">Guardian:</span> {volunteer.guardianName || 'Not given'}
                  </p>
                  <p className="text-xs text-gray-700 mt-0.5 break-words">
                    <span className="font-semibold text-gray-600">Guardian phone:</span> {volunteer.guardianPhone || 'Not given'}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] font-semibold text-gray-700 bg-gray-100 rounded-full px-2 py-0.5">
                  {volunteer.projectCount} project{volunteer.projectCount === 1 ? '' : 's'}
                </span>
              </div>

              <ul className="mt-2.5 flex flex-wrap gap-1.5">
                {volunteer.projects.map((project) => (
                  <li key={project.id}>
                    <button
                      type="button"
                      onClick={() => onOpenProject(project.id)}
                      className="inline-flex items-center gap-1 px-3 min-h-[44px] py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-800 hover:bg-gray-100 transition-colors"
                    >
                      <span className="break-words text-left">{project.title}</span>
                      <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

