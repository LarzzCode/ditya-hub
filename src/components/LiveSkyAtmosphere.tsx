import React, { memo } from 'react';
import type { SkyAtmosphereState } from '../lib/skyAtmosphere';

interface LiveSkyAtmosphereProps {
  atmosphere: SkyAtmosphereState;
  liteMode?: boolean;
}

const STAR_SEEDS: ReadonlyArray<{
  left: string;
  top: string;
  size: number;
  delay: string;
  duration: string;
  sparkle?: boolean;
}> = [
  { left: '4%', top: '6%', size: 2, delay: '0s', duration: '3.1s' },
  { left: '9%', top: '18%', size: 2.8, delay: '0.6s', duration: '3.9s', sparkle: true },
  { left: '14%', top: '4%', size: 1.8, delay: '1.2s', duration: '3.4s' },
  { left: '19%', top: '13%', size: 2.4, delay: '0.3s', duration: '4.4s' },
  { left: '24%', top: '24%', size: 1.8, delay: '1.8s', duration: '3.7s' },
  { left: '29%', top: '7%', size: 3.1, delay: '0.9s', duration: '4.2s', sparkle: true },
  { left: '34%', top: '16%', size: 2.1, delay: '2.0s', duration: '3.3s' },
  { left: '39%', top: '3%', size: 2.5, delay: '0.2s', duration: '4.7s' },
  { left: '44%', top: '21%', size: 1.9, delay: '1.4s', duration: '3.8s' },
  { left: '49%', top: '10%', size: 2.7, delay: '0.5s', duration: '4.3s' },
  { left: '54%', top: '5%', size: 3.2, delay: '2.3s', duration: '3.5s', sparkle: true },
  { left: '59%', top: '19%', size: 2, delay: '1.0s', duration: '4.0s' },
  { left: '64%', top: '8%', size: 2.2, delay: '0.4s', duration: '3.6s' },
  { left: '69%', top: '25%', size: 1.8, delay: '1.7s', duration: '4.5s' },
  { left: '74%', top: '12%', size: 2.9, delay: '0.7s', duration: '3.2s', sparkle: true },
  { left: '79%', top: '6%', size: 2.1, delay: '2.1s', duration: '4.1s' },
  { left: '84%', top: '17%', size: 2.4, delay: '1.1s', duration: '3.9s' },
  { left: '89%', top: '9%', size: 2, delay: '0.1s', duration: '4.6s' },
  { left: '94%', top: '20%', size: 2.8, delay: '1.5s', duration: '3.4s', sparkle: true },
  { left: '97%', top: '7%', size: 1.8, delay: '2.4s', duration: '4.2s' },
  { left: '6%', top: '31%', size: 1.8, delay: '1.3s', duration: '3.8s' },
  { left: '12%', top: '38%', size: 2.2, delay: '0.4s', duration: '4.3s' },
  { left: '18%', top: '29%', size: 2.5, delay: '1.9s', duration: '3.5s' },
  { left: '27%', top: '35%', size: 1.9, delay: '0.8s', duration: '4.0s' },
  { left: '36%', top: '30%', size: 2.3, delay: '2.2s', duration: '3.7s' },
  { left: '43%', top: '40%', size: 1.8, delay: '0.6s', duration: '4.4s' },
  { left: '51%', top: '33%', size: 2.6, delay: '1.6s', duration: '3.6s' },
  { left: '58%', top: '42%', size: 1.9, delay: '0.2s', duration: '4.1s' },
  { left: '66%', top: '34%', size: 2.2, delay: '2.5s', duration: '3.3s' },
  { left: '72%', top: '41%', size: 3.0, delay: '1.0s', duration: '4.5s', sparkle: true },
  { left: '81%', top: '32%', size: 2.0, delay: '0.3s', duration: '3.8s' },
  { left: '88%', top: '37%', size: 2.4, delay: '1.8s', duration: '4.2s' },
  { left: '95%', top: '34%', size: 1.8, delay: '0.9s', duration: '3.5s' },
  { left: '8%', top: '48%', size: 1.6, delay: '2.0s', duration: '4.6s' },
  { left: '22%', top: '52%', size: 1.8, delay: '0.5s', duration: '3.9s' },
  { left: '33%', top: '47%', size: 1.7, delay: '1.4s', duration: '4.3s' },
  { left: '47%', top: '54%', size: 1.9, delay: '2.3s', duration: '3.7s' },
  { left: '63%', top: '50%', size: 1.6, delay: '0.7s', duration: '4.4s' },
  { left: '77%', top: '53%', size: 1.8, delay: '1.2s', duration: '3.6s' },
  { left: '92%', top: '49%', size: 1.7, delay: '2.1s', duration: '4.0s' },
];

const SHOOTING_STAR_SEEDS: ReadonlyArray<{
  left: string;
  top: string;
  delay: string;
  duration: string;
  width: number;
}> = [
  { left: '74%', top: '8%', delay: '1.2s', duration: '7.8s', width: 112 },
  { left: '42%', top: '14%', delay: '4.8s', duration: '9.4s', width: 92 },
  { left: '90%', top: '22%', delay: '7.6s', duration: '11.2s', width: 104 },
];

const MOTE_SEEDS: ReadonlyArray<{
  left: string;
  top: string;
  size: number;
  delay: string;
  duration: string;
}> = [
  { left: '8%', top: '22%', size: 5, delay: '0s', duration: '11s' },
  { left: '16%', top: '42%', size: 7, delay: '1.8s', duration: '14s' },
  { left: '24%', top: '18%', size: 4, delay: '3.1s', duration: '10s' },
  { left: '32%', top: '56%', size: 6, delay: '0.9s', duration: '13s' },
  { left: '41%', top: '28%', size: 8, delay: '2.4s', duration: '15s' },
  { left: '49%', top: '62%', size: 5, delay: '4.2s', duration: '12s' },
  { left: '57%', top: '20%', size: 6, delay: '1.2s', duration: '14.5s' },
  { left: '64%', top: '46%', size: 4, delay: '3.6s', duration: '11.5s' },
  { left: '72%', top: '16%', size: 7, delay: '0.4s', duration: '13.5s' },
  { left: '79%', top: '38%', size: 5, delay: '2.9s', duration: '12.5s' },
  { left: '86%', top: '26%', size: 6, delay: '1.5s', duration: '14s' },
  { left: '92%', top: '52%', size: 4, delay: '3.8s', duration: '10.5s' },
  { left: '13%', top: '68%', size: 6, delay: '2.1s', duration: '15.5s' },
  { left: '68%', top: '66%', size: 5, delay: '4.5s', duration: '13s' },
];

const RAIN_FOREGROUND_SEEDS: ReadonlyArray<{
  left: string;
  delay: string;
  duration: string;
  height: number;
}> = [
  { left: '3%', delay: '0s', duration: '0.78s', height: 34 },
  { left: '7%', delay: '0.32s', duration: '0.86s', height: 40 },
  { left: '11%', delay: '0.64s', duration: '0.74s', height: 30 },
  { left: '15%', delay: '0.16s', duration: '0.82s', height: 38 },
  { left: '19%', delay: '0.48s', duration: '0.9s', height: 34 },
  { left: '23%', delay: '0.8s', duration: '0.76s', height: 32 },
  { left: '27%', delay: '0.12s', duration: '0.88s', height: 42 },
  { left: '31%', delay: '0.44s', duration: '0.8s', height: 34 },
  { left: '36%', delay: '0.72s', duration: '0.85s', height: 40 },
  { left: '40%', delay: '0.24s', duration: '0.75s', height: 30 },
  { left: '44%', delay: '0.56s', duration: '0.84s', height: 38 },
  { left: '48%', delay: '0.08s', duration: '0.92s', height: 34 },
  { left: '53%', delay: '0.38s', duration: '0.79s', height: 40 },
  { left: '57%', delay: '0.7s', duration: '0.86s', height: 32 },
  { left: '61%', delay: '0.22s', duration: '0.9s', height: 38 },
  { left: '65%', delay: '0.54s', duration: '0.74s', height: 34 },
  { left: '70%', delay: '0.14s', duration: '0.87s', height: 42 },
  { left: '74%', delay: '0.46s', duration: '0.81s', height: 30 },
  { left: '78%', delay: '0.78s', duration: '0.89s', height: 38 },
  { left: '82%', delay: '0.2s', duration: '0.73s', height: 34 },
  { left: '86%', delay: '0.52s', duration: '0.84s', height: 40 },
  { left: '90%', delay: '0.3s', duration: '0.91s', height: 32 },
  { left: '94%', delay: '0.66s', duration: '0.77s', height: 36 },
  { left: '98%', delay: '0.06s', duration: '0.83s', height: 34 },
];

const RAIN_BACKGROUND_SEEDS: ReadonlyArray<{
  left: string;
  delay: string;
  duration: string;
  height: number;
}> = [
  { left: '5%', delay: '0.4s', duration: '1.35s', height: 20 },
  { left: '10%', delay: '0.9s', duration: '1.48s', height: 24 },
  { left: '16%', delay: '0.15s', duration: '1.3s', height: 18 },
  { left: '22%', delay: '0.65s', duration: '1.42s', height: 22 },
  { left: '28%', delay: '1.1s', duration: '1.38s', height: 20 },
  { left: '33%', delay: '0.25s', duration: '1.52s', height: 24 },
  { left: '39%', delay: '0.75s', duration: '1.32s', height: 18 },
  { left: '45%', delay: '0.05s', duration: '1.45s', height: 22 },
  { left: '51%', delay: '0.55s', duration: '1.36s', height: 20 },
  { left: '56%', delay: '1.05s', duration: '1.5s', height: 24 },
  { left: '62%', delay: '0.3s', duration: '1.34s', height: 18 },
  { left: '68%', delay: '0.8s', duration: '1.44s', height: 22 },
  { left: '73%', delay: '0.2s', duration: '1.39s', height: 20 },
  { left: '79%', delay: '0.7s', duration: '1.47s', height: 24 },
  { left: '84%', delay: '0.1s', duration: '1.31s', height: 18 },
  { left: '89%', delay: '0.6s', duration: '1.43s', height: 22 },
  { left: '93%', delay: '1.0s', duration: '1.37s', height: 20 },
  { left: '97%', delay: '0.35s', duration: '1.49s', height: 22 },
];

const LiveSkyAtmosphereInner: React.FC<LiveSkyAtmosphereProps> = ({ atmosphere, liteMode }) => {
  if (!atmosphere.active) return null;

  const isLite =
    liteMode ??
    (typeof document !== 'undefined' &&
      document.documentElement?.getAttribute('data-perf') === 'lite');

  if (isLite) {
    return (
      <div
        className="dh-sky-backdrop"
        data-mood={atmosphere.mood}
        data-lite="true"
        aria-hidden="true"
      >
        <div className="dh-sky-gradient" />
      </div>
    );
  }

  return (
    <div
      className="dh-sky-backdrop"
      data-mood={atmosphere.mood}
      aria-hidden="true"
    >
      <div className="dh-sky-gradient" />

      {/* Dual atmospheric aurora/sky ribbons for continuous volumetric motion */}
      <div className="dh-sky-aurora dh-sky-aurora-a" />
      <div className="dh-sky-aurora dh-sky-aurora-b" />

      {atmosphere.hasSunHalo ? (
        <>
          <div className="dh-sky-celestial-sun" />
          <div className="dh-sky-sun-rays" />
          <div className="dh-sky-motes">
            {MOTE_SEEDS.map((mote, idx) => (
              <span
                key={idx}
                className="dh-sky-mote"
                style={{
                  left: mote.left,
                  top: mote.top,
                  width: `${mote.size}px`,
                  height: `${mote.size}px`,
                  animationDelay: mote.delay,
                  animationDuration: mote.duration,
                }}
              />
            ))}
          </div>
        </>
      ) : null}

      {atmosphere.hasStars ? (
        <>
          <div className="dh-sky-moon-halo" />
          <div className="dh-sky-moon">
            <svg width="46" height="46" viewBox="0 0 42 42" fill="none">
              <path
                d="M27.8 25.4A12.2 12.2 0 0114.6 8.2a12.8 12.8 0 1015.4 17.2z"
                fill="currentColor"
                opacity="0.9"
              />
            </svg>
          </div>
          <div className="dh-sky-stars">
            {STAR_SEEDS.map((star, idx) => (
              <span
                key={idx}
                className={star.sparkle ? 'dh-sky-star dh-sky-star-sparkle' : 'dh-sky-star'}
                style={{
                  left: star.left,
                  top: star.top,
                  width: `${star.size}px`,
                  height: `${star.size}px`,
                  animationDelay: star.delay,
                  animationDuration: star.duration,
                }}
              />
            ))}
          </div>
          <div className="dh-sky-shooting-layer">
            {SHOOTING_STAR_SEEDS.map((meteor, idx) => (
              <span
                key={idx}
                className="dh-sky-shooting-star"
                style={{
                  left: meteor.left,
                  top: meteor.top,
                  width: `${meteor.width}px`,
                  animationDelay: meteor.delay,
                  animationDuration: meteor.duration,
                }}
              />
            ))}
          </div>
        </>
      ) : null}

      {atmosphere.hasClouds ? (
        <div className="dh-sky-clouds-layer">
          <div className="dh-sky-cloud dh-sky-cloud-1" />
          <div className="dh-sky-cloud dh-sky-cloud-2" />
          <div className="dh-sky-cloud dh-sky-cloud-3" />
          <div className="dh-sky-cloud dh-sky-cloud-4" />
          <div className="dh-sky-cloud dh-sky-cloud-5" />
          <div className="dh-sky-cloud dh-sky-cloud-6" />
        </div>
      ) : null}

      {atmosphere.hasRain ? (
        <>
          <div className="dh-sky-rain-layer dh-sky-rain-bg">
            {RAIN_BACKGROUND_SEEDS.map((drop, idx) => (
              <span
                key={idx}
                className="dh-sky-drop dh-sky-drop-bg"
                style={{
                  left: drop.left,
                  height: `${drop.height}px`,
                  animationDelay: drop.delay,
                  animationDuration: drop.duration,
                }}
              />
            ))}
          </div>
          <div className="dh-sky-rain-layer dh-sky-rain-fg">
            {RAIN_FOREGROUND_SEEDS.map((drop, idx) => (
              <span
                key={idx}
                className="dh-sky-drop dh-sky-drop-fg"
                style={{
                  left: drop.left,
                  height: `${drop.height}px`,
                  animationDelay: drop.delay,
                  animationDuration: drop.duration,
                }}
              />
            ))}
          </div>
          <div className="dh-sky-mist dh-sky-mist-1" />
          <div className="dh-sky-mist dh-sky-mist-2" />
        </>
      ) : null}

      {atmosphere.hasStorm ? (
        <>
          <div className="dh-sky-lightning-flash" />
          <div className="dh-sky-lightning-flash dh-sky-lightning-flash-alt" />
        </>
      ) : null}
    </div>
  );
};

export const LiveSkyAtmosphere = memo(LiveSkyAtmosphereInner);
