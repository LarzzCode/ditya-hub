import React, { memo } from 'react';
import type { SkyAtmosphereState } from '../lib/skyAtmosphere';

interface LiveSkyAtmosphereProps {
  atmosphere: SkyAtmosphereState;
}

const STAR_SEEDS: ReadonlyArray<{
  left: string;
  top: string;
  size: number;
  delay: string;
  duration: string;
}> = [
  { left: '6%', top: '7%', size: 2, delay: '0s', duration: '3.2s' },
  { left: '12%', top: '16%', size: 2.5, delay: '0.7s', duration: '4.1s' },
  { left: '18%', top: '5%', size: 1.8, delay: '1.3s', duration: '3.5s' },
  { left: '25%', top: '12%', size: 3, delay: '0.4s', duration: '4.6s' },
  { left: '31%', top: '21%', size: 2, delay: '1.9s', duration: '3.8s' },
  { left: '37%', top: '8%', size: 2.2, delay: '0.9s', duration: '4.3s' },
  { left: '43%', top: '15%', size: 1.8, delay: '2.1s', duration: '3.4s' },
  { left: '49%', top: '4%', size: 2.6, delay: '0.2s', duration: '4.8s' },
  { left: '55%', top: '19%', size: 2, delay: '1.5s', duration: '3.9s' },
  { left: '61%', top: '10%', size: 2.8, delay: '0.6s', duration: '4.4s' },
  { left: '67%', top: '6%', size: 1.8, delay: '2.4s', duration: '3.3s' },
  { left: '72%', top: '17%', size: 2.2, delay: '1.1s', duration: '4.0s' },
  { left: '78%', top: '24%', size: 2, delay: '0.3s', duration: '3.7s' },
  { left: '84%', top: '9%', size: 2.6, delay: '1.7s', duration: '4.5s' },
  { left: '90%', top: '14%', size: 2, delay: '0.8s', duration: '3.6s' },
  { left: '94%', top: '22%', size: 1.8, delay: '2.0s', duration: '4.2s' },
  { left: '9%', top: '28%', size: 1.8, delay: '1.4s', duration: '3.9s' },
  { left: '21%', top: '31%', size: 2.4, delay: '0.5s', duration: '4.7s' },
  { left: '46%', top: '27%', size: 2, delay: '1.8s', duration: '3.5s' },
  { left: '64%', top: '29%', size: 2.2, delay: '0.1s', duration: '4.1s' },
  { left: '76%', top: '33%', size: 1.8, delay: '1.2s', duration: '3.6s' },
  { left: '88%', top: '30%', size: 2.4, delay: '2.3s', duration: '4.4s' },
];

const RAIN_SEEDS: ReadonlyArray<{
  left: string;
  delay: string;
  duration: string;
  height: number;
}> = [
  { left: '4%', delay: '0s', duration: '0.95s', height: 28 },
  { left: '9%', delay: '0.35s', duration: '1.1s', height: 34 },
  { left: '13%', delay: '0.72s', duration: '0.9s', height: 26 },
  { left: '17%', delay: '0.18s', duration: '1.05s', height: 32 },
  { left: '21%', delay: '0.54s', duration: '1.15s', height: 30 },
  { left: '25%', delay: '0.88s', duration: '0.92s', height: 24 },
  { left: '29%', delay: '0.12s', duration: '1.08s', height: 36 },
  { left: '34%', delay: '0.46s', duration: '0.98s', height: 28 },
  { left: '38%', delay: '0.79s', duration: '1.12s', height: 34 },
  { left: '42%', delay: '0.24s', duration: '0.94s', height: 26 },
  { left: '47%', delay: '0.61s', duration: '1.04s', height: 32 },
  { left: '51%', delay: '0.07s', duration: '1.16s', height: 28 },
  { left: '56%', delay: '0.41s', duration: '0.96s', height: 34 },
  { left: '60%', delay: '0.83s', duration: '1.07s', height: 26 },
  { left: '64%', delay: '0.29s', duration: '1.14s', height: 32 },
  { left: '68%', delay: '0.66s', duration: '0.93s', height: 30 },
  { left: '72%', delay: '0.15s', duration: '1.09s', height: 36 },
  { left: '76%', delay: '0.52s', duration: '0.97s', height: 26 },
  { left: '80%', delay: '0.86s', duration: '1.11s', height: 32 },
  { left: '84%', delay: '0.21s', duration: '0.91s', height: 28 },
  { left: '88%', delay: '0.58s', duration: '1.06s', height: 34 },
  { left: '91%', delay: '0.37s', duration: '1.13s', height: 26 },
  { left: '95%', delay: '0.74s', duration: '0.95s', height: 30 },
  { left: '98%', delay: '0.09s', duration: '1.03s', height: 28 },
];

const LiveSkyAtmosphereInner: React.FC<LiveSkyAtmosphereProps> = ({ atmosphere }) => {
  if (!atmosphere.active) return null;

  return (
    <div
      className="dh-sky-backdrop"
      data-mood={atmosphere.mood}
      aria-hidden="true"
    >
      <div className="dh-sky-gradient" />

      {atmosphere.hasSunHalo ? <div className="dh-sky-celestial-sun" /> : null}

      {atmosphere.hasStars ? (
        <>
          <div className="dh-sky-moon">
            <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
              <path
                d="M27.8 25.4A12.2 12.2 0 0114.6 8.2a12.8 12.8 0 1015.4 17.2z"
                fill="currentColor"
                opacity="0.82"
              />
            </svg>
          </div>
          <div className="dh-sky-stars">
            {STAR_SEEDS.map((star, idx) => (
              <span
                key={idx}
                className="dh-sky-star"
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
        </>
      ) : null}

      {atmosphere.hasClouds ? (
        <>
          <div className="dh-sky-cloud dh-sky-cloud-1" />
          <div className="dh-sky-cloud dh-sky-cloud-2" />
          <div className="dh-sky-cloud dh-sky-cloud-3" />
        </>
      ) : null}

      {atmosphere.hasRain ? (
        <div className="dh-sky-rain-layer">
          {RAIN_SEEDS.map((drop, idx) => (
            <span
              key={idx}
              className="dh-sky-drop"
              style={{
                left: drop.left,
                height: `${drop.height}px`,
                animationDelay: drop.delay,
                animationDuration: drop.duration,
              }}
            />
          ))}
        </div>
      ) : null}

      {atmosphere.hasStorm ? <div className="dh-sky-lightning-flash" /> : null}
    </div>
  );
};

export const LiveSkyAtmosphere = memo(LiveSkyAtmosphereInner);
