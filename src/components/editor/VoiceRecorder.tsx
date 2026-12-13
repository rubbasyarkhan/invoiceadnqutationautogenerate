"use client";

import React, { useState, useEffect, useRef } from "react";
import { Mic, MicOff, AlertCircle } from "lucide-react";
import { logEvent } from "@/lib/logger";

export type VoiceLang = "en-PK" | "ur-PK";

const VOICE_LANG_STORAGE_KEY = "docset_voice_lang";

interface VoiceRecorderProps {
  onTranscript: (text: string) => void;
  onSpeechComplete?: (finalText: string) => void;
  isProcessing?: boolean;
  compact?: boolean;
}

export const VoiceRecorder: React.FC<VoiceRecorderProps> = ({
  onTranscript,
  onSpeechComplete,
  isProcessing = false,
  compact = true,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<VoiceLang>("en-PK");
  const [errorMessage, setErrorMessage] = useState("");
  const recognitionRef = useRef<any>(null);
  const latestTextRef = useRef<string>("");
  const completedRef = useRef<boolean>(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(VOICE_LANG_STORAGE_KEY);
      if (saved === "ur-PK" || saved === "en-PK") {
        setVoiceLang(saved);
      }
    } catch {}
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {}
      }
    };
  }, []);

  const handleSelectLang = (nextLang: VoiceLang) => {
    setVoiceLang(nextLang);
    try {
      localStorage.setItem(VOICE_LANG_STORAGE_KEY, nextLang);
    } catch {}
    logEvent({
      category: "voice",
      action: "language_changed",
      message: `Switched voice language to ${nextLang === "ur-PK" ? "Urdu (ur-PK)" : "English (en-PK)"}`,
      details: { lang: nextLang },
    });
  };

  const toggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const startListening = () => {
    setErrorMessage("");
    latestTextRef.current = "";
    completedRef.current = false;

    const SpeechRecognition =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition ||
          (window as any).webkitSpeechRecognition
        : null;

    if (!SpeechRecognition) {
      const msg =
        "Voice requires Chrome, Edge, or Safari. You can type directly below.";
      setErrorMessage(msg);
      logEvent({
        level: "warn",
        category: "voice",
        action: "unsupported_browser",
        message: msg,
      });
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      const isMobile =
        typeof navigator !== "undefined" &&
        /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

      // Android Chrome duplicates phrases when continuous=true; single-utterance mode is far cleaner on mobile
      recognition.continuous = !isMobile;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.lang = voiceLang;

      recognition.onstart = () => {
        setIsListening(true);
        logEvent({
          category: "voice",
          action: "start_listening",
          message: `Voice dictation started (${voiceLang})`,
          details: { lang: voiceLang, isMobile },
        });
      };

      recognition.onresult = (event: any) => {
        // Always rebuild from index 0 to avoid Android Chrome duplicate-append bug
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const piece = (event.results[i]?.[0]?.transcript || "").trim();
          if (piece) parts.push(piece);
        }
        const combined = parts.join(" ").replace(/\s+/g, " ").trim();
        if (combined) {
          latestTextRef.current = combined;
          onTranscript(combined);
        }
      };

      recognition.onerror = (event: any) => {
        let msg = "";
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          msg =
            "Microphone blocked. Please allow mic permission in browser settings.";
        } else if (event.error === "no-speech") {
          msg =
            voiceLang === "ur-PK"
              ? "آواز نہیں آئی — دوبارہ بولیں"
              : "Didn't hear anything. Tap Speak and talk clearly.";
        } else if (event.error !== "aborted") {
          msg = `Mic issue: ${event.error}`;
        }
        if (msg) {
          setErrorMessage(msg);
          logEvent({
            level: event.error === "no-speech" ? "warn" : "error",
            category: "voice",
            action: "recognition_error",
            message: msg,
            details: { error: event.error, lang: voiceLang },
          });
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        const finalSpoken = latestTextRef.current.trim();
        if (finalSpoken && !completedRef.current && onSpeechComplete) {
          completedRef.current = true;
          logEvent({
            category: "voice",
            action: "transcript_captured",
            message: `Captured voice (${voiceLang}): "${finalSpoken.slice(0, 140)}"`,
            details: { lang: voiceLang, length: finalSpoken.length },
          });
          onSpeechComplete(finalSpoken);
        }
      };

      recognition.start();
      recognitionRef.current = recognition;
    } catch (err: any) {
      setErrorMessage("Could not start microphone.");
      setIsListening(false);
      logEvent({
        level: "error",
        category: "voice",
        action: "start_failed",
        message: err?.message || "Could not start microphone",
      });
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    setIsListening(false);
  };

  if (compact) {
    return (
      <div className="inline-flex flex-col items-end gap-1">
        <div className="inline-flex items-center gap-1.5">
          {/* 1-Tap EN / اردو Language Toggle */}
          <div
            className="inline-flex items-center rounded-xl bg-white border border-[#C5EBE0] p-0.5 text-[11px] font-bold shrink-0"
            role="group"
            aria-label="Voice language"
          >
            <button
              type="button"
              disabled={isListening || isProcessing}
              onClick={() => handleSelectLang("en-PK")}
              className={`px-2 py-1 rounded-lg transition ${
                voiceLang === "en-PK"
                  ? "bg-[#073B3A] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              title="English & Roman Urdu voice"
            >
              EN
            </button>
            <button
              type="button"
              disabled={isListening || isProcessing}
              onClick={() => handleSelectLang("ur-PK")}
              className={`px-2 py-1 rounded-lg transition ${
                voiceLang === "ur-PK"
                  ? "bg-[#073B3A] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              title="Urdu voice (اردو)"
            >
              اردو
            </button>
          </div>

          <button
            type="button"
            onClick={toggleListening}
            disabled={isProcessing}
            title={
              isListening
                ? "Stop speaking"
                : voiceLang === "ur-PK"
                ? "اردو میں بولیں"
                : "Tap and speak customer & items"
            }
            className={`h-9 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition shrink-0 ${
              isListening
                ? "bg-rose-600 border-rose-600 text-white shadow-sm animate-pulse"
                : "bg-white hover:bg-slate-50 border-[#C5EBE0] text-[#073B3A]"
            } disabled:opacity-50`}
          >
            {isListening ? (
              <>
                <MicOff className="w-3.5 h-3.5" />
                <span>{voiceLang === "ur-PK" ? "رکیں" : "Stop"}</span>
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5 text-[#109E78]" />
                <span>{voiceLang === "ur-PK" ? "بولیں" : "Speak"}</span>
              </>
            )}
          </button>
        </div>

        {errorMessage && (
          <div className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-700 flex items-center gap-1.5 max-w-[260px]">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>
    );
  }

  return null;
};
