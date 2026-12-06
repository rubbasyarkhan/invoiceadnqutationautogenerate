"use client";

import React, { useState } from "react";
import { Sparkles, ArrowRight, Loader2, Wand2, Lightbulb } from "lucide-react";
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
  companyName,
}) => {
  const [promptText, setPromptText] = useState("");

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
    <div className="space-y-3">
      {/* Big Voice Dictation Button */}
      <VoiceRecorder
        onTranscript={handleVoiceTranscript}
        isProcessing={isGenerating}
      />

      {/* Clean High-Contrast Prompt Box */}
      <div className="rounded-2xl bg-white border border-slate-200 p-3.5 shadow-sm focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-100 transition-all">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center space-x-1.5 min-w-0">
            <Wand2 className="w-4 h-4 text-teal-700 shrink-0" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-800 truncate">
              AI Set Builder (Quote + Inv + DC)
            </span>
          </div>
          <span className="text-[11px] text-slate-500 font-medium truncate max-w-[145px] shrink-0">
            <strong className="text-slate-900">{companyName}</strong>
          </span>
        </div>

        <textarea
          id="ai-prompt-textarea"
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              handleSubmit();
            }
          }}
          placeholder="Type or speak once to update Quotation, Tax Invoice & DC Challan together..."
          rows={2}
          disabled={isGenerating}
          className="w-full bg-slate-50 rounded-xl p-2.5 text-sm text-slate-900 placeholder-slate-400 resize-none border border-slate-200 focus:outline-none focus:bg-white focus:border-teal-600 leading-relaxed font-sans"
        />

        <div className="flex items-center justify-between pt-2.5 mt-0.5">
          <span className="text-[11px] text-slate-400 hidden sm:inline">
            Updates all 3 aligned documents in one go
          </span>

          <button
            type="button"
            id="ai-apply-btn"
            onClick={() => handleSubmit()}
            disabled={!promptText.trim() || isGenerating}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs shadow-md transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ml-auto"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Updating Set...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Generate / Update Set</span>
                <ArrowRight className="w-4 h-4 ml-0.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Quick One-Click Example Buttons */}
      <div className="space-y-1.5">
        <div className="flex items-center space-x-1.5 text-xs text-slate-600 px-1 font-semibold">
          <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
          <span>Quick 1-Click Set Commands:</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {EXAMPLE_PROMPTS.map((ex, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleApplyExample(ex.text)}
              className="text-left p-2 rounded-xl bg-white hover:bg-teal-50/70 border border-slate-200 hover:border-teal-500 text-slate-800 transition-all shadow-sm"
            >
              <span className="font-bold text-xs text-teal-800 block">
                {ex.title}
              </span>
              <span className="text-slate-500 text-[11px] line-clamp-1">
                {ex.text}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
