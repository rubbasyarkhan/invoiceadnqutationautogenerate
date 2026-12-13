"use client";

import React, { useState, useEffect, useRef } from "react";
import { Mic, MicOff, AlertCircle, Volume2 } from "lucide-react";
import { logEvent } from "@/lib/logger";

export type VoiceLang = "en-PK" | "ur-PK";

const VOICE_LANG_STORAGE_KEY = "docset_voice_lang";

interface VoiceRecorderProps {
  onTranscript: (text: string) => void;
  onSpeechComplete?: (finalText: string) => void;
  onStatusChange?: (status: {
    isListening: boolean;
    message?: string;
    isError?: boolean;
  }) => void;
  isProcessing?: boolean;
  compact?: boolean;
}

export const VoiceRecorder: React.FC<VoiceRecorderProps> = ({
  onTranscript,
  onSpeechComplete,
  onStatusChange,
  isProcessing = false,
  compact = true,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<VoiceLang>("en-PK");
  const [statusMessage, setStatusMessage] = useState("");
  const [isErrorStatus, setIsErrorStatus] = useState(false);

  const recognitionRef = useRef<any>(null);
  const latestTextRef = useRef<string>("");
  const completedRef = useRef<boolean>(false);
  const startTimeRef = useRef<number>(0);
  const heardAudioRef = useRef<boolean>(false);
  const heardSpeechRef = useRef<boolean>(false);
  const resultCountRef = useRef<number>(0);
  const hadErrorRef = useRef<boolean>(false);

  // Always keep fresh callback refs so recognition.onresult/onend never use stale closures
  const onTranscriptRef = useRef(onTranscript);
  const onSpeechCompleteRef = useRef(onSpeechComplete);
  const onStatusChangeRef = useRef(onStatusChange);
  onTranscriptRef.current = onTranscript;
  onSpeechCompleteRef.current = onSpeechComplete;
  onStatusChangeRef.current = onStatusChange;

  const updateStatus = (listening: boolean, msg = "", isErr = false) => {
    setIsListening(listening);
    setStatusMessage(msg);
    setIsErrorStatus(isErr);
    onStatusChangeRef.current?.({
      isListening: listening,
      message: msg,
      isError: isErr,
    });
  };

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
    updateStatus(false, "", false);
    try {
      localStorage.setItem(VOICE_LANG_STORAGE_KEY, nextLang);
    } catch {}
    logEvent({
      category: "voice",
      action: "language_changed",
      message: `Switched voice language to ${
        nextLang === "ur-PK" ? "Urdu (ur-PK)" : "English (en-PK)"
      }`,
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
    latestTextRef.current = "";
    completedRef.current = false;
    heardAudioRef.current = false;
    heardSpeechRef.current = false;
    resultCountRef.current = 0;
    hadErrorRef.current = false;

    const SpeechRecognition =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition ||
          (window as any).webkitSpeechRecognition
        : null;

    if (!SpeechRecognition) {
      const msg =
        "Browser voice not supported here. Tap the text box and use your phone keyboard's mic 🎤 instead.";
      updateStatus(false, msg, true);
      logEvent({
        level: "warn",
        category: "voice",
        action: "unsupported_browser",
        message: msg,
      });
      return;
    }

    try {
      // Clean up any prior stuck instance
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {}
      }

      const recognition = new SpeechRecognition();
      const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
      const isAndroid = /Android/i.test(ua);
      const isIOS = /iPhone|iPad|iPod/i.test(ua);
      const isMobile = isAndroid || isIOS;

      // Critical Android Chrome fix: interimResults=true + continuous=true causes silent empty onend on ur-PK/en-PK
      recognition.continuous = !isMobile;
      recognition.interimResults = !isAndroid;
      recognition.maxAlternatives = 1;
      recognition.lang = voiceLang === "ur-PK" ? "ur-PK" : "en-US";

      recognition.onstart = () => {
        startTimeRef.current = Date.now();
        updateStatus(
          true,
          voiceLang === "ur-PK"
            ? "سن رہا ہے... ابھی بولیں (اردو)"
            : "Listening... speak now",
          false
        );
        logEvent({
          category: "voice",
          action: "start_listening",
          message: `Voice started (${recognition.lang}, interim=${recognition.interimResults})`,
          details: {
            lang: recognition.lang,
            isAndroid,
            isIOS,
            interimResults: recognition.interimResults,
          },
        });
      };

      recognition.onaudiostart = () => {
        heardAudioRef.current = true;
      };

      recognition.onspeechstart = () => {
        heardSpeechRef.current = true;
        updateStatus(
          true,
          voiceLang === "ur-PK"
            ? "آواز آ رہی ہے... بولتے رہیں"
            : "Hearing you... keep speaking",
          false
        );
      };

      recognition.onresult = (event: any) => {
        resultCountRef.current += 1;
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const piece = (event.results[i]?.[0]?.transcript || "").trim();
          if (piece) parts.push(piece);
        }
        const combined = parts.join(" ").replace(/\s+/g, " ").trim();
        if (combined) {
          latestTextRef.current = combined;
          onTranscriptRef.current(combined);
        }
      };

      recognition.onnomatch = () => {
        const msg =
          voiceLang === "ur-PK"
            ? "آواز سمجھ نہیں آئی — دوبارہ بولیں یا کی بورڈ کا مائیک 🎤 استعمال کریں"
            : "Could not recognize speech. Try again or use your phone keyboard mic 🎤.";
        updateStatus(false, msg, true);
        logEvent({
          level: "warn",
          category: "voice",
          action: "no_match",
          message: msg,
          details: { lang: recognition.lang },
        });
      };

      recognition.onerror = (event: any) => {
        hadErrorRef.current = true;
        let msg = "";
        if (
          event.error === "not-allowed" ||
          event.error === "service-not-allowed"
        ) {
          msg =
            "Microphone blocked. Allow mic permission in Chrome settings, or use your keyboard mic 🎤.";
        } else if (event.error === "no-speech") {
          msg =
            voiceLang === "ur-PK"
              ? "آواز نہیں آئی — مائیک کے قریب بولیں"
              : "No speech heard. Speak closer to the mic and try again.";
        } else if (event.error === "language-not-supported") {
          msg =
            "Your phone doesn't have Urdu voice pack installed for Chrome. Switch to EN or use your keyboard mic 🎤.";
        } else if (event.error === "network") {
          msg = "Voice needs internet connection. Please check your signal.";
        } else if (event.error !== "aborted") {
          msg = `Voice error (${event.error}). You can also use your keyboard mic 🎤.`;
        }
        if (msg) {
          updateStatus(false, msg, true);
          logEvent({
            level: event.error === "no-speech" ? "warn" : "error",
            category: "voice",
            action: "recognition_error",
            message: msg,
            details: { error: event.error, lang: recognition.lang },
          });
        } else {
          updateStatus(false, "", false);
        }
      };

      recognition.onend = () => {
        const durationMs = startTimeRef.current
          ? Date.now() - startTimeRef.current
          : 0;
        const finalSpoken = latestTextRef.current.trim();

        if (finalSpoken && !completedRef.current) {
          completedRef.current = true;
          updateStatus(false, "", false);
          logEvent({
            category: "voice",
            action: "transcript_captured",
            message: `Captured (${recognition.lang}, ${durationMs}ms): "${finalSpoken.slice(
              0,
              140
            )}"`,
            details: {
              lang: recognition.lang,
              durationMs,
              resultCount: resultCountRef.current,
            },
          });
          onSpeechCompleteRef.current?.(finalSpoken);
        } else if (!hadErrorRef.current) {
          // Ended silently with zero transcript — log full diagnostics & guide user clearly!
          const silentMsg =
            voiceLang === "ur-PK"
              ? "آواز ریکارڈ نہیں ہوئی — اگر آپ کے فون میں کروم اردو وائس سپورٹ نہیں کرتا تو نیچے باکس میں کی بورڈ کا مائیک 🎤 دبائیں یا EN منتخب کریں"
              : "No words captured. Tap Speak again, or tap the text box and use your phone keyboard's mic 🎤.";
          updateStatus(false, silentMsg, true);
          logEvent({
            level: "warn",
            category: "voice",
            action: "ended_without_transcript",
            message: `Voice ended with 0 results (${recognition.lang}, ${durationMs}ms, audio=${heardAudioRef.current}, speech=${heardSpeechRef.current})`,
            details: {
              lang: recognition.lang,
              durationMs,
              heardAudio: heardAudioRef.current,
              heardSpeech: heardSpeechRef.current,
              resultCount: resultCountRef.current,
            },
          });
        } else {
          setIsListening(false);
        }
      };

      recognition.start();
      recognitionRef.current = recognition;
    } catch (err: any) {
      updateStatus(false, "Could not start microphone.", true);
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

        {/* Inline status shown only when parent doesn't render it */}
        {!onStatusChange && statusMessage && (
          <div
            className={`px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center gap-1.5 max-w-[260px] ${
              isErrorStatus
                ? "bg-rose-50 border-rose-200 text-rose-700"
                : "bg-white border-[#C5EBE0] text-[#073B3A]"
            }`}
          >
            {isErrorStatus ? (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#109E78] shrink-0 animate-pulse" />
            )}
            <span>{statusMessage}</span>
          </div>
        )}
      </div>
    );
  }

  return null;
};
