"use client";

import React, { useState } from "react";
import { Sparkles, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import { VoiceRecorder } from "./VoiceRecorder";

interface AIPromptBoxProps {
  onGenerate: (prompt: string) => Promise<void>;
  isGenerating: boolean;
  companyName: string;
}

const EXAMPLE_PROMPTS = [
  {
    title: "Generate Complete Set",
    text: "Make complete set for Millat Engineering: 4 Hydraulic Cylinders at 45,000 each, 2 Solenoid Valves at 28,500 each, 18% sales tax",
  },
  {
    title: "Align Serial #",
    text: "Set serial number to 2026-0025 and vehicle number to LEA-9980",
  },
  {
    title: "Update Item Price",
    text: "Change amount of first item to 60,000",
  },
  {
    title: "Add 18% GST & 5% Disc",
    text: "Set sales tax to 18% and give 5% discount",
  },
];

export const AIPromptBox: React.FC<AIPromptBoxProps> = ({
  onGenerate,
  isGenerating,
}) => {
  const [promptText, setPromptText] = useState("");
  const [showExamples, setShowExamples] = useState(false);

  const handleVoiceTranscript = (text: string) => {
    setPromptText(text);
  };

  const handleApplyExample = async (text: string) => {
    setPromptText(text);
    try {
      await onGenerate(text);
    } catch (e) {
      console.warn("Apply example caught:", e);
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e && typeof e.preventDefault === "function") {
      e.preventDefault();
    }
    if (!promptText.trim() || isGenerating) return;
    try {
      await onGenerate(promptText);
    } catch (e) {
      console.warn("Submit caught:", e);
    }
  };

  return (
    <div className="rounded-2xl bg-[#EAF8F3] border border-[#C5EBE0] p-3.5 space-y-2.5">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-[#109E78] text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-[#073B3A] truncate">
            AI Assistant — Update All 3 Documents
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowExamples((prev) => !prev)}
          className="text-[11px] font-semibold text-[#0D6E66] hover:text-[#073B3A] inline-flex items-center gap-1 shrink-0"
        >
          <span>Quick Commands</span>
          {showExamples ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Input + Voice + Generate Row */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <textarea
          id="ai-prompt-textarea"
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit();
            }
          }}
          placeholder="e.g. Add 3 pressure gauges at 4,500 or set vehicle to LEA-9980..."
          rows={1}
          disabled={isGenerating}
          className="flex-1 min-h-[38px] bg-white rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 resize-none border border-[#C5EBE0] focus:outline-none focus:border-[#0D6E66]"
        />

        <div className="flex items-center gap-1.5 shrink-0">
          <VoiceRecorder
            onTranscript={handleVoiceTranscript}
            isProcessing={isGenerating}
          />

          <button
            type="button"
            id="ai-apply-btn"
            onClick={() => handleSubmit()}
            disabled={!promptText.trim() || isGenerating}
            className="h-9 px-4 rounded-xl bg-[#109E78] hover:bg-[#0D6E66] text-white font-semibold text-xs shadow-sm inline-flex items-center gap-1.5 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Applying...</span>
              </>
            ) : (
              <span>Generate</span>
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Quick 1-Click Commands */}
      {showExamples && (
        <div className="pt-1 flex flex-wrap gap-1.5">
          {EXAMPLE_PROMPTS.map((ex, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleApplyExample(ex.text)}
              className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#0D6E66] text-[#073B3A] hover:text-white border border-[#C5EBE0] text-[11px] font-semibold transition"
              title={ex.text}
            >
              {ex.title}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
