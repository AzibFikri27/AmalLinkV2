import React, { useState, useEffect } from 'react';
import { Plus, MapPin, ArrowLeft } from 'lucide-react';
import {
  listProjects,
  saveProject,
  deleteProject,
  exportRegistrationsCsv
} from '../../data/firebaseRepository';
import useResource from '../../data/useResource';
import { formatDay, statusMeta } from '../../data/programModel';
import { EmptyBlock, ErrorBlock, LoadingBlock, StatusBadge } from '../../components/ui';
import ProgramFormDialog from './ProgramFormDialog';
import ConfirmDeleteDialog from './ConfirmDeleteDialog';
import OverviewPanel from './OverviewPanel';
import TasksPanel from './TasksPanel';
import FormBuilderPanel from './FormBuilderPanel';
import RegistrationsPanel from './RegistrationsPanel';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'form', label: 'Form' },
  { id: 'registrations', label: 'Registrations' }
];

export default function ProjectsView({ selectedProjectId, onSelectProject }) {
  const { data: projects, error, isLoading, reload } = useResource(listProjects, []);
  const [activeTab, setActiveTab] = useState('overview');
  const [tabVisit, setTabVisit] = useState(0);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [deletingProject, setDeletingProject] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [exportError, setExportError] = useState(null);
  const [isExporting, setIsExporting] = useState(false);

  const list = Array.isArray(projects) ? projects : [];
  const selected = list.find((p) => p.id === selectedProjectId) || null;
  const isDetail = Boolean(selectedProjectId);

  useEffect(() => {
    if (!selectedProjectId) return;
    setActiveTab('overview');
    setTabVisit(0);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [selectedProjectId]);

  function openCreate() {
    setEditingProject(null);
    setActionError(null);
    setIsFormOpen(true);
  }

  async function handleSave(payload) {
    setActionError(null);
    try {
      const { program } = await saveProject(
        editingProject ? { ...payload, id: editingProject.id } : payload
      );
      setIsFormOpen(false);
      setEditingProject(null);
      onSelectProject(program.id);
      reload();
    } catch (err) {
      setActionError(err && err.message ? err.message : 'The program could not be saved.');
    }
  }

  async function handleDelete() {
    if (!deletingProject) return;
    const id = deletingProject.id;
    setActionError(null);
    try {
      await deleteProject(id);
      setDeletingProject(null);
      if (selectedProjectId === id) {
        onSelectProject(null);
      }
      reload();
    } catch (err) {
      setActionError(err && err.message ? err.message : 'The program could not be deleted.');
    }
  }

  async function handleExportCsv() {
    if (!selected) return;
    setExportError(null);
    setIsExporting(true);
    try {
      const { filename, csv } = await exportRegistrationsCsv(selected.id);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(err && err.message ? err.message : 'The CSV could not be created.');
    } finally {
      setIsExporting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="px-5 space-y-4 lg:px-8 lg:py-8">
        <LoadingBlock label="Loading projects" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="px-5 space-y-4 lg:px-8 lg:py-8">
        <ErrorBlock title="Projects could not be loaded" message={error} onRetry={reload} />
      </div>
    );
  }

  const actionErrorAlert = actionError ? (
    <p role="alert" className="rounded-lg border border-amal-burgundy/25 bg-amal-burgundyLight px-3 py-2 text-xs font-medium text-amal-burgundy">
      {actionError}
    </p>
  ) : null;

  return (
    <div className="px-5 py-4 space-y-4 lg:px-8 lg:py-8">
      {isDetail ? (
        <section aria-label="Project detail" className="space-y-4">
          <button
            type="button"
            onClick={() => onSelectProject(null)}
            className="-ml-2 min-h-[44px] px-2 py-2 inline-flex items-center gap-2 text-sm font-semibold text-amal-burgundy rounded-lg hover:bg-amal-burgundyLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amal-burgundy transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to projects</span>
          </button>

          {actionErrorAlert}

          {selected ? (
            <div className="bg-white rounded-2xl border border-gray-200">
              <div className="p-4 border-b border-gray-200/90">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-display text-xl font-semibold text-gray-900 leading-snug min-w-0 break-words">{selected.title}</h2>
                  <StatusBadge meta={statusMeta(selected.status)} />
                </div>
                <p className="text-sm text-gray-700 mt-1 flex items-center gap-1.5 min-w-0">
                  <MapPin className="w-4 h-4 text-gray-500 shrink-0" aria-hidden="true" />
                  <span className="break-words">{selected.venueName}</span>
                </p>
              </div>

              <div role="tablist" aria-label="Project sections" className="grid grid-cols-2 border-b border-gray-200/90 sm:flex sm:overflow-x-auto">
                {TABS.map((tab, index) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      tabIndex={isActive ? 0 : -1}
                      onKeyDown={(event) => {
                        let nextIndex = null;
                        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % TABS.length;
                        if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + TABS.length) % TABS.length;
                        if (event.key === 'Home') nextIndex = 0;
                        if (event.key === 'End') nextIndex = TABS.length - 1;
                        if (nextIndex !== null) {
                          event.preventDefault();
                          const next = event.currentTarget.parentElement.children[nextIndex];
                          next.focus();
                          next.click();
                        }
                      }}
                      onClick={() => {
                        setActiveTab(tab.id);
                        setTabVisit((visit) => visit + 1);
                      }}
                      className={`px-2 py-2.5 min-h-[44px] text-xs font-semibold sm:whitespace-nowrap border-b-2 transition-colors ${
                        isActive
                          ? 'border-amal-burgundy text-amal-burgundy'
                          : 'border-transparent text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="p-4">
                {activeTab === 'overview' ? (
                  <OverviewPanel
                    key={`overview-${tabVisit}`}
                    project={selected}
                    onEdit={() => {
                      setEditingProject(selected);
                      setActionError(null);
                      setIsFormOpen(true);
                    }}
                    onDelete={() => {
                      setDeletingProject(selected);
                      setActionError(null);
                    }}
                    onExportCsv={handleExportCsv}
                    isExporting={isExporting}
                    exportError={exportError}
                  />
                ) : null}
                {activeTab === 'tasks' ? <TasksPanel key={`tasks-${tabVisit}`} project={selected} /> : null}
                {activeTab === 'form' ? (
                  <FormBuilderPanel key={`form-${tabVisit}`} project={selected} />
                ) : null}
                {activeTab === 'registrations' ? (
                  <RegistrationsPanel
                    key={`registrations-${tabVisit}`}
                    project={selected}
                    onExportCsv={handleExportCsv}
                    isExporting={isExporting}
                  />
                ) : null}
              </div>
            </div>
          ) : (
            <EmptyBlock
              title="This project is no longer available"
              message="It was deleted or you no longer have access to it."
              action={
                <button
                  type="button"
                  onClick={() => onSelectProject(null)}
                  className="px-4 py-2.5 min-h-[44px] rounded-lg bg-amal-burgundy hover:bg-amal-burgundyDark text-white text-xs font-semibold transition-colors"
                >
                  Back to projects
                </button>
              }
            />
          )}
        </section>
      ) : (
        <section aria-label="Projects" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold text-gray-900 border-t-2 border-amal-green pt-3 flex-1">
              Projects
            </h2>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-lg bg-amal-burgundy hover:bg-amal-burgundyDark text-white text-sm font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>New project</span>
            </button>
          </div>

          {actionErrorAlert}

          {list.length === 0 ? (
            <EmptyBlock
              title="No projects yet"
              message="A project holds the venue, tasks and registration form for one round of volunteer work."
              icon={<Plus className="w-6 h-6" aria-hidden="true" />}
              action={
                <button
                  type="button"
                  onClick={openCreate}
                  className="px-4 py-2.5 min-h-[44px] rounded-lg bg-amal-burgundy hover:bg-amal-burgundyDark text-white text-xs font-semibold transition-colors"
                >
                  Create your first project
                </button>
              }
            />
          ) : (
            <ul
              className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-4"
              aria-label="Project list"
            >
              {list.map((project) => (
                <li key={project.id} className="min-w-0">
                  <ProjectCard project={project} onOpen={() => onSelectProject(project.id)} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <ProgramFormDialog
        isOpen={isFormOpen}
        mode={editingProject ? 'edit' : 'create'}
        program={editingProject}
        onClose={() => {
          setIsFormOpen(false);
          setEditingProject(null);
        }}
        onSubmit={handleSave}
      />

      <ConfirmDeleteDialog
        isOpen={!!deletingProject}
        program={deletingProject}
        registrationCount={deletingProject ? deletingProject.registrationCount : 0}
        taskCount={deletingProject ? deletingProject.taskCount : 0}
        onClose={() => setDeletingProject(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}

function ProjectCard({ project, onOpen }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full h-full min-h-[44px] text-left bg-white rounded-2xl border border-gray-200 p-4 flex flex-col gap-2 hover:border-amal-burgundy/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amal-burgundy transition-colors"
    >
      <span className="font-display text-base font-semibold text-gray-900 break-words">{project.title}</span>
      <span className="text-xs text-gray-700 flex items-start gap-1.5 min-w-0">
        <MapPin className="w-3.5 h-3.5 text-gray-500 shrink-0 mt-0.5" aria-hidden="true" />
        <span className="break-words">{project.venueName}</span>
      </span>
      <span className="flex items-center justify-between gap-3">
        <StatusBadge meta={statusMeta(project.status)} />
        {project.eventDate ? (
          <span className="text-xs text-gray-700">{formatDay(project.eventDate)}</span>
        ) : null}
      </span>
      <span className="text-xs text-gray-700">
        {project.registrationCount} registration{project.registrationCount === 1 ? '' : 's'} · {project.taskCount} task{project.taskCount === 1 ? '' : 's'}
      </span>
    </button>
  );
}
