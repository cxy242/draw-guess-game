"""Render the Atlas Lunae celesta and air stem. Requires NumPy, SciPy and FFmpeg."""

from pathlib import Path
import subprocess

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

RATE = 48000
LENGTH = 23.2
DESTINATION = Path(__file__).with_name('atlas-celesta.mp3')


def note(frequency, length):
    time = np.arange(round(length * RATE)) / RATE
    envelope = (1 - np.exp(-time / .010)) * np.exp(-time / (length * .42))
    fundamental = .78 * np.sin(2 * np.pi * frequency * time)
    harmonic = .22 * np.sin(2 * np.pi * frequency * 2.001 * time) * np.exp(-time * 3.5)
    tail = np.minimum(1, (length - time) / .18)
    return (fundamental + harmonic) * envelope * tail


def place(track, audio, start, db, pan):
    offset = round(start * RATE)
    direction = np.array([np.cos(pan * np.pi / 2), np.sin(pan * np.pi / 2)])
    track[offset:offset + len(audio)] += audio[:, None] * direction * 10 ** (db / 20)


def main():
    stem = np.zeros((round(LENGTH * RATE), 2))
    for time, hz, pan in [(16.75, 1046.50, .27), (17.20, 1174.66, .36),
                          (17.65, 1318.51, .45), (18.08, 1567.98, .54)]:
        place(stem, note(hz, .69), time, -20, pan)

    chord = [(0, 523.25, .32), (.018, 783.99, .65), (.037, 1046.50, .44),
             (.055, 1318.51, .55), (.074, 1975.53, .71)]
    for delay, hz, pan in chord:
        place(stem, note(hz, 1.05), 18.50 + delay, -22, pan)
    for delay, hz, pan in [(0, 1046.50, .43), (.023, 1567.98, .60)]:
        place(stem, note(hz, .92), 20.25 + delay, -22, pan)

    random = np.random.default_rng(1958)
    air = random.standard_normal(round(1.6 * RATE))
    air = sosfilt(butter(3, [1350, 4150], fs=RATE, btype='bandpass', output='sos'), air)
    air = air / np.max(np.abs(air)) * np.sin(np.linspace(0, np.pi, len(air))) ** 2
    place(stem, air, 17.60, -38, .56)

    # A 2.2-second light stereo hall return belongs to the new stem only.
    impulse_time = np.arange(round(2.2 * RATE)) / RATE
    for channel, predelay in enumerate([.027, .035]):
        impulse = random.normal(0, 1, len(impulse_time))
        impulse = sosfilt(butter(2, [360, 6800], fs=RATE, btype='bandpass', output='sos'), impulse)
        impulse[impulse_time < predelay] = 0
        impulse *= np.exp(-3.9 * impulse_time) * np.minimum(1, (2.2 - impulse_time) / .2)
        impulse /= np.linalg.norm(impulse)
        stem[:, channel] += .17 * fftconvolve(stem[:, channel], impulse)[:len(stem)]

    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2',
                    '-i', 'pipe:0', '-c:a', 'libmp3lame', '-q:a', '4', str(DESTINATION)],
                   input=stem.astype('<f4').tobytes(), check=True)


if __name__ == '__main__':
    main()
