/**
 * 2T Reggae Man — Roots Reggae Audio Preview Engine
 * Plays real audio files when available (track.audioUrl), or synthesizes a warm
 * acoustic roots-reggae skank & bass preview via Web Audio API so the player is
 * genuinely audible and musical out of the box.
 */
(function (global) {
  'use strict';

  const KEY_CHORDS = {
    G: [[196.0, 246.94, 293.66], [261.63, 329.63, 392.0], [293.66, 369.99, 440.0], [196.0, 246.94, 293.66]],
    A: [[220.0, 277.18, 329.63], [293.66, 369.99, 440.0], [329.63, 415.30, 493.88], [220.0, 277.18, 329.63]],
    D: [[146.83, 220.0, 293.66], [196.0, 246.94, 293.66], [220.0, 277.18, 329.63], [146.83, 220.0, 293.66]],
    C: [[261.63, 329.63, 392.0], [174.61, 220.0, 261.63], [196.0, 246.94, 293.66], [261.63, 329.63, 392.0]],
    E: [[164.81, 207.65, 246.94], [220.0, 277.18, 329.63], [246.94, 311.13, 369.99], [164.81, 207.65, 246.94]],
    F: [[174.61, 220.0, 261.63], [233.08, 293.66, 349.23], [261.63, 329.63, 392.0], [174.61, 220.0, 261.63]]
  };

  class ReggaePreviewEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.htmlAudio = null;
      this.stepTimer = null;
      this.progressTimer = null;
      this.isPlaying = false;
      this.isMuted = false;
      this.volume = 0.55;
      this.duration = 30;
      this.progress = 0;
      this.currentStep = 0;
      this.currentTrack = null;
      this.onProgress = null;
      this.onEnded = null;
    }

    ensureContext() {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return false;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.isMuted ? 0 : this.volume;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }

    setMuted(muted) {
      this.isMuted = Boolean(muted);
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : this.volume, this.ctx.currentTime, 0.03);
      }
      if (this.htmlAudio) {
        this.htmlAudio.muted = this.isMuted;
      }
    }

    play(track, startAtSeconds = 0) {
      this.stop(false);
      this.currentTrack = track;
      this.progress = Math.max(0, Math.min(this.duration, startAtSeconds));
      this.isPlaying = true;

      if (track && track.audioUrl) {
        this.htmlAudio = new Audio(track.audioUrl);
        this.htmlAudio.muted = this.isMuted;
        this.htmlAudio.volume = this.volume;
        this.htmlAudio.currentTime = this.progress;
        this.htmlAudio.play().catch(() => {
          // Fallback to Web Audio synth if file missing or autoplay blocked
          this.startSynthLoop(track);
        });
      } else {
        this.startSynthLoop(track);
      }

      this.progressTimer = setInterval(() => {
        if (!this.isPlaying) return;
        this.progress += 0.25;
        if (this.progress >= this.duration) {
          this.stop(false);
          if (typeof this.onEnded === 'function') this.onEnded();
          return;
        }
        if (typeof this.onProgress === 'function') {
          this.onProgress(this.progress, this.duration);
        }
      }, 250);
    }

    startSynthLoop(track) {
      if (!this.ensureContext()) return;
      const bpm = (track && track.bpm) || 78;
      const key = (track && track.key && KEY_CHORDS[track.key]) ? track.key : 'G';
      const progression = KEY_CHORDS[key];
      const eighthNoteMs = (60 / bpm / 2) * 1000;
      this.currentStep = Math.floor((this.progress * 1000) / eighthNoteMs);

      const triggerStep = () => {
        if (!this.isPlaying || !this.ctx) return;
        const now = this.ctx.currentTime;
        const barIndex = Math.floor(this.currentStep / 8) % progression.length;
        const beatInBar = this.currentStep % 8; // 8 eighth notes per bar
        const chord = progression[barIndex];

        // 1. Roots Bassline (beats 0, 3, 5 in eighth-note grid)
        if (beatInBar === 0 || beatInBar === 3 || beatInBar === 5) {
          const bassFreq = chord[0] / 2;
          this.playBassNote(now, beatInBar === 5 ? bassFreq * 1.122 : bassFreq, 0.28);
        }

        // 2. Classic Reggae Off-beat Acoustic Guitar Skank (beats 2 and 6)
        if (beatInBar === 2 || beatInBar === 6) {
          this.playGuitarSkank(now, chord);
        }

        // 3. Soft Rimshot on one-drop beat 4
        if (beatInBar === 4) {
          this.playRimshot(now);
        }

        this.currentStep += 1;
      };

      triggerStep();
      this.stepTimer = setInterval(triggerStep, eighthNoteMs);
    }

    playGuitarSkank(time, freqs) {
      freqs.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq * 2, time + idx * 0.012);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1400, time);
        filter.Q.setValueAtTime(1.4, time);

        gain.gain.setValueAtTime(0.0001, time + idx * 0.012);
        gain.gain.linearRampToValueAtTime(0.11, time + idx * 0.012 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + idx * 0.012 + 0.14);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);

        osc.start(time + idx * 0.012);
        osc.stop(time + idx * 0.012 + 0.16);
      });
    }

    playBassNote(time, freq, duration) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(260, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(0.32, time + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(time);
      osc.stop(time + duration + 0.02);
    }

    playRimshot(time) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(480, time);
      osc.frequency.exponentialRampToValueAtTime(160, time + 0.045);

      gain.gain.setValueAtTime(0.12, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(time);
      osc.stop(time + 0.06);
    }

    pause() {
      this.isPlaying = false;
      clearInterval(this.stepTimer);
      clearInterval(this.progressTimer);
      if (this.htmlAudio) {
        this.htmlAudio.pause();
      }
    }

    seek(seconds) {
      this.progress = Math.max(0, Math.min(this.duration, seconds));
      if (this.htmlAudio) {
        this.htmlAudio.currentTime = this.progress;
      }
      if (typeof this.onProgress === 'function') {
        this.onProgress(this.progress, this.duration);
      }
    }

    stop(resetProgress = true) {
      this.isPlaying = false;
      clearInterval(this.stepTimer);
      clearInterval(this.progressTimer);
      if (this.htmlAudio) {
        this.htmlAudio.pause();
        this.htmlAudio = null;
      }
      if (resetProgress) {
        this.progress = 0;
      }
    }
  }

  global.ReggaePreviewEngine = ReggaePreviewEngine;
})(window);
