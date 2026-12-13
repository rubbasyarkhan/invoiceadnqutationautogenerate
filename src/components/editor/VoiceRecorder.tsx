"use client";

import React, { useState, useEffect, useRef } from "react";
import { Mic, MicOff, AlertCircle } from "lucide-react";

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
  const [errorMessage, setErrorMessage] = useState("");
  const recognitionRef = useRef<any>(null);
  const latestTextRef = useRef<string>("");
  const completedRef = useRef<boolean>(false);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {}
      }
    };
  }, []);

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
      setErrorMessage(
        "Voice requires Chrome, Edge, or Safari. You can type directly below."
      );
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
      recognition.lang = "en-PK";

      recognition.onstart = () => {
        setIsListening(true);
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
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setErrorMessage(
            "Microphone blocked. Please allow mic permission in browser settings."
          );
        } else if (event.error === "no-speech") {
          setErrorMessage("Didn't hear anything. Tap Voice and speak clearly.");
        } else if (event.error !== "aborted") {
          setErrorMessage(`Mic issue: ${event.error}`);
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        const finalSpoken = latestTextRef.current.trim();
        if (finalSpoken && !completedRef.current && onSpeechComplete) {
          completedRef.current = true;
          onSpeechComplete(finalSpoken);
        }
      };

      recognition.start();
      recognitionRef.current = recognition;
    } catch {
      setErrorMessage("Could not start microphone.");
      setIsListening(false);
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
      <div className="inline-flex flex-col items-end">
        <button
          type="button"
          onClick={toggleListening}
          disabled={isProcessing}
          title={
            isListening
              ? "Stop speaking"
              : "Tap and speak customer & items"
          }
          className={`h-9 px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition shrink-0 ${
            isListening
              ? "bg-rose-600 border-rose-600 text-white shadow-sm animate-pulse"
              : "bg-white hover:bg-slate-50 border-[#C5EBE0] text-[#073B3A]"
          } disabled:opacity-50`}
        >
          {isListening ? (
            <>
              <MicOff className="w-3.5 h-3.5" />
              <span>Listening... Stop</span>
            </>
          ) : (
            <>
              <Mic className="w-3.5 h-3.5 text-[#109E78]" />
              <span>Speak</span>
            </>
          )}
        </button>

        {errorMessage && (
          <div className="mt-1.5 px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-700 flex items-center gap-1.5 max-w-[240px]">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>
    );
  }

  return null;
};
