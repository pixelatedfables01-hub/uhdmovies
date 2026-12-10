'use client';

import React from 'react';
import { Flag } from 'lucide-react';

interface ReportModalProps {
  isOpen: boolean;
  reportReason: string;
  setReportReason: (reason: string) => void;
  isSubmitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

const REPORT_REASONS = [
  "Broken video/audio",
  "Inappropriate content",
  "Spam or misleading",
  "Copyright violation",
  "Other",
];

export default function ReportModal({
  isOpen,
  reportReason,
  setReportReason,
  isSubmitting,
  onSubmit,
  onClose,
}: ReportModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#111111] border border-[#2a2a2a] rounded-xl w-full max-w-md p-6 flex flex-col gap-6 animate-in zoom-in-95">
        <h3 className="text-xl font-bold text-white flex items-center gap-2">
          <Flag className="w-5 h-5 text-green-500" />
          Report Content
        </h3>
        <p className="text-sm text-gray-400">
          Please let us know why you are reporting this content.
        </p>

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            {REPORT_REASONS.map((reason) => (
              <label
                key={reason}
                className="flex items-center gap-3 p-3 rounded-lg border border-[#2a2a2a] cursor-pointer hover:bg-[#1a1a1a] transition-colors"
              >
                <input
                  type="radio"
                  name="reportReason"
                  value={reason}
                  checked={reportReason === reason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="accent-green-600"
                />
                <span className="text-white text-sm">{reason}</span>
              </label>
            ))}
          </div>

          <div className="flex gap-3 justify-end mt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded font-medium text-gray-400 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!reportReason || isSubmitting}
              className="bg-green-700 hover:bg-green-600 disabled:opacity-50 text-white px-6 py-2 rounded font-medium transition-colors"
            >
              {isSubmitting ? "Submitting..." : "Submit Report"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
