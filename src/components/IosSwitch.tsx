import React, { useId } from 'react';
import { triggerTaptic } from '../lib/tapticEngine';

export interface IosSwitchProps {
  id?: string;
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  className?: string;
}

/**
 * Accessible iOS 27 spring capsule toggle built on a native checkbox with the `switch` attribute
 * so Safari iOS fires physical Taptic haptics while Chromium/Firefox render the spring track.
 */
export function IosSwitch({
  id,
  label,
  description,
  checked,
  disabled = false,
  onChange,
  className = '',
}: IosSwitchProps) {
  const autoId = useId();
  const inputId = id || `ios-sw-${autoId}`;
  const descId = description ? `${inputId}-desc` : undefined;
  const nativeSwitchAttr = { switch: '' } as unknown as React.InputHTMLAttributes<HTMLInputElement>;

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    triggerTaptic('tap');
    onChange(event.target.checked);
  };

  return (
    <label
      htmlFor={inputId}
      className={`ios-switch-row ${disabled ? 'is-disabled' : ''} ${className}`.trim()}
    >
      <span className="ios-switch-copy">
        <span className="ios-switch-label">{label}</span>
        {description ? (
          <span id={descId} className="ios-switch-desc">
            {description}
          </span>
        ) : null}
      </span>

      <span className="ios-switch-shell">
        <input
          {...nativeSwitchAttr}
          id={inputId}
          type="checkbox"
          role="switch"
          className="ios-switch-native"
          checked={checked}
          disabled={disabled}
          aria-describedby={descId}
          onChange={handleChange}
        />
        <span className="ios-switch-track" aria-hidden="true">
          <span className="ios-switch-thumb" />
        </span>
      </span>
    </label>
  );
}
