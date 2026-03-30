/**
 * Ambient Music Controller
 * Web Audio API with smooth fade-in/out transitions
 */
class MusicController {
    constructor() {
        this.audioEl = document.getElementById('ambient-audio');
        this.toggleBtn = document.getElementById('music-toggle');
        this.iconOff = document.getElementById('music-icon-off');
        this.iconOn = document.getElementById('music-icon-on');
        this.isPlaying = false;
        this.audioContext = null;
        this.gainNode = null;
        this.source = null;
        this.initialized = false;
        this.fadeDuration = 1.0; // seconds

        this.bindEvents();
        this.loadState();
    }

    initAudioContext() {
        if (this.initialized) return;
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        this.gainNode = this.audioContext.createGain();
        this.gainNode.gain.value = 0;
        this.source = this.audioContext.createMediaElementSource(this.audioEl);
        this.source.connect(this.gainNode);
        this.gainNode.connect(this.audioContext.destination);
        this.initialized = true;
    }

    bindEvents() {
        this.toggleBtn.addEventListener('click', () => this.toggle());
    }

    loadState() {
        const saved = localStorage.getItem('portfolio-music-muted');
        // Start muted by default — user must opt in
        this.isPlaying = false;
        this.updateUI();
    }

    saveState() {
        localStorage.setItem('portfolio-music-muted', this.isPlaying ? 'false' : 'true');
    }

    toggle() {
        if (this.isPlaying) {
            this.fadeOut();
        } else {
            this.fadeIn();
        }
    }

    fadeIn() {
        this.initAudioContext();

        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }

        this.audioEl.play().then(() => {
            this.isPlaying = true;
            this.updateUI();
            this.saveState();

            const now = this.audioContext.currentTime;
            this.gainNode.gain.cancelScheduledValues(now);
            this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
            this.gainNode.gain.linearRampToValueAtTime(0.3, now + this.fadeDuration);
        }).catch(err => {
            console.warn('Audio play failed:', err);
        });
    }

    fadeOut() {
        if (!this.initialized) return;

        const now = this.audioContext.currentTime;
        this.gainNode.gain.cancelScheduledValues(now);
        this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
        this.gainNode.gain.linearRampToValueAtTime(0, now + this.fadeDuration);

        setTimeout(() => {
            this.audioEl.pause();
            this.isPlaying = false;
            this.updateUI();
            this.saveState();
        }, this.fadeDuration * 1000);
    }

    updateUI() {
        if (this.isPlaying) {
            this.iconOff.classList.add('hidden');
            this.iconOn.classList.remove('hidden');
            this.toggleBtn.classList.add('playing');
        } else {
            this.iconOff.classList.remove('hidden');
            this.iconOn.classList.add('hidden');
            this.toggleBtn.classList.remove('playing');
        }
    }
}

// Initialize on DOM ready
window.addEventListener('DOMContentLoaded', () => {
    window.musicController = new MusicController();
});
