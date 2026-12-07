"use client";

import React, { useState, useEffect, useRef } from "react";
import { Mic, MicOff, Volume2, AlertCircle } from "lucide-react";

interface VoiceRecorderProps {
  onTranscript: (text: string) => void;
  isProcessing?: boolean;
  compact?: boolean;
}

export const VoiceRecorder: React.FC<VoiceRecorderProps> = ({
  onTranscript,
  isProcessing = false,
  compact = true,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const recognitionRef = useRef<any>(null);
  const accumulatedTranscriptRef = useRef<string>("");

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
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
    setInterimText("");
    accumulatedTranscriptRef.current = "";

    const SpeechRecognition =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition ||
          (window as any).webkitSpeechRecognition
        : null;

    if (!SpeechRecognition) {
      setErrorMessage(
        "Voice dictation requires Chrome or Edge. You can type commands directly."
      );
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        let currentFinal = "";
        let currentInterim = "";

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            currentFinal += event.results[i][0].transcript + " ";
          } else {
            currentInterim += event.results[i][0].transcript;
          }
        }

        if (currentFinal) {
          accumulatedTranscriptRef.current += currentFinal;
          onTranscript(accumulatedTranscriptRef.current.trim());
        }
        setInterimText(currentInterim);
      };

      recognition.onerror = (event: any) => {
        if (event.error === "not-allowed") {
          setErrorMessage(
            "Microphone access blocked. Allow microphone permission in your browser."
          );
        } else if (event.error !== "no-speech") {
          setErrorMessage(`Microphone status: ${event.error}`);
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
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
    setInterimText("");
  };

  if (compact) {
    return (
      <div className="inline-flex flex-col">
        <button
          type="button"
          onClick={toggleListening}
          disabled={isProcessing}
          title={
            isListening
              ? "Stop voice dictation"
              : "Start voice dictation (Speech-to-Text)"
          }
          className={`h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition ${
            isListening
              ? "bg-rose-600 border-rose-600 text-white shadow-sm"
              : "bg-white hover:bg-slate-50 border-[#C5EBE0] text-[#073B3A]"
          } disabled:opacity-50`}
        >
          {isListening ? (
            <>
              <MicOff className="w-3.5 h-3.5" />
              <span>Stop</span>
            </>
          ) : (
            <>
              <Mic className="w-3.5 h-3.5 text-[#109E78]" />
              <span>Voice</span>
            </>
          )}
        </button>

        {interimText && isListening && (
          <div className="mt-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-[#C5EBE0] text-[11px] text-slate-700 flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5 text-[#109E78] shrink-0" />
            <span className="italic truncate">&ldquo;{interimText}&rdquo;</span>
          </div>
        )}

        {errorMessage && (
          <div className="mt-1.5 px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-700 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>
    );
  }

  return null;
};
