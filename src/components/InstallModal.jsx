import React from 'react';
import { Download, Smartphone, Share2, PlusSquare } from 'lucide-react';
import Dialog from './Dialog';

export default function InstallModal({ isOpen, onClose, deferredPrompt, onPromptInstall }) {
  return (
    <Dialog
      isOpen={isOpen}
      title="Install AmalLink PWA"
      description="Access volunteer tasks faster with offline support directly on your mobile home screen."
      onClose={onClose}
      labelledBy="install-modal-title"
    >
      <div className="w-12 h-12 rounded-xl bg-amal-burgundy text-white flex items-center justify-center mb-3">
        <Download className="w-6 h-6" aria-hidden="true" />
      </div>

      {deferredPrompt ? (
        <div className="space-y-2">
          <button
            type="button"
            onClick={onPromptInstall}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-amal-burgundy hover:bg-amal-burgundyDark active:bg-amal-burgundyDark text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Install Directly
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-lg border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-100 active:bg-gray-200 transition-colors"
          >
            Maybe Later
          </button>
        </div>
      ) : (
        <div className="space-y-3 bg-white rounded-lg p-4 border border-gray-200 text-left text-sm">
          <div className="font-semibold text-gray-900 flex items-center gap-1.5 mb-1">
            <Smartphone className="w-4 h-4 text-amal-burgundy" aria-hidden="true" />
            Quick install instructions
          </div>
          <div className="flex items-start gap-2 text-gray-700">
            <Share2 className="w-4 h-4 text-gray-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span><strong>iOS Safari:</strong> Tap the Share button in Safari, then select "Add to Home Screen".</span>
          </div>
          <div className="flex items-start gap-2 text-gray-700">
            <PlusSquare className="w-4 h-4 text-gray-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span><strong>Android Chrome:</strong> Tap the menu (⋮) and select "Install app" or "Add to Home screen".</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] mt-2 py-2.5 px-4 rounded-lg bg-amal-green hover:bg-amal-greenDark active:bg-amal-greenDark text-white text-sm font-semibold transition-colors"
          >
            Got it
          </button>
        </div>
      )}
    </Dialog>
  );
}
