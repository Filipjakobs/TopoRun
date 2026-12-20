// Zero-file Procedural Web Audio Engine for TopoRun
// Synthesizes:
//  - Terrain-reactive footsteps (asphalt, gravel, dirt, grass, forest leaves, brush/thorns, water)
//  - Dynamic Biome Soundscapes cross-faded seamlessly as you run:
//      * FOREST  : Deep pine-canopy wind, European cuckoo, woodpecker drumming, blackbird song
//      * FIELD   : Breezy open-meadow wind, warm summer crickets/grasshoppers, high skylark trills
//      * VILLAGE : Distant Slovenian church bells, subtle rural rooster / distant dog, soft passing car
//      * WATER   : Continuous babbling brook / rushing river bed scaling smoothly with proximity!
//  - Electronic SportIdent (SI) control punch beep & finish chime
(function () {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.noiseBuf = null;
      this.muted = false;
      this.pianoEnabled = true;
      this.eventTimer = 2.5;
      this.bellTimer = 9.0;
      this.cricketTimer = 0.8;
      // Minecraft-style ambient lo-fi piano sequencer state
      this.pianoTimer = 3.2;
      this.pianoStepIdx = 0;
      this.pianoProgIdx = 0;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      // Reusable 3-second white noise buffer
      const sr = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, sr * 3, sr);
      const ch = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;

      this._initContinuousBeds();
    }

    _initContinuousBeds() {
      if (!this.ctx || !this.noiseBuf) return;

      // 1. Wind Bed (frequency & volume adapt to Forest vs Open Field vs Village)
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.noiseBuf;
      windSrc.loop = true;
      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 340;
      windFilter.Q.value = 0.75;
      const windGain = this.ctx.createGain();
      windGain.gain.value = 0.028;
      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(this.ctx.destination);
      windSrc.start();
      this.windFilter = windFilter;
      this.windGain = windGain;

      // 2. Flowing River / Babbling Brook Bed (scales smoothly when near rivers, brooks, or ponds!)
      const waterSrc = this.ctx.createBufferSource();
      waterSrc.buffer = this.noiseBuf;
      waterSrc.loop = true;
      const waterFilter = this.ctx.createBiquadFilter();
      waterFilter.type = 'bandpass';
      waterFilter.frequency.value = 980;
      waterFilter.Q.value = 0.65;
      const waterGain = this.ctx.createGain();
      waterGain.gain.value = 0.0001;
      waterSrc.connect(waterFilter);
      waterFilter.connect(waterGain);
      waterGain.connect(this.ctx.destination);
      waterSrc.start();
      this.waterFilter = waterFilter;
      this.waterGain = waterGain;

      // 3. Warm Lo-Fi Piano Bus with Lush Ambient Tape-Reverb Feedback Delays (C418 / Minecraft felt-piano vibe!)
      const pianoBus = this.ctx.createGain();
      pianoBus.gain.value = 0.55;

      const dryGain = this.ctx.createGain();
      dryGain.gain.value = 0.65;
      pianoBus.connect(dryGain);
      dryGain.connect(this.ctx.destination);

      const d1 = this.ctx.createDelay(1.0); d1.delayTime.value = 0.34;
      const d2 = this.ctx.createDelay(1.0); d2.delayTime.value = 0.53;
      const fb1 = this.ctx.createGain(); fb1.gain.value = 0.42;
      const fb2 = this.ctx.createGain(); fb2.gain.value = 0.38;
      const lpRev = this.ctx.createBiquadFilter();
      lpRev.type = 'lowpass'; lpRev.frequency.value = 1150;
      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.42;

      pianoBus.connect(d1);
      pianoBus.connect(d2);
      d1.connect(lpRev);
      d2.connect(lpRev);
      lpRev.connect(wetGain);
      wetGain.connect(this.ctx.destination);
      lpRev.connect(fb1); fb1.connect(d2);
      lpRev.connect(fb2); fb2.connect(d1);

      this.pianoBus = pianoBus;
    }

    setMuted(m) {
      this.muted = m;
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (this.windGain) this.windGain.gain.setTargetAtTime(m ? 0 : 0.028, now, 0.15);
      if (this.waterGain) this.waterGain.gain.setTargetAtTime(0, now, 0.15);
      if (this.pianoBus) this.pianoBus.gain.setTargetAtTime((m || !this.pianoEnabled) ? 0.0001 : 0.55, now, 0.35);
    }

    setPianoEnabled(enabled) {
      this.pianoEnabled = enabled;
      if (!this.ctx || !this.pianoBus) return;
      const now = this.ctx.currentTime;
      this.pianoBus.gain.setTargetAtTime((this.muted || !enabled) ? 0.0001 : 0.55, now, 0.45);
    }

    // env = { biome: 'forest'|'field'|'village', waterProx: 0..1, nearChurch: bool, onPavedRoad: bool }
    updateAmbience(dt, env) {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const biome = (env && env.biome) || 'field';
      const waterProx = (env && env.waterProx) || 0;

      // 1. Adapt Wind Bed to Biome
      if (this.windFilter && this.windGain) {
        let targetFreq = 460, targetVol = 0.025;
        if (biome === 'forest') {
          targetFreq = 290 + Math.sin(now * 0.25) * 85;
          targetVol = 0.036;
        } else if (biome === 'field') {
          targetFreq = 540 + Math.sin(now * 0.34) * 140;
          targetVol = 0.030;
        } else {
          // Village: softer sheltered breeze
          targetFreq = 390 + Math.sin(now * 0.22) * 70;
          targetVol = 0.018;
        }
        this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.5);
        this.windGain.gain.setTargetAtTime(targetVol, now, 0.5);
      }

      // 2. Flowing Water Bed (babbling/rushing river modulation)
      if (this.waterGain && this.waterFilter) {
        const wVol = waterProx * 0.085;
        const wFreq = 860 + Math.sin(now * 2.1) * 170 + Math.cos(now * 3.7) * 90;
        this.waterFilter.frequency.setTargetAtTime(wFreq, now, 0.15);
        this.waterGain.gain.setTargetAtTime(wVol, now, 0.25);
      }

      // 3. Meadow Crickets / Grasshoppers rhythmic chirps when in Open Fields!
      if (biome === 'field') {
        this.cricketTimer -= dt;
        if (this.cricketTimer <= 0) {
          this.cricketTimer = 0.55 + Math.random() * 1.1;
          if (Math.random() < 0.72) this._playCricketChirp();
        }
      }

      // 4. Distant Slovenian Church Bells when in/near Villages & Churches!
      if (env && env.nearChurch && biome !== 'forest') {
        this.bellTimer -= dt;
        if (this.bellTimer <= 0) {
          this.bellTimer = 18.0 + Math.random() * 22.0;
          this._playDistantChurchBells();
        }
      }

      // 5. Biome-specific ambient wildlife & village life one-shots
      this.eventTimer -= dt;
      if (this.eventTimer <= 0) {
        this.eventTimer = 3.5 + Math.random() * 6.5;
        const r = Math.random();
        if (biome === 'forest') {
          if (r < 0.26) this._playCuckoo();
          else if (r < 0.46) this._playWoodpecker();
          else this._playForestBirdSong();
        } else if (biome === 'field') {
          if (r < 0.65) this._playSkylarkTrill();
          else this._playForestBirdSong();
        } else {
          // Village soundscape!
          if (env && env.onPavedRoad && r < 0.38) this._playDistantCarPass();
          else if (r < 0.65) this._playDistantDogBark();
          else if (r < 0.85) this._playDistantRooster();
          else this._playForestBirdSong();
        }
      }

      // 6. Gentle Minecraft-Style Ambient Lo-Fi Felt Piano (spacious, warm, never intrusive!)
      if (this.pianoEnabled && this.pianoBus) {
        this.pianoTimer -= dt;
        if (this.pianoTimer <= 0) {
          this._playNextLofiPianoPhrase();
        }
      }
    }

    // Warm Felt-Piano Note (fundamental sine + soft detuned triangle + gentle harmonic + felt LPF envelope)
    _playPianoNote(midi, velocity, delayOffset, durSec) {
      if (!this.ctx || !this.pianoBus || this.muted || !this.pianoEnabled) return;
      const t0 = this.ctx.currentTime + (delayOffset || 0);
      const freq = 440 * Math.pow(2, (midi - 69) / 12);
      const dur = durSec || 3.6;

      const drift = (Math.random() - 0.5) * 0.003;

      const osc1 = this.ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq * (1 + drift), t0);

      const osc2 = this.ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * (1 - drift * 0.8), t0);
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.28;

      const osc3 = this.ctx.createOscillator();
      osc3.type = 'sine';
      osc3.frequency.setValueAtTime(freq * 2.0, t0);
      const g3 = this.ctx.createGain();
      g3.gain.value = 0.09;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1450, t0);
      filter.frequency.exponentialRampToValueAtTime(340, t0 + dur * 0.85);
      filter.Q.value = 0.5;

      const env = this.ctx.createGain();
      const peak = (velocity || 0.5) * 0.075;
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(peak, t0 + 0.032);
      env.gain.exponentialRampToValueAtTime(peak * 0.42, t0 + 0.65);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc1.connect(filter);
      osc2.connect(g2); g2.connect(filter);
      osc3.connect(g3); g3.connect(filter);
      filter.connect(env);
      env.connect(this.pianoBus);

      osc1.start(t0); osc2.start(t0); osc3.start(t0);
      osc1.stop(t0 + dur + 0.05);
      osc2.stop(t0 + dur + 0.05);
      osc3.stop(t0 + dur + 0.05);
    }

    // Peaceful C418-inspired pastoral chord progressions & sparse fragile melodies with generous forest silence!
    _playNextLofiPianoPhrase() {
      const progressions = [
        [
          { bass: 53, chord: [60, 64, 67, 72], mel: [76, 74, 72] }, // Fmaj9
          { bass: 48, chord: [55, 62, 64, 71], mel: [74, 72, 67] }, // Cmaj9
          { bass: 57, chord: [60, 64, 67, 71], mel: [72, 76, 74] }, // Am9
          { bass: 55, chord: [59, 62, 64, 67], mel: [71, 69, 67] }  // G6
        ],
        [
          { bass: 50, chord: [57, 60, 64, 69], mel: [72, 74, 76] }, // Dm9
          { bass: 57, chord: [60, 64, 69, 71], mel: [76, 72, 69] }, // Am9
          { bass: 53, chord: [57, 60, 64, 69], mel: [72, 71, 69] }, // Fmaj7
          { bass: 48, chord: [55, 60, 62, 64], mel: [67, 72] }      // Cadd9
        ],
        [
          { bass: 52, chord: [59, 62, 64, 67], mel: [71, 74, 72] }, // Em7
          { bass: 53, chord: [60, 64, 69, 72], mel: [76, 74, 72] }, // Fmaj9
          { bass: 50, chord: [57, 60, 64, 67], mel: [69, 72, 74] }, // Dm11
          { bass: 48, chord: [55, 60, 64, 71], mel: [72, 67] }      // Cmaj7
        ]
      ];

      const prog = progressions[this.pianoProgIdx % progressions.length];
      const bar = prog[this.pianoStepIdx % prog.length];

      this._playPianoNote(bar.bass, 0.62, 0.0, 4.6);
      bar.chord.forEach((m, i) => {
        if (i === 3 && Math.random() < 0.35) return;
        this._playPianoNote(m, 0.44 - i * 0.04, 0.09 + i * 0.09 + Math.random() * 0.03, 4.2);
      });

      if (Math.random() < 0.80) {
        const beat = 1.05 + Math.random() * 0.25;
        bar.mel.forEach((m, idx) => {
          const offset = 1.1 + idx * beat + (Math.random() - 0.5) * 0.08;
          this._playPianoNote(m, 0.50 - idx * 0.05, offset, 3.4);
        });
      }

      this.pianoStepIdx++;
      if (this.pianoStepIdx >= prog.length) {
        this.pianoStepIdx = 0;
        this.pianoProgIdx = (this.pianoProgIdx + 1) % progressions.length;
        this.pianoTimer = 7.5 + Math.random() * 4.5;
      } else {
        this.pianoTimer = 4.4 + Math.random() * 1.1;
      }
    }

    // ---- FOREST SOUNDS ----
    // Iconic European Cuckoo ("cu-ckoo!" descending minor third)
    _playCuckoo() {
      const now = this.ctx.currentTime;
      const notes = [{ f: 698, t: 0, d: 0.16 }, { f: 587, t: 0.26, d: 0.24 }];
      notes.forEach(n => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.f, now + n.t);
        osc.frequency.exponentialRampToValueAtTime(n.f * 0.96, now + n.t + n.d);
        g.gain.setValueAtTime(0.0001, now + n.t);
        g.gain.linearRampToValueAtTime(0.026, now + n.t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(now + n.t); osc.stop(now + n.t + n.d + 0.02);
      });
    }

    // Woodpecker rapid woody drumming on a hollow spruce trunk!
    _playWoodpecker() {
      const now = this.ctx.currentTime;
      const hits = 5 + Math.floor(Math.random() * 4);
      for (let i = 0; i < hits; i++) {
        const t = now + i * 0.062;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420 + (i % 2) * 35, t);
        osc.frequency.exponentialRampToValueAtTime(160, t + 0.035);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.028, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(t); osc.stop(t + 0.045);
      }
    }

    // Melodic forest blackbird / great tit phrase
    _playForestBirdSong() {
      const now = this.ctx.currentTime;
      const baseF = 2100 + Math.random() * 1400;
      const notes = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < notes; i++) {
        const t = now + i * 0.14;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const f0 = baseF * (0.85 + Math.random() * 0.35);
        osc.frequency.setValueAtTime(f0, t);
        osc.frequency.exponentialRampToValueAtTime(f0 * (1.1 + Math.random() * 0.25), t + 0.05);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.86, t + 0.11);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.018, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(t); osc.stop(t + 0.13);
      }
    }

    // ---- FIELD / MEADOW SOUNDS ----
    // Warm summer meadow cricket / grasshopper stridulation
    _playCricketChirp() {
      const now = this.ctx.currentTime;
      const pulses = 3 + Math.floor(Math.random() * 2);
      const freq = 4200 + Math.random() * 600;
      for (let i = 0; i < pulses; i++) {
        const t = now + i * 0.045;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.009, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(t); osc.stop(t + 0.036);
      }
    }

    // Bright sunny meadow skylark cascading trill
    _playSkylarkTrill() {
      const now = this.ctx.currentTime;
      const fBase = 3200 + Math.random() * 900;
      for (let i = 0; i < 6; i++) {
        const t = now + i * 0.068;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(fBase + (i % 2 === 0 ? 450 : -220), t);
        osc.frequency.exponentialRampToValueAtTime(fBase + 200, t + 0.055);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.013, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(t); osc.stop(t + 0.065);
      }
    }

    // ---- VILLAGE SOUNDS ----
    // Distant Slovenian church bells (warm harmonic bronze overtones!)
    _playDistantChurchBells() {
      const now = this.ctx.currentTime;
      const tolls = 2 + Math.floor(Math.random() * 2);
      const bellFreqs = [330, 495, 660, 990]; // rich bronze harmonic partials
      for (let k = 0; k < tolls; k++) {
        const t = now + k * 1.65;
        bellFreqs.forEach((f, idx) => {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f * (k % 2 === 0 ? 1.0 : 0.89), t);
          const amp = 0.014 / (idx + 1);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(amp, t + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2 / (idx * 0.5 + 1));
          osc.connect(g); g.connect(this.ctx.destination);
          osc.start(t); osc.stop(t + 2.3);
        });
      }
    }

    // Subtle distant village dog bark ("woof-woof!")
    _playDistantDogBark() {
      const now = this.ctx.currentTime;
      const barks = 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < barks; i++) {
        const t = now + i * 0.28;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(290 + Math.random() * 60, t);
        osc.frequency.exponentialRampToValueAtTime(165, t + 0.13);
        filter.type = 'bandpass';
        filter.frequency.value = 520;
        filter.Q.value = 1.8;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.018, t + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
        osc.connect(filter); filter.connect(g); g.connect(this.ctx.destination);
        osc.start(t); osc.stop(t + 0.16);
      }
    }

    // Soft distant rural rooster crow
    _playDistantRooster() {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.linearRampToValueAtTime(980, now + 0.16);
      osc.frequency.setValueAtTime(760, now + 0.22);
      osc.frequency.linearRampToValueAtTime(1180, now + 0.42);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.85);
      filter.type = 'bandpass'; filter.frequency.value = 1350; filter.Q.value = 2.4;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.012, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.90);
      osc.connect(filter); filter.connect(g); g.connect(this.ctx.destination);
      osc.start(now); osc.stop(now + 0.94);
    }

    // Soft distant passing car tire/engine whoosh along paved village roads
    _playDistantCarPass() {
      if (!this.noiseBuf) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(180, now);
      filter.frequency.linearRampToValueAtTime(520, now + 1.1);
      filter.frequency.linearRampToValueAtTime(160, now + 2.4);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.026, now + 1.1);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.5);
      src.connect(filter); filter.connect(g); g.connect(this.ctx.destination);
      src.start(now); src.stop(now + 2.6);
    }

    // ---- FOOTSTEPS & CONTROL PUNCH ----
    playFootstep(surfaceType, intensity) {
      if (!this.ctx || !this.noiseBuf || this.muted) return;
      const now = this.ctx.currentTime;
      const vol = (intensity || 0.8) * 0.14;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      let dur = 0.09;
      if (surfaceType === 'paved') {
        filter.type = 'highpass'; filter.frequency.value = 920; dur = 0.055;
      } else if (surfaceType === 'gravel') {
        filter.type = 'bandpass'; filter.frequency.value = 2150; filter.Q.value = 1.1; dur = 0.09;
      } else if (surfaceType === 'thorns' || surfaceType === 'brush') {
        filter.type = 'bandpass'; filter.frequency.value = 1480; filter.Q.value = 0.6; dur = 0.17;
      } else if (surfaceType === 'water') {
        filter.type = 'bandpass'; filter.frequency.value = 1120; filter.Q.value = 0.9; dur = 0.18;
      } else if (surfaceType === 'forest') {
        filter.type = 'lowpass'; filter.frequency.value = 780; dur = 0.10;
      } else {
        // Grass swish
        filter.type = 'bandpass'; filter.frequency.value = 1250; filter.Q.value = 0.55; dur = 0.11;
      }

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol * (surfaceType === 'thorns' ? 1.35 : 1.0), now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now, Math.random() * 1.8, dur + 0.02);
    }

    playControlPunch(isFinish) {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const tones = isFinish ? [1980, 2480, 2960] : [2650, 2650];
      tones.forEach((freq, i) => {
        const t = now + i * 0.12;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.09, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.11);
      });
    }
  }

  window.SoundEngine = SoundEngine;
})();
