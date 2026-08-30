"use client";

import React, { useState, useEffect, useRef } from "react";
import { Mic, MicOff, Volume2, AlertCircle } from "lucide-react";

interface VoiceRecorderProps {
  onTranscript: (text: string) => void;
  isProcessing?: boolean;
}

export const VoiceRecorder: React.FC<VoiceRecorderProps> = ({
  onTranscript,
  isProcessing = false,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const [interimText, setInterimText] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const recognitionRef = useRef<any>(null);
  const accumulatedTranscriptRef = useRef<string>("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const SpeechRecognition =
        (window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition;

      if (!SpeechRecognition) {
        setIsSupported(false);
      }
    }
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
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setIsSupported(false);
      setErrorMessage("Speech recognition not supported in this browser. Please use Chrome/Edge or type below.");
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
        console.warn("Speech recognition error:", event.error);
        if (event.error === "not-allowed") {
          setErrorMessage("Microphone access blocked. Please allow mic permissions in browser address bar.");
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
    } catch (err: any) {
      console.error("Failed to start voice recognition:", err);
      setErrorMessage("Could not start microphone.");
      setIsListening(false);
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    setIsListening(false);
    setInterimText("");
  };

  return (
    <div className="w-full">
      {/* Big, Friendly, Senior-Accessible Voice Dictation Button */}
      <div
        onClick={toggleListening}
        className={`p-4 rounded-2xl border-2 transition-all cursor-pointer select-none shadow-sm flex items-center justify-between gap-4 ${
          isListening
            ? "bg-rose-50 border-rose-500 ring-4 ring-rose-200"
            : "bg-white hover:bg-indigo-50/60 border-indigo-200 hover:border-indigo-500 shadow-md"
        } ${isProcessing ? "opacity-60 pointer-events-none" : ""}`}
      >
        <div className="flex items-center space-x-4">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-lg transition-transform ${
              isListening
                ? "bg-rose-600 animate-pulse scale-105"
                : "bg-indigo-600 group-hover:scale-105"
            }`}
          >
            {isListening ? (
              <MicOff className="w-7 h-7" />
            ) : (
              <Mic className="w-7 h-7" />
            )}
          </div>

          <div>
            <div className="flex items-center space-x-2">
              <h3 className="text-base font-bold text-slate-900">
                {isListening ? "🔴 Microphone Recording... Speak Freely" : "🎙️ Click & Speak (Voice Dictation)"}
              </h3>
              {isListening && (
                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-xs font-bold animate-pulse">
                  Mic Active
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              {isListening
                ? "Take your time. When done speaking, press 'Stop Mic' and click Apply."
                : "Press to speak instructions. It types your words into the box below."}
            </p>
          </div>
        </div>

        <button
          type="button"
          className={`px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition ${
            isListening
              ? "bg-rose-600 text-white hover:bg-rose-700 shadow-md"
              : "bg-slate-900 text-white hover:bg-slate-800"
          }`}
        >
          {isListening ? "Stop Mic" : "Start Mic"}
        </button>
      </div>

      {/* Real-time speech transcript feedback banner */}
      {interimText && isListening && (
        <div className="mt-2.5 p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 flex items-start space-x-2 animate-in fade-in">
          <Volume2 className="w-4 h-4 mt-0.5 text-indigo-600 shrink-0 animate-pulse" />
          <div>
            <span className="font-bold text-indigo-700 block">Hearing your voice:</span>
            <p className="text-sm font-medium mt-0.5 text-slate-800 italic">
              "{interimText}"
            </p>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="mt-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start space-x-2">
          <AlertCircle className="w-4 h-4 mt-0.5 text-rose-600 shrink-0" />
          <span className="font-medium">{errorMessage}</span>
        </div>
      )}
    </div>
  );
};
