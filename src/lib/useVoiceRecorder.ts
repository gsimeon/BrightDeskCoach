import { useEffect, useRef, useState } from 'react';
import { blobToBase64 } from './audioEngine';
import { getAuthIdToken } from './firebase';
import { CoachingLanguage } from '../types';

export interface UseVoiceRecorderOptions {
  childId: string;
  childName: string;
  subject?: string;
  topic?: string;
  coachingLanguage?: CoachingLanguage;
  onTranscript: (text: string) => void | Promise<void>;
}

export function useVoiceRecorder({
  childId,
  childName,
  subject,
  topic,
  coachingLanguage = 'english',
  onTranscript,
}: UseVoiceRecorderOptions) {
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const mountedRef = useRef(true);

  const stopTracks = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopTracks();
    };
  }, []);

  async function startRecording() {
    if (recording || transcribing) return;
    setVoiceError(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Microphone is not available on this browser — tap an answer card instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const mimeType =
        typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stopTracks();
        const recordedType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: recordedType });

        if (!mountedRef.current) return;
        setRecording(false);

        if (blob.size < 400) {
          setVoiceError('We did not catch any sound — speak a little louder or tap a card.');
          return;
        }

        setTranscribing(true);
        try {
          const audioBase64 = await blobToBase64(blob);
          const idToken = await getAuthIdToken();
          const res = await fetch('/api/tutor/transcribe', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
            },
            body: JSON.stringify({
              childId,
              childName,
              subject,
              topic,
              coachingLanguage,
              audioBase64,
              mimeType: recordedType,
            }),
          });
          const data = (await res.json().catch(() => ({}))) as {
            text?: string;
            error?: string;
          };

          if (!res.ok) {
            throw new Error(data.error || 'Could not understand the recording.');
          }
          const cleanText = (data.text ?? '').trim();
          if (!cleanText) {
            setVoiceError('No words heard — please try speaking again or tap a card.');
            return;
          }
          await onTranscript(cleanText);
        } catch (err) {
          if (mountedRef.current) {
            setVoiceError(
              err instanceof Error ? err.message : 'Voice check could not be processed.'
            );
          }
        } finally {
          if (mountedRef.current) {
            setTranscribing(false);
          }
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      stopTracks();
      setRecording(false);
      setVoiceError('Microphone access was blocked. Allow microphone permission or tap a card.');
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  }

  return {
    recording,
    transcribing,
    voiceError,
    setVoiceError,
    startRecording,
    stopRecording,
  };
}
