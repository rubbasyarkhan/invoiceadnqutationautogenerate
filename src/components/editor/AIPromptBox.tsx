"use client";

import React, { useState, useEffect, useRef } from "react";
import { Sparkles, Loader2, ArrowRight } from "lucide-react";
import { VoiceRecorder } from "./VoiceRecorder";

interface AIPromptBoxProps {
  onGenerate: (prompt: string) => Promise<void>;
  isGenerating: boolean;
  autoFocusTrigger?: number;
}

const EXAMPLE_PROMPTS = [
  {
    title: "Sample Order",
    text: "Make complete set for Horizon Traders: 5 Office Desks at 24,000 each, 5 Ergonomic Chairs at 12,500 each, 18% sales tax",
  },
  {
    title: "Update Price",
    text: "Change amount of first item to 28,000",
  },
  {
    title: "Add 5% Discount",
    text: "Set sales tax to 18% and give 5% discount",
  },
];

export const AIPromptBox: React.FC<AIPromptBoxProps> = ({
  onGenerate,
  isGenerating,
  autoFocusTrigger = 0,
}) => {
  const [promptText, setPromptText] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (autoFocusTrigger > 0 && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [autoFocusTrigger]);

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
    <div className="rounded-2xl bg-[#ECF9F4] border border-[#BFE7D9] p-4 space-y-3 shadow-[0_2px_12px_-4px_rgba(13,110,102,0.08)]">
      {/* Header + Voice Button */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#0D6E66] text-white flex items-center justify-center shrink-0 shadow-xs">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-outfit text-sm font-bold text-[#073B3A] leading-tight">
              Create or Edit with AI
            </h2>
            <p className="text-[11.5px] text-[#3F6963] mt-0.5">
              Type or speak in plain words — AI updates all 3 documents.
            </p>
          </div>
        </div>

        <VoiceRecorder
          onTranscript={handleVoiceTranscript}
          isProcessing={isGenerating}
        />
      </div>

      {/* Main Prompt Input */}
      <textarea
        ref={textareaRef}
        id="ai-prompt-textarea"
        value={promptText}
        onChange={(e) => setPromptText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            handleSubmit();
          }
        }}
        placeholder='e.g. "Quotation for Sunrise Traders: 4 Office Desks at 24,000 each and 4 Chairs at 11,000, add 18% tax"'
        rows={2}
        disabled={isGenerating}
        className="w-full bg-white rounded-xl px-3.5 py-2.5 text-[13px] text-slate-900 placeholder-slate-400 resize-none border border-[#C5EBE0] focus:outline-none focus:border-[#0D6E66] focus:ring-2 focus:ring-[#0D6E66]/10 leading-relaxed"
      />

      {/* Footer: Quick Examples + Primary Generate CTA */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-[#3F6963] mr-0.5">
            Try:
          </span>
          {EXAMPLE_PROMPTS.map((ex, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleApplyExample(ex.text)}
              disabled={isGenerating}
              className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#0D6E66] text-[#073B3A] hover:text-white border border-[#C5EBE0] text-[11px] font-semibold transition disabled:opacity-50"
              title={ex.text}
            >
              {ex.title}
            </button>
          ))}
        </div>

        <button
          type="button"
          id="ai-apply-btn"
          onClick={() => handleSubmit()}
          disabled={!promptText.trim() || isGenerating}
          className="px-4 py-2 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold text-xs shadow-xs inline-flex items-center gap-1.5 transition disabled:opacity-50 disabled:cursor-not-allowed ml-auto"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Updating...</span>
            </>
          ) : (
            <>
              <span>Apply with AI</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
