import React, { useState } from 'react';
import { KeyRound, ShieldCheck, ShieldOff, ArrowLeft } from 'lucide-react';
import { listPics, updatePic, resetPicPassword } from '../../data/firebaseRepository';
import useResource from '../../data/useResource';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '../../components/ui';
import Dialog from '../../components/Dialog';

export default function PicsView({ session, onBack }) {
  const { data: pics, error, isLoading, reload } = useResource(listPics, []);
  const [passwordFor, setPasswordFor] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [actionNotice, setActionNotice] = useState(null);

  const rows = Array.isArray(pics) ? pics : [];

  async function handleToggleActive(pic) {
    setActionError(null);
    setActionNotice(null);
    try {
      await updatePic({ id: pic.id, active: !pic.active });
      reload();
    } catch (err) {
      setActionError(err && err.message ? err.message : 'The account could not be updated.');
    }
  }

  async function handleResetPassword(pic) {
    setActionError(null);
    setActionNotice(null);
    try {
      await resetPicPassword(pic.email);
      setPasswordFor(null);
      setActionNotice(`A reset link was emailed to ${pic.email}.`);
    } catch (err) {
      setActionError(err && err.message ? err.message : 'The reset email could not be sent.');
    }
  }

  return (
    <div className="px-5 space-y-4 lg:px-8 lg:py-8">
      <button
        type="button"
        onClick={onBack}
        className="lg:hidden w-full min-h-[44px] px-3 py-2.5 inline-flex items-center justify-start gap-2 rounded-lg text-sm font-semibold text-amal-burgundy hover:bg-amal-burgundyLight"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to console</span>
      </button>
      <h2 className="font-display text-lg font-semibold text-gray-900 lg:hidden">PIC accounts</h2>

      <p className="text-[11px] text-gray-600">
        New coordinators create an account from the sign-in screen, then appear here as inactive
        until you activate them. To remove someone permanently, delete their user in the Firebase
        Console and remove their record here.
      </p>

      {actionError ? (
        <p role="alert" className="rounded-xl border border-amal-burgundy/25 bg-amal-burgundyLight px-3 py-2 text-xs font-medium text-amal-burgundy">
          {actionError}
        </p>
      ) : null}

      {actionNotice ? (
        <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
          {actionNotice}
        </p>
      ) : null}

      {isLoading ? <LoadingBlock label="Loading PIC accounts" rows={2} /> : null}

      {!isLoading && error ? (
        <ErrorBlock title="PIC accounts could not be loaded" message={error} onRetry={reload} />
      ) : null}

      {!isLoading && !error && rows.length === 0 ? (
        <EmptyBlock title="No PIC accounts" message="Coordinator accounts appear here once they sign up." />
      ) : null}

      {!isLoading && !error && rows.length > 0 ? (
        <ul className="space-y-2.5">
          {rows.map((pic) => {
            const isSelf = pic.id === session.id;
            return (
              <li key={pic.id} className="bg-white rounded-2xl border border-gray-200 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold text-gray-900 break-words">
                      {pic.name}
                      {isSelf ? <span className="ml-2 text-[11px] font-semibold text-gray-600">You</span> : null}
                    </p>
                    <p className="text-xs text-gray-600 break-all mt-0.5">{pic.email}</p>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      pic.active
                        ? 'bg-amal-greenLight text-amal-green border border-amal-green/25'
                        : 'bg-gray-100 text-gray-700 border border-gray-300/70'
                    }`}
                  >
                    {pic.active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setActionError(null);
                      setActionNotice(null);
                      setPasswordFor(pic);
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 min-h-[44px] py-2 rounded-lg border border-gray-300 text-gray-800 text-xs font-semibold hover:bg-gray-100 transition-colors"
                  >
                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset password</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleActive(pic)}
                    disabled={isSelf}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 min-h-[44px] py-2 rounded-lg border border-gray-300 text-gray-800 text-xs font-semibold hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    {pic.active ? (
                      <ShieldOff className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{pic.active ? 'Deactivate' : 'Activate'}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      <Dialog
        isOpen={!!passwordFor}
        title="Reset password"
        description={passwordFor ? `Email a password reset link to ${passwordFor.name}.` : ''}
        onClose={() => setPasswordFor(null)}
        labelledBy="password-pic-title"
      >
        <p className="text-xs text-gray-700">
          The coordinator will receive an email with a link to set a new password. Their current
          password keeps working until they use the link.
        </p>
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 mt-5">
          <button
            type="button"
            onClick={() => setPasswordFor(null)}
            className="w-full sm:w-auto px-4 py-2.5 rounded-lg border border-gray-300 bg-white text-gray-800 text-sm font-medium hover:bg-gray-100 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handleResetPassword(passwordFor)}
            className="w-full sm:w-auto px-4 py-2.5 rounded-lg bg-amal-burgundy hover:bg-amal-burgundyDark active:bg-amal-burgundyDark text-white text-sm font-semibold transition-colors"
          >
            Send reset link
          </button>
        </div>
      </Dialog>
    </div>
  );
}
