"use client";

import React, { useState, useEffect, useRef } from "react";
import { Sparkles, Loader2, ArrowRight, Volume2, AlertCircle } from "lucide-react";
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
  const [voiceStatus, setVoiceStatus] = useState<{
    isListening: boolean;
    message?: string;
    isError?: boolean;
  }>({ isListening: false });
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (autoFocusTrigger > 0 && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [autoFocusTrigger]);

  const runPrompt = async (textToRun: string) => {
    const clean = textToRun.trim();
    if (!clean || isGenerating) return;
    try {
      await onGenerate(clean);
      setPromptText("");
    } catch (err) {
      console.warn("AI submit caught:", err);
    }
  };

  return (
    <div className="rounded-2xl bg-[#ECF9F4] border border-[#C5EBE0] p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-[#0D6E66] shrink-0" />
          <span className="font-outfit text-xs font-bold text-[#073B3A] truncate">
            Speak or Type to Fill Form
          </span>
        </div>

        <VoiceRecorder
          onTranscript={(text) => setPromptText(text)}
          onSpeechComplete={(finalText) => {
            setPromptText(finalText);
            runPrompt(finalText);
          }}
          onStatusChange={(st) => {
            setVoiceStatus(st);
            if (st.isError && textareaRef.current) {
              textareaRef.current.focus();
            }
          }}
          isProcessing={isGenerating}
        />
      </div>

      {/* Live Voice Status / Guidance Banner */}
      {voiceStatus.message && (
        <div
          className={`px-3 py-2 rounded-xl border text-xs font-medium flex items-start gap-2 ${
            voiceStatus.isError
              ? "bg-amber-50 border-amber-200 text-amber-900"
              : "bg-white border-[#99DEC9] text-[#073B3A]"
          }`}
        >
          {voiceStatus.isError ? (
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          ) : (
            <Volume2 className="w-4 h-4 text-[#109E78] shrink-0 mt-0.5 animate-pulse" />
          )}
          <span className="leading-snug">{voiceStatus.message}</span>
        </div>
      )}

      <div className="flex items-end gap-2">
        <textarea
          ref={textareaRef}
          id="ai-prompt-textarea"
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              runPrompt(promptText);
            }
          }}
          placeholder='Say or type: "Hanif Textile, 2 Motors 18500, 4 Coils 4200"'
          rows={2}
          disabled={isGenerating}
          className="flex-1 bg-white rounded-xl px-3 py-2 text-base sm:text-xs text-slate-900 placeholder-slate-400 resize-none border border-[#C5EBE0] focus:outline-none focus:border-[#0D6E66]"
        />

        <button
          type="button"
          id="ai-apply-btn"
          onClick={() => runPrompt(promptText)}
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
