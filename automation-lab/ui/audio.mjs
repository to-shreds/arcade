const tones = {
  low: [[220, .16]], middle: [[440, .16]], high: [[660, .16]],
  chime: [[440, .10], [660, .10], [880, .16]],
  pop: [[560, .035], [280, .07]], bell: [[784, .24]]
};

export class StudioAudio {
  constructor(report, host = globalThis) {
    this.host = host;
    this.report = report;
    this.nodes = new Set();
    this.utterances = new Set();
    this.end = 0;
    this.generation = 0;
  }
  prepare() {
    const Audio = this.host.AudioContext || this.host.webkitAudioContext;
    if (!Audio) return;
    try {
      this.context ??= new Audio();
      if (this.context.state === 'suspended') this.context.resume().catch(() => {});
    } catch { /* The action itself supplies the caption if playback is unavailable. */ }
  }
  play(action, value, quiet = false) {
    if (action === 'silence') { this.stop(); this.report('Sound stopped.'); return; }
    if (action === 'speak') { this.speak(value); return; }
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running') {
      if (!quiet) this.report('Sound unavailable on this device · ' + value);
      return;
    }
    if (!quiet) this.report('Sound · ' + value);
    // Schedule sequences in program order. Constrain a program that emits audio faster than playback.
    if (this.nodes.size >= 24 || this.end > ctx.currentTime + 2) return;
    try {
      let from = Math.max(ctx.currentTime, this.end);
      for (const [frequency, length] of tones[value] || tones.middle) {
        const node = ctx.createOscillator();
        const gain = ctx.createGain();
        node.type = 'sine';
        node.frequency.value = frequency;
        gain.gain.setValueAtTime(.0001, from);
        gain.gain.exponentialRampToValueAtTime(.095, from + .01);
        gain.gain.exponentialRampToValueAtTime(.0001, from + length);
        node.connect(gain);
        gain.connect(ctx.destination);
        this.nodes.add(node);
        node.onended = () => { node.disconnect(); gain.disconnect(); this.nodes.delete(node); };
        node.start(from);
        node.stop(from + length);
        from += length + .02;
      }
      this.end = from;
    } catch { if (!quiet) this.report('Sound unavailable on this device · ' + value); }
  }
  speak(text) {
    // The Android bridge does not attest that its voice is local. Only use an identified installed voice.
    const fallback = () => this.report('No offline speech available · ' + text);
    try {
      const synth = this.host.speechSynthesis;
      const voices = synth?.getVoices().filter(voice => voice.localService === true);
      if (!voices?.length || !this.host.SpeechSynthesisUtterance) { fallback(); return; }
      this.report('Speech · ' + text);
      if (this.utterances.size >= 8) return;
      const utterance = new this.host.SpeechSynthesisUtterance(text);
      utterance.voice = voices.find(v => /^en\b/i.test(v.lang)) ?? voices[0];
      utterance.lang = utterance.voice.lang;
      this.utterances.add(utterance);
      const generation = this.generation;
      utterance.onend = () => this.utterances.delete(utterance);
      utterance.onerror = () => {
        this.utterances.delete(utterance);
        if (this.generation === generation) fallback();
      };
      synth.speak(utterance);
    } catch { fallback(); }
  }
  stop() {
    this.generation++;
    for (const node of this.nodes) { try { node.stop(); } catch { /* Already ended. */ } }
    this.nodes.clear();
    this.end = 0;
    if (this.utterances.size) {
      try { this.host.speechSynthesis?.cancel(); } catch { /* Engine was removed. */ }
      this.utterances.clear();
    }
  }
  dispose() {
    this.stop();
    if (this.context && this.context.state !== 'closed') this.context.close().catch(() => {});
    this.context = null;
  }
}
