"use client";

import React, { useState } from "react";
import { Sparkles, ArrowRight, Loader2, Wand2, Lightbulb, CheckCircle2 } from "lucide-react";
import { VoiceRecorder } from "./VoiceRecorder";

interface AIPromptBoxProps {
  onGenerate: (prompt: string) => Promise<void>;
  isGenerating: boolean;
  companyName: string;
}

const EXAMPLE_PROMPTS = [
  {
    title: "Change Address/Plot",
    text: "Change plot number from 42 to 43 in address",
  },
  {
    title: "Change Price",
    text: "Change amount of first item to 60,000",
  },
  {
    title: "Millat Quotation",
    text: "Make quotation for Millat Engineering: 4 Hydraulic Cylinders at 45,000 each, 2 Solenoid Valves at 28,500 each, 18% sales tax",
  },
  {
    title: "Add 18% GST Tax",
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
    <div className="space-y-3.5">
      {/* Big Voice Dictation Button */}
      <VoiceRecorder
        onTranscript={handleVoiceTranscript}
        isProcessing={isGenerating}
      />

      {/* Clean High-Contrast Prompt Box */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-100 transition-all">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-2">
            <Wand2 className="w-4 h-4 text-indigo-600" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Type or Speak Any Change
            </span>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            Company: <strong className="text-slate-900">{companyName}</strong>
          </span>
        </div>

        <textarea
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              handleSubmit();
            }
          }}
          placeholder="e.g. 'Change plot number to 43', 'Set price to 60,000', or 'Make quotation for 5 motors at 50,000'..."
          rows={2}
          disabled={isGenerating}
          className="w-full bg-slate-50 rounded-xl p-3 text-sm text-slate-900 placeholder-slate-400 resize-none border border-slate-200 focus:outline-none focus:bg-white focus:border-indigo-500 leading-relaxed font-sans"
        />

        <div className="flex items-center justify-between pt-3 mt-1">
          <span className="text-xs text-slate-400 hidden sm:inline">
            Speak into the mic or press Update
          </span>

          <button
            type="button"
            onClick={() => handleSubmit()}
            disabled={!promptText.trim() || isGenerating}
            className="flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-600/20 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ml-auto"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Applying Changes...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Apply & Update Quotation</span>
                <ArrowRight className="w-4 h-4 ml-0.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Quick One-Click Example Buttons */}
      <div className="space-y-1.5">
        <div className="flex items-center space-x-1.5 text-xs text-slate-600 px-1 font-semibold">
          <Lightbulb className="w-4 h-4 text-amber-500" />
          <span>Quick 1-Click Commands:</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {EXAMPLE_PROMPTS.map((ex, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleApplyExample(ex.text)}
              className="text-left p-2 rounded-xl bg-white hover:bg-indigo-50/80 border border-slate-200 hover:border-indigo-400 text-slate-800 transition-all shadow-sm group"
            >
              <span className="font-bold text-xs text-indigo-700 block">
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
