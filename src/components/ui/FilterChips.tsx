import React from 'react';
import cn from 'classnames';
import type { FilterChipDef } from '../../types';

interface FilterChipsProps {
  chips: FilterChipDef[];
  value: string;
  onChange: (key: string) => void;
  className?: string;
}

const FilterChips: React.FC<FilterChipsProps> = ({
  chips,
  value,
  onChange,
  className,
}) => {
  return (
    <div className={cn('filter-chips', className)} role="group" aria-label="סינון">
      {chips.map((chip) => {
        const isActive = chip.key === value;
        return (
          <button
            key={chip.key}
            className={cn('filter-chips__chip', {
              'filter-chips__chip--active': isActive,
            })}
            onClick={() => !isActive && onChange(chip.key)}
            aria-pressed={isActive}
          >
            {chip.label}
            {chip.count !== undefined && (
              <span className="filter-chips__chip-count">{chip.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default FilterChips;
