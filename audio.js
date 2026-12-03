/* Offline, opt-in surf shaped by the wind and the cabin walls. */
(() => {
  'use strict';
  window.CoastalAudio = {
    create() {
      let graph, wind = .85, indoor = false, requested = false, playing = false, request = 0;
      function createGraph() {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) throw new Error('Web Audio unavailable.');
        const context = new AudioContext();
        const master = context.createGain();
        master.gain.value = 0;
        master.connect(context.destination);
        const buffer = context.createBuffer(1, context.sampleRate * 8, context.sampleRate);
        const data = buffer.getChannelData(0);
        let brown = 0;
        for (let i = 0; i < data.length; i++) {
          brown = (brown + (Math.random() * 2 - 1) * .024) / 1.024;
          data[i] = brown * 3.5;
        }
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const low = context.createBiquadFilter(), high = context.createBiquadFilter();
        low.type = 'lowpass';
        high.type = 'highpass';
        high.frequency.value = 100;
        const wave = context.createGain(), lfo = context.createOscillator(), swell = context.createGain();
        lfo.connect(swell);
        swell.connect(wave.gain);
        source.connect(low);
        low.connect(high);
        high.connect(wave);
        wave.connect(master);
        lfo.start();
        source.start();
        return { context, master, low, wave, lfo, swell };
      }
      function applyMood(immediate = false) {
        const { context, low, wave, lfo, swell } = graph;
        const now = context.currentTime;
        const cutoff = indoor ? 380 + wind * 120 : 750 + wind * 550;
        const gain = (indoor ? .16 : .26) * (.65 + wind * .45);
        for (const [parameter, value, time] of [
          [low.frequency, cutoff, .35],
          [wave.gain, gain, .35],
          [swell.gain, gain * .72, .35],
          [lfo.frequency, .08 + wind * .04, .5]
        ]) {
          if (immediate) parameter.value = value;
          else parameter.setTargetAtTime(value, now, time);
        }
      }
      function sync(nextWind, nextIndoor) {
        if (wind === nextWind && indoor === nextIndoor) return;
        wind = nextWind;
        indoor = nextIndoor;
        if (graph) applyMood();
      }
      function setPlaying(value) {
        playing = value;
        if (graph) graph.master.gain.setTargetAtTime(value ? .55 : 0, graph.context.currentTime, .6);
      }
      async function toggle(nextWind, nextIndoor) {
        sync(nextWind, nextIndoor);
        requested = !requested;
        const currentRequest = ++request;
        if (!requested) {
          setPlaying(false);
          return false;
        }
        try {
          if (!graph) {
            graph = createGraph();
            applyMood(true);
          }
          if (graph.context.state !== 'running') await graph.context.resume();
          if (currentRequest === request) setPlaying(true);
        } catch (error) {
          if (currentRequest === request) {
            requested = false;
            setPlaying(false);
            throw error;
          }
        }
        return playing;
      }
      return { toggle, sync };
    }
  };
})();
