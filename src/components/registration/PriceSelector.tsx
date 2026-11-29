// Price Selector Component - Variable pricing for registrations
'use client';

import { useState, useCallback, useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { RegistrationType } from '@/lib/registration/types';

interface PriceSelectorProps {
  registrationType: RegistrationType;
  value: number;
  onChange: (value: number) => void;
  minimum?: number;
  maximum?: number;
  showTelugu?: boolean;
}

const PRICE_CONFIG = {
  normal: {
    min: 300,
    midPoint: 10000, // 75% of slider = ₹10,000
    midPercent: 75, // Position of midPoint on slider
    max: 100000,
    default: 300,
    stepLow: 25, // Step size for amounts below midPoint
    stepHigh: 1000, // Step size for amounts above midPoint
    label: 'Registration Amount',
    labelTe: '',
    description: 'Minimum ₹300, You can contribute more if you wish',
    descriptionTe: 'కనీసం ₹300, మీరు కావాలనుకుంటే మరింత సహకరించవచ్చు. ',
    quickAmounts: [300, 500, 1000, 2000, 5000, 10000],
  },
  faithbox: {
    min: 50,
    midPoint: 10000,
    midPercent: 75,
    max: 100000,
    default: 50,
    stepLow: 25,
    stepHigh: 1000,
    label: 'Faithbox Registration Amount',
    labelTe: 'ఫెయిత్ బాక్స్ రిజిస్ట్రేషన్ మొత్తం',
    description: 'Minimum ₹50, You can contribute more if you wish',
    descriptionTe: 'కనీసం ₹50, మీరు కావాలనుకుంటే మరింత సహకరించవచ్చు',
    quickAmounts: [50, 100, 200, 500, 1000, 2000],
  },
  kids: {
    min: 100,
    midPoint: 10000,
    midPercent: 75,
    max: 100000,
    default: 100,
    stepLow: 25,
    stepHigh: 1000,
    label: 'Kids Registration Amount',
    labelTe: 'పిల్లల రిజిస్ట్రేషన్ మొత్తం',
    description: 'Minimum ₹100, You can contribute more if you wish',
    descriptionTe: 'కనీసం ₹100, మీరు కావాలనుకుంటే మరింత సహకరించవచ్చు',
    quickAmounts: [100, 200, 500, 1000, 2000, 5000],
  },
};

export function PriceSelector({
  registrationType,
  value,
  onChange,
  minimum,
  maximum,
  showTelugu = true,
}: PriceSelectorProps) {
  const config = useMemo(() => {
    const original = PRICE_CONFIG[registrationType];
    const min = minimum ?? original.min;
    const max = maximum ?? original.max;
    return {
      ...original,
      min,
      max,
      description: `Minimum ₹${min.toLocaleString('en-IN')}, You can contribute more if you wish`,
      descriptionTe: `కనీసం ₹${min.toLocaleString('en-IN')}, మీరు కావాలనుకుంటే మరింత సహకరించవచ్చు`,
      quickAmounts: [
        ...new Set([
          min,
          ...original.quickAmounts.filter(
            (amount) => amount > min && amount <= max,
          ),
        ]),
      ],
    };
  }, [registrationType, minimum, maximum]);
  const [inputValue, setInputValue] = useState(value.toString());

  // Convert actual price to slider position (0-100)
  // First 75% (0-75) maps to min-midPoint
  // Last 25% (75-100) maps to midPoint-max
  const priceToSlider = useCallback(
    (price: number): number => {
      const midPercent = config.midPercent;
      if (price <= config.midPoint) {
        // First part: linear mapping from min to midPoint -> 0 to midPercent
        return (
          ((price - config.min) / (config.midPoint - config.min)) * midPercent
        );
      } else {
        // Second part: linear mapping from midPoint to max -> midPercent to 100
        return (
          midPercent +
          ((price - config.midPoint) / (config.max - config.midPoint)) *
            (100 - midPercent)
        );
      }
    },
    [config],
  );

  // Convert slider position (0-100) to actual price
  const sliderToPrice = useCallback(
    (sliderValue: number): number => {
      const midPercent = config.midPercent;
      if (sliderValue <= midPercent) {
        // First part: 0-midPercent -> min to midPoint
        const price =
          config.min +
          (sliderValue / midPercent) * (config.midPoint - config.min);
        return Math.round(price / config.stepLow) * config.stepLow; // Round to stepLow
      } else {
        // Second part: midPercent-100 -> midPoint to max
        const price =
          config.midPoint +
          ((sliderValue - midPercent) / (100 - midPercent)) *
            (config.max - config.midPoint);
        return Math.round(price / config.stepHigh) * config.stepHigh; // Round to stepHigh for larger amounts
      }
    },
    [config],
  );

  const handleSliderChange = (values: number[]) => {
    const newPrice = sliderToPrice(values[0]);
    onChange(newPrice);
    setInputValue(newPrice.toString());
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setInputValue(newValue);

    // Only update parent if valid number
    const numValue = parseInt(newValue);
    if (!isNaN(numValue) && numValue >= config.min && numValue <= config.max) {
      onChange(numValue);
    }
  };

  const handleInputBlur = () => {
    // Validate and correct on blur
    let numValue = parseInt(inputValue);
    if (isNaN(numValue) || numValue < config.min) {
      numValue = config.min;
    } else if (numValue > config.max) {
      numValue = config.max;
    }
    onChange(numValue);
    setInputValue(numValue.toString());
  };

  const handleQuickAmountClick = (amount: number) => {
    onChange(amount);
    setInputValue(amount.toString());
  };

  return (
    <div className="mb-6 rounded-3xl border border-[var(--line)] bg-white p-5 text-[var(--text)] sm:p-7">
      <div className="space-y-6">
        <div>
          <h3 className="detail-label">{config.label}</h3>
          {showTelugu && config.labelTe && (
            <p className="font-telugu mt-1 text-sm text-[var(--quiet)]">
              {config.labelTe}
            </p>
          )}
          <p className="mt-3 font-display text-[2.75rem] leading-none tabular-nums text-[var(--text-strong)] sm:text-5xl">
            ₹{value.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-[var(--quiet)]">
            Total Amount to Pay
          </p>
          <p className="mt-4 text-sm leading-6 text-[var(--text)]">
            {config.description}
          </p>
          {showTelugu && (
            <p className="font-telugu text-sm leading-6 text-[var(--quiet)]">
              {config.descriptionTe}
            </p>
          )}
        </div>

        {/* Quick Amount Buttons */}
        <div>
          <Label className="mb-3 block text-sm font-medium text-[var(--text-strong)]">
            Quick Select
          </Label>
          <div className="flex flex-wrap gap-2">
            {config.quickAmounts.map((amount) => (
              <button
                key={amount}
                type="button"
                onClick={() => handleQuickAmountClick(amount)}
                className={`min-h-11 rounded-full px-4 text-sm font-medium tabular-nums transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-strong)] ${
                  value === amount
                    ? 'bg-[var(--text-strong)] text-white'
                    : 'bg-[var(--paper-deep)] text-[var(--text-strong)] hover:bg-[var(--line)]'
                }`}
              >
                ₹{amount.toLocaleString('en-IN')}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:gap-6">
          <div className="flex-1">
            <Label
              htmlFor="price-slider"
              className="mb-1 block text-sm font-medium text-[var(--text-strong)]"
            >
              Select Amount
            </Label>
            <Slider
              id="price-slider"
              aria-label="Registration amount"
              aria-valuetext={`₹${value.toLocaleString('en-IN')}`}
              min={0}
              max={100}
              step={1}
              value={[priceToSlider(value)]}
              onValueChange={handleSliderChange}
              className="min-h-11 w-full cursor-pointer [&_[data-slot=slider-range]]:bg-[var(--text-strong)]! [&_[data-slot=slider-thumb]]:size-6! [&_[data-slot=slider-thumb]]:border-[var(--text-strong)]! [&_[data-slot=slider-thumb]]:shadow-[0_1px_4px_rgb(0_0_0/0.18)]! [&_[data-slot=slider-thumb]]:ring-black/10! [&_[data-slot=slider-track]]:h-1! [&_[data-slot=slider-track]]:bg-[var(--line-strong)]!"
            />
            <div className="relative mt-1 h-4 text-xs tabular-nums text-[var(--quiet)]">
              <span className="absolute left-0">
                ₹{config.min.toLocaleString('en-IN')}
              </span>
              <span
                className="absolute -translate-x-1/2 font-medium text-[var(--ink)]"
                style={{ left: `${config.midPercent}%` }}
                aria-label={`₹${config.midPoint.toLocaleString('en-IN')}`}
              >
                <span aria-hidden className="sm:hidden">
                  ₹10k
                </span>
                <span aria-hidden className="hidden sm:inline">
                  ₹{config.midPoint.toLocaleString('en-IN')}
                </span>
              </span>
              <span
                className="absolute right-0"
                aria-label={`₹${config.max.toLocaleString('en-IN')}`}
              >
                <span aria-hidden className="sm:hidden">
                  ₹1L
                </span>
                <span aria-hidden className="hidden sm:inline">
                  ₹{config.max.toLocaleString('en-IN')}
                </span>
              </span>
            </div>
          </div>

          <div className="w-full sm:w-40">
            <Label
              htmlFor="price-input"
              className="mb-2 block text-sm font-medium text-[var(--text-strong)]"
            >
              Amount (₹)
            </Label>
            <div className="relative">
              <span
                aria-hidden
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--quiet)]"
              >
                ₹
              </span>
              <Input
                id="price-input"
                type="number"
                min={config.min}
                max={config.max}
                value={inputValue}
                onChange={handleInputChange}
                onBlur={handleInputBlur}
                className="min-h-12 rounded-2xl border-[var(--line)] bg-white pl-9 pr-4 text-lg font-medium tabular-nums text-[var(--text-strong)] shadow-none placeholder:text-[var(--quiet)] md:text-lg focus-visible:border-[var(--text-strong)] focus-visible:ring-4 focus-visible:ring-black/5"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
