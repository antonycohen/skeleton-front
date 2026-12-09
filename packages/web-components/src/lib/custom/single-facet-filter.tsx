import { useState } from 'react';
import { CheckIcon, PlusCircleIcon } from 'lucide-react';
import { useTranslation } from '@skeleton/core-translations';
import { cn } from '@skeleton/core-utils';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '../ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Separator } from '../ui/separator';

export type FacetOption = { value: string; label: string; hint?: string };

type SingleFacetFilterProps = {
  title: string;
  value: string | undefined;
  options: FacetOption[];
  onChange: (value: string | undefined) => void;
  /**
   * Server-side search: the options follow the typed term (the popover then does no filtering of
   * its own). Without it, the options are filtered locally.
   */
  onSearchChange?: (term: string) => void;
  /** The current value's label when it is not among the options (a search that moved on). */
  selectedLabel?: string | null;
  isLoading?: boolean;
  searchPlaceholder?: string;
  /** Lets a server-side search wait for the popover to open before it asks for anything. */
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

/**
 * The collection toolbar's faceted filter, for an API criterion that takes one value: same dashed
 * button and command list, but picking an option replaces the previous one.
 */
export function SingleFacetFilter({
  title,
  value,
  options,
  onChange,
  onSearchChange,
  selectedLabel,
  isLoading = false,
  searchPlaceholder,
  onOpenChange,
  className,
}: SingleFacetFilterProps) {
  const { t } = useTranslation();
  const [open, setOpenState] = useState(false);
  const [term, setTerm] = useState('');
  const label = value
    ? (options.find((option) => option.value === value)?.label ?? selectedLabel ?? value)
    : null;

  const handleSearch = (next: string) => {
    setTerm(next);
    onSearchChange?.(next);
  };

  // Closed (a pick, Escape, a click outside), the search starts over: reopened, every option shows.
  const setOpen = (next: boolean) => {
    setOpenState(next);
    if (!next && term) handleSearch('');
    onOpenChange?.(next);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className={cn('h-8 border-dashed', className)}>
          <PlusCircleIcon className="size-4" />
          {title}
          {label && (
            <>
              <Separator orientation="vertical" className="mx-1 h-4" />
              <Badge variant="secondary" className="max-w-48 truncate rounded-sm px-1 body-sm-dense">
                {label}
              </Badge>
            </>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="start">
        <Command shouldFilter={!onSearchChange}>
          <CommandInput
            placeholder={searchPlaceholder ?? title}
            value={onSearchChange ? term : undefined}
            onValueChange={onSearchChange ? handleSearch : undefined}
          />
          <CommandList>
            <CommandEmpty>{isLoading ? t('components.singleFacetFilter.searching') : t('collection.filter.noResults')}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => {
                const isSelected = option.value === value;
                return (
                  <CommandItem
                    key={option.value}
                    value={`${option.label} ${option.value}`}
                    onSelect={() => {
                      onChange(isSelected ? undefined : option.value);
                      setOpen(false);
                    }}
                  >
                    <CheckIcon className={cn('size-4', isSelected ? 'opacity-100' : 'opacity-0')} />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate">{option.label}</span>
                      {option.hint && (
                        <span className="truncate body-sm text-muted-foreground">{option.hint}</span>
                      )}
                    </span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
            {value && (
              <>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem
                    onSelect={() => {
                      onChange(undefined);
                      setOpen(false);
                    }}
                    className="justify-center text-center"
                  >
                    {t('components.singleFacetFilter.clear')}
                  </CommandItem>
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
