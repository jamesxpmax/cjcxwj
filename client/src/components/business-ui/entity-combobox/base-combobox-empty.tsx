'use client';

import { t } from '@/locales';

import { CommandEmpty } from 'cmdk';

import { useEntityComboboxContext } from '@client/src/components/business-ui/entity-combobox/context';
import { cn } from '@/lib/utils';

export const BaseComboboxEmpty = ({
  text = t('noMatches'),
  className,
}: {
  text?: string;
  className?: string;
}) => {
  const { size } = useEntityComboboxContext();

  return (
    <CommandEmpty
      className={cn(
        'px-2 text-sm leading-normal text-muted-foreground',
        size === 'xs' ? 'pt-3' : 'pt-4',
        className,
      )}
    >
      {text}
    </CommandEmpty>
  );
};
