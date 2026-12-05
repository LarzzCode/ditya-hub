import React from 'react';
import type { WeatherSceneKind } from '../lib/commuteWeather';

interface WeatherIconProps {
  scene: WeatherSceneKind;
  size?: number;
  animated?: boolean;
  className?: string;
}

const SUN_RAY_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

const CloudShape: React.FC<{ fill?: string; stroke?: string; className?: string }> = ({
  fill = '#CBD5E1',
  stroke = '#94A3B8',
  className,
}) => (
  <path
    className={className}
    d="M15.5 31.5H33.5C37.1 31.5 40 28.7 40 25.2C40 21.9 37.5 19.2 34.3 18.9C33.4 14.3 29.4 11 24.5 11C19.8 11 15.9 14.1 14.7 18.4C11.4 18.8 9 21.5 9 24.8C9 28.5 11.9 31.5 15.5 31.5Z"
    fill={fill}
    stroke={stroke}
    strokeWidth="1.4"
    strokeLinejoin="round"
  />
);

export const WeatherIcon: React.FC<WeatherIconProps> = ({
  scene,
  size = 40,
  animated = true,
  className = '',
}) => {
  const animClass = animated ? 'wx-icon-anim' : 'wx-icon-static';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={`wx-svg ${animClass} ${className}`.trim()}
    >
      {scene === 'clear-day' ? (
        <g>
          <g className="wx-sun-rays">
            {SUN_RAY_ANGLES.map((deg) => (
              <line
                key={deg}
                x1="24"
                y1="5.5"
                x2="24"
                y2="9.5"
                stroke="#F59E0B"
                strokeWidth="2.4"
                strokeLinecap="round"
                transform={`rotate(${deg} 24 24)`}
              />
            ))}
          </g>
          <circle cx="24" cy="24" r="9.5" fill="#FBBF24" stroke="#F59E0B" strokeWidth="1.6" />
        </g>
      ) : null}

      {scene === 'clear-night' ? (
        <g>
          <path
            className="wx-moon-glow"
            d="M30.8 29.2C24.9 29.2 20.1 24.4 20.1 18.5C20.1 15.8 21.1 13.3 22.8 11.4C16.8 12.1 12.2 17.2 12.2 23.4C12.2 30.1 17.6 35.5 24.3 35.5C29.4 35.5 33.8 32.3 35.5 27.8C34.1 28.7 32.5 29.2 30.8 29.2Z"
            fill="#C4B5FD"
            stroke="#8B5CF6"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle className="wx-star-twinkle" cx="35" cy="14" r="1.8" fill="#E0E7FF" />
          <circle className="wx-star-twinkle wx-delay-1" cx="39.5" cy="20" r="1.2" fill="#C4B5FD" />
          <circle className="wx-star-twinkle wx-delay-2" cx="29" cy="10" r="1.1" fill="#E0E7FF" />
        </g>
      ) : null}

      {scene === 'partly-cloudy-day' ? (
        <g>
          <g className="wx-sun-rays" style={{ transformOrigin: '16px 17px' }}>
            {SUN_RAY_ANGLES.map((deg) => (
              <line
                key={deg}
                x1="16"
                y1="6.5"
                x2="16"
                y2="9.2"
                stroke="#F59E0B"
                strokeWidth="2"
                strokeLinecap="round"
                transform={`rotate(${deg} 16 17)`}
              />
            ))}
          </g>
          <circle cx="16" cy="17" r="6.2" fill="#FBBF24" stroke="#F59E0B" strokeWidth="1.4" />
          <g className="wx-cloud-drift" transform="translate(2 3)">
            <CloudShape fill="#E2E8F0" stroke="#94A3B8" />
          </g>
        </g>
      ) : null}

      {scene === 'partly-cloudy-night' ? (
        <g>
          <path
            d="M21 21C17.4 21 14.5 18.1 14.5 14.5C14.5 12.8 15.1 11.3 16.2 10.1C12.5 10.6 9.6 13.7 9.6 17.5C9.6 21.6 12.9 25 17 25C20.1 25 22.8 23.1 23.9 20.3C23 20.7 22 21 21 21Z"
            fill="#C4B5FD"
            stroke="#8B5CF6"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <circle className="wx-star-twinkle" cx="35" cy="11.5" r="1.4" fill="#DDD6FE" />
          <g className="wx-cloud-drift" transform="translate(2 3)">
            <CloudShape fill="#CBD5E1" stroke="#64748B" />
          </g>
        </g>
      ) : null}

      {scene === 'cloudy' ? (
        <g>
          <g className="wx-cloud-drift-back" transform="translate(-3 -3) scale(0.84)">
            <CloudShape fill="#94A3B8" stroke="#64748B" />
          </g>
          <g className="wx-cloud-drift" transform="translate(2 3)">
            <CloudShape fill="#CBD5E1" stroke="#94A3B8" />
          </g>
        </g>
      ) : null}

      {scene === 'fog' ? (
        <g>
          <g className="wx-cloud-drift" transform="translate(0 -3)">
            <CloudShape fill="#CBD5E1" stroke="#94A3B8" />
          </g>
          <line className="wx-fog-line" x1="10" y1="33" x2="36" y2="33" stroke="#94A3B8" strokeWidth="2.4" strokeLinecap="round" />
          <line className="wx-fog-line wx-delay-1" x1="14" y1="38.5" x2="39" y2="38.5" stroke="#64748B" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      ) : null}

      {scene === 'drizzle' ? (
        <g>
          <g className="wx-cloud-drift" transform="translate(0 -3)">
            <CloudShape fill="#CBD5E1" stroke="#64748B" />
          </g>
          <line className="wx-drizzle-drop" x1="16" y1="32" x2="14.5" y2="37" stroke="#60A5FA" strokeWidth="2.2" strokeLinecap="round" />
          <line className="wx-drizzle-drop wx-delay-1" x1="24" y1="33.5" x2="22.5" y2="38.5" stroke="#93C5FD" strokeWidth="2.2" strokeLinecap="round" />
          <line className="wx-drizzle-drop wx-delay-2" x1="32" y1="32" x2="30.5" y2="37" stroke="#60A5FA" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      ) : null}

      {scene === 'rain' ? (
        <g>
          <g className="wx-cloud-drift" transform="translate(0 -4)">
            <CloudShape fill="#94A3B8" stroke="#475569" />
          </g>
          <line className="wx-rain-drop" x1="15" y1="31" x2="12.5" y2="40" stroke="#3B82F6" strokeWidth="2.5" strokeLinecap="round" />
          <line className="wx-rain-drop wx-delay-1" x1="22" y1="32.5" x2="19.5" y2="41.5" stroke="#60A5FA" strokeWidth="2.5" strokeLinecap="round" />
          <line className="wx-rain-drop wx-delay-2" x1="29" y1="31" x2="26.5" y2="40" stroke="#3B82F6" strokeWidth="2.5" strokeLinecap="round" />
          <line className="wx-rain-drop wx-delay-1" x1="35" y1="32" x2="32.5" y2="41" stroke="#60A5FA" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      ) : null}

      {scene === 'thunderstorm' ? (
        <g>
          <g className="wx-cloud-drift" transform="translate(0 -4)">
            <CloudShape fill="#64748B" stroke="#334155" />
          </g>
          <polygon
            className="wx-bolt-flash"
            points="25,27 20,35.5 24,35.5 21.5,43 30,33.5 25.5,33.5"
            fill="#FACC15"
            stroke="#CA8A04"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <line className="wx-rain-drop" x1="14.5" y1="32" x2="12.5" y2="39.5" stroke="#60A5FA" strokeWidth="2.2" strokeLinecap="round" />
          <line className="wx-rain-drop wx-delay-2" x1="34.5" y1="32" x2="32.5" y2="39.5" stroke="#60A5FA" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      ) : null}
    </svg>
  );
};
