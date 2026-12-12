"use client";

import React, { useState, useEffect, useRef } from "react";
import { Sparkles, Loader2, ArrowRight } from "lucide-react";
import { VoiceRecorder } from "./VoiceRecorder";

interface AIPromptBoxProps {
  onGenerate: (prompt: string) => Promise<void>;
  isGenerating: boolean;
  autoFocusTrigger?: number;
}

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

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e && typeof e.preventDefault === "function") {
      e.preventDefault();
    }
    if (!promptText.trim() || isGenerating) return;
    try {
      await onGenerate(promptText);
      setPromptText("");
    } catch (err) {
      console.warn("AI submit caught:", err);
    }
  };

  return (
    <div className="rounded-2xl bg-[#ECF9F4] border border-[#C5EBE0] p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#0D6E66] shrink-0" />
          <span className="font-outfit text-xs font-bold text-[#073B3A]">
            Speak or Type to Fill Automatically
          </span>
        </div>

        <VoiceRecorder
          onTranscript={(text) => setPromptText(text)}
          isProcessing={isGenerating}
        />
      </div>

      <div className="flex items-end gap-2">
        <textarea
          ref={textareaRef}
          id="ai-prompt-textarea"
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit();
            }
          }}
          placeholder='e.g. "Hanif Textile: 2 Motors at 18,500 and 4 Coils at 4,200"'
          rows={2}
          disabled={isGenerating}
          className="flex-1 bg-white rounded-xl px-3 py-2 text-base sm:text-xs text-slate-900 placeholder-slate-400 resize-none border border-[#C5EBE0] focus:outline-none focus:border-[#0D6E66]"
        />

        <button
          type="button"
          id="ai-apply-btn"
          onClick={() => handleSubmit()}
          disabled={!promptText.trim() || isGenerating}
          className="px-3.5 py-2.5 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold text-xs inline-flex items-center gap-1 transition disabled:opacity-45 shrink-0"
        >
          {isGenerating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <>
              <span>Fill</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
